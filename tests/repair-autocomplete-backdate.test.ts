import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../server';
import { execute, queryOne } from '../server/db';
import { COMMON_BRANDS, getModelsForBrand, PROBLEM_OPTIONS } from '../src/data/repairData';

describe('Repair Autocomplete & Backdated Entry Tests', () => {
  let adminToken: string;
  let employeeToken: string;
  let customerId: number;

  beforeAll(async () => {
    // 1. Login as Admin
    const adminRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'password123' });
    
    // In test environment, if password changed or is default
    if (adminRes.status === 200) {
      adminToken = adminRes.body.token;
    } else {
      const defaultLogin = await request(app)
        .post('/api/auth/login')
        .send({ username: 'admin', password: 'admin123' });
      adminToken = defaultLogin.body.token;
    }

    // 2. Login as Employee
    const empRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'employee', password: 'password123' });
    if (empRes.status === 200) {
      employeeToken = empRes.body.token;
    } else {
      const defaultEmpLogin = await request(app)
        .post('/api/auth/login')
        .send({ username: 'employee', password: 'emp123' });
      employeeToken = defaultEmpLogin.body.token;
    }

    // 3. Ensure test customer exists
    let customer = await queryOne<any>('SELECT id FROM customers LIMIT 1');
    if (!customer) {
      const res = await request(app)
        .post('/api/customers')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Autocomplete Test Customer',
          phone: '9999900000',
          address: 'Ratlam Test',
        });
      customerId = res.body.id;
    } else {
      customerId = customer.id;
    }
  });

  it('Verifies Smart Data Catalog consistency', () => {
    expect(COMMON_BRANDS.length).toBeGreaterThan(15);
    expect(COMMON_BRANDS).toContain('Apple');
    expect(COMMON_BRANDS).toContain('Samsung');
    expect(COMMON_BRANDS).toContain('OnePlus');
    expect(COMMON_BRANDS).toContain('Xiaomi');

    const appleModels = getModelsForBrand('Apple');
    expect(appleModels).toContain('iPhone 15 Pro Max');
    expect(appleModels).toContain('iPhone 16');

    const samsungModels = getModelsForBrand('Samsung');
    expect(samsungModels).toContain('Galaxy S24 Ultra');

    expect(PROBLEM_OPTIONS.length).toBeGreaterThan(20);
    const displayProblem = PROBLEM_OPTIONS.find(p => p.label === 'Display Cracked');
    expect(displayProblem).toBeDefined();
    expect(displayProblem?.category).toBe('Display and Touch');
  });

  it('Admin can create a backdated repair job with past date', async () => {
    const pastDate = '2026-01-15T12:00:00+05:30';
    const res = await request(app)
      .post('/api/repairs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        customerId,
        brand: 'Apple',
        model: 'iPhone 15 Pro',
        color: 'Natural Titanium',
        reportedProblem: 'Display / Touch Screen Damaged',
        deviceCondition: 'Cracked outer glass',
        accessoriesReceived: 'SIM Tray, Case',
        estimatedCost: 15000,
        advancePayment: 5000,
        receivedAt: pastDate,
      });

    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(new Date(res.body.received_at).toISOString().split('T')[0]).toBe('2026-01-15');
  });

  it('Employee WITHOUT backdate permission is blocked (403 Forbidden) from past date', async () => {
    // Ensure employee has can_backdate_repairs = 0
    await execute(`UPDATE users SET can_backdate_repairs = 0 WHERE username = 'employee'`);

    const pastDate = '2025-12-01T10:00:00+05:30';
    const res = await request(app)
      .post('/api/repairs')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        customerId,
        brand: 'Samsung',
        model: 'Galaxy S23',
        reportedProblem: 'Battery Draining Fast',
        deviceCondition: 'Good condition',
        receivedAt: pastDate,
      });

    expect(res.status).toBe(403);
    expect(res.body.error).toContain('Unauthorized');
  });

  it('Employee can create a repair job with today date or default timestamp', async () => {
    const res = await request(app)
      .post('/api/repairs')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        customerId,
        brand: 'Xiaomi',
        model: 'Redmi Note 13 Pro 5G',
        reportedProblem: 'Charging Port Damaged',
        deviceCondition: 'Minor scratches',
      });

    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.status).toBe('NOT_STARTED');
  });

  it('Admin can grant backdate permission to employee, allowing past date creation', async () => {
    // 1. Grant permission via Admin
    const emp = await queryOne<any>(`SELECT id FROM users WHERE username = 'employee'`);
    const updateRes = await request(app)
      .put(`/api/auth/employees/${emp.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ can_backdate_repairs: 1 });
    expect(updateRes.status).toBe(200);

    // 2. Employee creates backdated repair job
    const pastDate = '2026-02-10T14:30:00+05:30';
    const res = await request(app)
      .post('/api/repairs')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        customerId,
        brand: 'OnePlus',
        model: 'OnePlus 12',
        reportedProblem: 'Camera Not Working',
        deviceCondition: 'Minor Scratches',
        receivedAt: pastDate,
      });

    expect(res.status).toBe(201);
    expect(new Date(res.body.received_at).toISOString().split('T')[0]).toBe('2026-02-10');
  });
});
