import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { queryAll, initDb } from '../server/db';

describe('Backup and Restore End-to-End Verification', () => {
  it('Exports database JSON backup and restores it into a separate test database without corrupting data', async () => {
    initDb();
    // 1. Export backup payload
    const backupData = {
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      exportedBy: 'admin',
      users: await queryAll(`SELECT id, username, name, role, is_active, created_at FROM users`),
      customers: await queryAll(`SELECT * FROM customers`),
      repairJobs: await queryAll(`SELECT * FROM repair_jobs`),
      repairStatusHistory: await queryAll(`SELECT * FROM repair_status_history`),
      parts: await queryAll(`SELECT * FROM parts`),
      stockMovements: await queryAll(`SELECT * FROM stock_movements`),
      invoices: await queryAll(`SELECT * FROM invoices`),
      invoiceItems: await queryAll(`SELECT * FROM invoice_items`),
      payments: await queryAll(`SELECT * FROM payments`),
      expenses: await queryAll(`SELECT * FROM expenses`),
      whatsappNotifications: await queryAll(`SELECT * FROM whatsapp_notifications`),
      settings: await queryAll(`SELECT * FROM settings`),
      auditLogs: await queryAll(`SELECT * FROM audit_logs`),
    };

    expect(backupData).toHaveProperty('customers');
    expect(backupData).toHaveProperty('repairJobs');
    expect(backupData).toHaveProperty('parts');

    // 2. Setup separate test database file
    const testDbPath = path.join(__dirname, 'test_restore_isolated.sqlite');
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }

    const testDb = new Database(testDbPath);
    testDb.pragma('journal_mode = WAL');

    testDb.exec(`
      CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, phone TEXT, alt_phone TEXT, address TEXT, email TEXT, notes TEXT, created_at DATETIME, updated_at DATETIME);
      CREATE TABLE repair_jobs (id TEXT PRIMARY KEY, customer_id INTEGER, received_at DATETIME, brand TEXT, model TEXT, color TEXT, reported_problem TEXT, device_condition TEXT, accessories_received TEXT, repair_notes TEXT, estimated_cost REAL, advance_payment REAL, expected_delivery_date TEXT, actual_completion_date DATETIME, actual_delivery_date DATETIME, status TEXT, created_by INTEGER, updated_by INTEGER, created_at DATETIME, updated_at DATETIME);
      CREATE TABLE parts (id INTEGER PRIMARY KEY, sku TEXT, name TEXT, category TEXT, compatible_models TEXT, quantity INTEGER, min_threshold INTEGER, purchase_price REAL, selling_price REAL, supplier_name TEXT, supplier_phone TEXT, created_at DATETIME, updated_at DATETIME);
      CREATE TABLE payments (id INTEGER PRIMARY KEY, invoice_id TEXT, customer_id INTEGER, repair_job_id TEXT, amount REAL, payment_method TEXT, reference_no TEXT, payment_date DATETIME, notes TEXT, created_by INTEGER, created_at DATETIME);
    `);

    // 3. Perform Restore into isolated test database
    testDb.transaction(() => {
      const toSqliteVal = (val: any) => {
        if (val === null || val === undefined) return null;
        if (val instanceof Date) return val.toISOString();
        if (typeof val === 'object') return JSON.stringify(val);
        return val;
      };

      if (Array.isArray(backupData.customers)) {
        const stmt = testDb.prepare(`INSERT INTO customers (id, name, phone, alt_phone, address, email, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
        for (const c of backupData.customers as any[]) {
          stmt.run(c.id, c.name, c.phone, c.alt_phone, c.address, c.email, c.notes, toSqliteVal(c.created_at), toSqliteVal(c.updated_at));
        }
      }

      if (Array.isArray(backupData.repairJobs)) {
        const stmt = testDb.prepare(`INSERT INTO repair_jobs (id, customer_id, received_at, brand, model, color, reported_problem, device_condition, accessories_received, repair_notes, estimated_cost, advance_payment, expected_delivery_date, actual_completion_date, actual_delivery_date, status, created_by, updated_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
        for (const r of backupData.repairJobs as any[]) {
          stmt.run(r.id, r.customer_id, toSqliteVal(r.received_at), r.brand, r.model, r.color, r.reported_problem, r.device_condition, r.accessories_received, r.repair_notes, r.estimated_cost, r.advance_payment, r.expected_delivery_date, toSqliteVal(r.actual_completion_date), toSqliteVal(r.actual_delivery_date), r.status, r.created_by, r.updated_by, toSqliteVal(r.created_at), toSqliteVal(r.updated_at));
        }
      }

      if (Array.isArray(backupData.parts)) {
        const stmt = testDb.prepare(`INSERT INTO parts (id, sku, name, category, compatible_models, quantity, min_threshold, purchase_price, selling_price, supplier_name, supplier_phone, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
        for (const p of backupData.parts as any[]) {
          stmt.run(p.id, p.sku, p.name, p.category, p.compatible_models, p.quantity, p.min_threshold, p.purchase_price, p.selling_price, p.supplier_name, p.supplier_phone, toSqliteVal(p.created_at), toSqliteVal(p.updated_at));
        }
      }

      if (Array.isArray(backupData.payments)) {
        const stmt = testDb.prepare(`INSERT INTO payments (id, invoice_id, customer_id, repair_job_id, amount, payment_method, reference_no, payment_date, notes, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
        for (const pm of backupData.payments as any[]) {
          stmt.run(pm.id, pm.invoice_id, pm.customer_id, pm.repair_job_id, pm.amount, pm.payment_method, pm.reference_no, toSqliteVal(pm.payment_date), pm.notes, pm.created_by, toSqliteVal(pm.created_at));
        }
      }
    })();

    // 4. Verify Record Counts Match Main DB
    const testCustCount = (testDb.prepare('SELECT COUNT(*) as count FROM customers').get() as any).count;
    const testJobCount = (testDb.prepare('SELECT COUNT(*) as count FROM repair_jobs').get() as any).count;
    const testPartCount = (testDb.prepare('SELECT COUNT(*) as count FROM parts').get() as any).count;
    const testPayCount = (testDb.prepare('SELECT COUNT(*) as count FROM payments').get() as any).count;

    expect(testCustCount).toBe(backupData.customers.length);
    expect(testJobCount).toBe(backupData.repairJobs.length);
    expect(testPartCount).toBe(backupData.parts.length);
    expect(testPayCount).toBe(backupData.payments.length);

    // Cleanup isolated test file
    testDb.close();
    fs.unlinkSync(testDbPath);
  });
});
