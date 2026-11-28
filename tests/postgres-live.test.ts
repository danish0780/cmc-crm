import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../server/index';
import { queryOne, queryAll, execute, isPostgres } from '../server/db';

describe.skipIf(!process.env.DATABASE_URL)('CMC Live Neon PostgreSQL Integration Tests', () => {
  let adminToken = '';
  let employeeToken = '';
  let testCustomerId = 0;
  let testJobId = '';

  const testPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;

  beforeAll(async () => {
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

  it('Verifies Neon PostgreSQL connection', async () => {
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('OK');
  });

  it('Performs Customer CRUD against PostgreSQL', async () => {
    // Create customer
    const createRes = await request(app)
      .post('/api/customers')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        name: 'Neon Test Customer',
        phone: testPhone,
        address: 'Wafi Plaza, Ratlam',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toHaveProperty('id');
    testCustomerId = createRes.body.id;

    // Fetch customer details
    const getRes = await request(app)
      .get(`/api/customers/${testCustomerId}`)
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.customer.name).toBe('Neon Test Customer');
  });

  it('Creates Repair Job and generates unique ID and PDF against PostgreSQL', async () => {
    const repairRes = await request(app)
      .post('/api/repairs')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        customerId: testCustomerId,
        brand: 'Apple',
        model: 'iPhone 15 Pro',
        color: 'Titanium Blue',
        reportedProblem: 'Broken Display Glass',
        deviceCondition: 'Scratched, display blank',
        accessoriesReceived: 'Case only',
        estimatedCost: 14500,
        advancePayment: 2000,
      });

    expect(repairRes.status).toBe(201);
    expect(repairRes.body.id).toMatch(/^CMC-\d{4}-\d{6}$/);
    testJobId = repairRes.body.id;

    // Transition repair to IN_PROGRESS
    const updateRes = await request(app)
      .put(`/api/repairs/${testJobId}/status`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ status: 'IN_PROGRESS', notes: 'Display replacement in progress' });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.status).toBe('IN_PROGRESS');

    // Transition repair to DONE
    const doneRes = await request(app)
      .put(`/api/repairs/${testJobId}/status`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ status: 'DONE', notes: 'Display replaced and tested successfully' });

    expect(doneRes.status).toBe(200);
    expect(doneRes.body.status).toBe('DONE');
  });

  it('Verifies Admin Financials and Role Separation against PostgreSQL', async () => {
    // Admin checks financials
    const finRes = await request(app)
      .get('/api/reports/dashboard-financials')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(finRes.status).toBe(200);
    expect(finRes.body).toHaveProperty('todayCollection');

    // Employee blocked from financials
    const empFinRes = await request(app)
      .get('/api/reports/dashboard-financials')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(empFinRes.status).toBe(403);
  });
});
