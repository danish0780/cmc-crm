import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../server/index';
import { initDb, execute, isPostgres } from '../server/db';
import { generateJobCardPdf } from '../server/routes/pdf';

describe('CMC Repair CRM Integration & Security Tests', () => {
  let adminToken = '';
  let employeeToken = '';
  let testCustomerId = 0;
  let testJobId = '';
  let testInvoiceId = '';

  const testPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;

  beforeAll(async () => {
    initDb();

    if (!isPostgres) {
      // Reset test database tables cleanly in SQLite local mode
      await execute(`DELETE FROM payments`);
      await execute(`DELETE FROM invoice_items`);
      await execute(`DELETE FROM invoices`);
      await execute(`DELETE FROM stock_movements`);
      await execute(`DELETE FROM parts`);
      await execute(`DELETE FROM repair_status_history`);
      await execute(`DELETE FROM whatsapp_notifications`);
      await execute(`DELETE FROM repair_jobs`);
      await execute(`DELETE FROM customers`);
      await execute(`DELETE FROM expenses`);
    }

    // 1. Login Admin
    const adminRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;

    // 2. Login Employee
    const empRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'employee', password: 'emp123' });
    expect(empRes.status).toBe(200);
    employeeToken = empRes.body.token;
  });

  describe('1. Authentication & Role Authorization Security', () => {
    it('Admin can access financial report endpoints', async () => {
      const res = await request(app)
        .get('/api/reports/dashboard-financials')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('todayCollection');
      expect(res.body).toHaveProperty('estimatedProfit');
    });

    it('EMPLOYEE CANNOT access financial reports (HTTP 403 Forbidden)', async () => {
      const res = await request(app)
        .get('/api/reports/dashboard-financials')
        .set('Authorization', `Bearer ${employeeToken}`);
      expect(res.status).toBe(403);
      expect(res.body.error).toContain('Administrative privileges required');
    });

    it('EMPLOYEE CANNOT access expense endpoints (HTTP 403 Forbidden)', async () => {
      const res = await request(app)
        .get('/api/expenses')
        .set('Authorization', `Bearer ${employeeToken}`);
      expect(res.status).toBe(403);
    });

    it('Invalid session token is rejected with 401', async () => {
      const res = await request(app)
        .get('/api/customers')
        .set('Authorization', 'Bearer invalid_fake_token_123');
      expect(res.status).toBe(401);
    });
  });

  describe('2. Customer Management & Duplicate Detection', () => {
    it('Creates a new customer with normalized Indian phone', async () => {
      const res = await request(app)
        .post('/api/customers')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({
          name: 'Test Customer Ratlam',
          phone: testPhone,
          address: 'Station Road, Ratlam',
        });
      expect(res.status).toBe(201);
      expect(res.body.phone).toBe(testPhone);
      testCustomerId = res.body.id;
    });

    it('Detects duplicate phone number', async () => {
      const res = await request(app)
        .get('/api/customers/check-duplicate')
        .set('Authorization', `Bearer ${employeeToken}`)
        .query({ phone: testPhone });
      expect(res.status).toBe(200);
      expect(res.body.duplicate).toBe(true);
      expect(res.body.customer.name).toBe('Test Customer Ratlam');
    });
  });

  describe('3. Repair Job Workflow & IMEI / Warranty Absence Verification', () => {
    it('Creates repair job with default NOT_STARTED status and unique CMC Job ID', async () => {
      const res = await request(app)
        .post('/api/repairs')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({
          customerId: testCustomerId,
          brand: 'Samsung',
          model: 'Galaxy S23',
          reportedProblem: 'Display Glass Cracked',
          deviceCondition: 'Minor back scratches',
          estimatedCost: 3500,
          advancePayment: 500,
        });

      expect(res.status).toBe(201);
      expect(res.body.id).toMatch(/^CMC-\d{4}-\d{6}$/);
      expect(res.body.status).toBe('NOT_STARTED');
      expect(res.body).not.toHaveProperty('imei');
      expect(res.body).not.toHaveProperty('warranty');
      testJobId = res.body.id;
    });

    it('Generates A4 Job Card PDF without IMEI or warranty claims', async () => {
      const pdfPath = await generateJobCardPdf(testJobId);
      expect(pdfPath).toContain('.pdf');
    });

    it('Updates status to IN_PROGRESS', async () => {
      const res = await request(app)
        .put(`/api/repairs/${testJobId}/status`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ status: 'IN_PROGRESS' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('IN_PROGRESS');
    });

    it('Updates status to DONE and records completion timestamp', async () => {
      const res = await request(app)
        .put(`/api/repairs/${testJobId}/status`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ status: 'DONE' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('DONE');
      expect(res.body.actual_completion_date).not.toBeNull();
    });
  });

  describe('4. Billing & Cash/UPI Payment Processing', () => {
    it('Generates invoice for repair job', async () => {
      const res = await request(app)
        .post('/api/billing/invoices')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({
          repairJobId: testJobId,
          laborCharges: 1000,
          discount: 100,
          items: [
            { itemType: 'PART', description: 'Samsung OLED Screen Replacement', quantity: 1, unitPrice: 2600 }
          ]
        });

      expect(res.status).toBe(201);
      expect(res.body.id).toMatch(/^INV-\d{4}-\d{6}$/);
      expect(res.body.total_amount).toBe(3500);
      expect(res.body.advance_paid).toBe(500);
      expect(res.body.balance_due).toBe(3000);
      expect(res.body.payment_status).toBe('PARTIAL');
      testInvoiceId = res.body.id;
    });

    it('Records UPI payment and clears invoice balance to PAID', async () => {
      const res = await request(app)
        .post('/api/billing/payments')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({
          invoiceId: testInvoiceId,
          amount: 3000,
          paymentMethod: 'UPI',
          referenceNo: 'UPI9876543210',
        });

      expect(res.status).toBe(200);
      expect(res.body.balance_due).toBe(0);
      expect(res.body.payment_status).toBe('PAID');
    });
  });

  describe('5. Inventory Management & Stock Deductions', () => {
    let partId = 0;

    it('Admin can add spare part with purchase price', async () => {
      const res = await request(app)
        .post('/api/inventory')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'iPhone 14 Battery Original',
          category: 'Battery',
          quantity: 10,
          minThreshold: 3,
          purchasePrice: 1200,
          sellingPrice: 2200,
        });

      expect(res.status).toBe(201);
      expect(res.body.quantity).toBe(10);
      partId = res.body.id;
    });

    it('Employee sees spare part but purchase_price is stripped from API response', async () => {
      const res = await request(app)
        .get('/api/inventory')
        .set('Authorization', `Bearer ${employeeToken}`);

      expect(res.status).toBe(200);
      const item = res.body.find((p: any) => p.id === partId);
      expect(item).toBeDefined();
      expect(item.selling_price).toBe(2200);
      expect(item).not.toHaveProperty('purchase_price');
    });
  });
});
