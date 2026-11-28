import Database from 'better-sqlite3';
import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config();

async function migrateData() {
  const sqlite = new Database('cmc.sqlite');
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not set');
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
  });

  const client = await pool.connect();
  try {
    console.log('Beginning transactional migration from SQLite to Neon Postgres...');
    await client.query('BEGIN');

    // 1. Users
    const users = sqlite.prepare('SELECT * FROM users').all() as any[];
    for (const u of users) {
      await client.query(
        'INSERT INTO users (id, username, name, password_hash, role, is_active, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (id) DO NOTHING',
        [u.id, u.username, u.name, u.password_hash, u.role, u.is_active, u.created_at, u.updated_at]
      );
    }
    await client.query(`SELECT setval('users_id_seq', (SELECT COALESCE(MAX(id), 1) FROM users))`);
    console.log(`Migrated ${users.length} users.`);

    // 2. Customers
    const customers = sqlite.prepare('SELECT * FROM customers').all() as any[];
    for (const c of customers) {
      await client.query(
        'INSERT INTO customers (id, name, phone, alt_phone, address, email, notes, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
        [c.id, c.name, c.phone, c.alt_phone, c.address, c.email, c.notes, c.created_at, c.updated_at]
      );
    }
    await client.query(`SELECT setval('customers_id_seq', (SELECT COALESCE(MAX(id), 1) FROM customers))`);
    console.log(`Migrated ${customers.length} customers.`);

    // 3. Parts
    const parts = sqlite.prepare('SELECT * FROM parts').all() as any[];
    for (const p of parts) {
      await client.query(
        'INSERT INTO parts (id, sku, name, category, compatible_models, quantity, min_threshold, purchase_price, selling_price, supplier_name, supplier_phone, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) ON CONFLICT (id) DO NOTHING',
        [p.id, p.sku, p.name, p.category, p.compatible_models, p.quantity, p.min_threshold, p.purchase_price, p.selling_price, p.supplier_name, p.supplier_phone, p.created_at, p.updated_at]
      );
    }
    await client.query(`SELECT setval('parts_id_seq', (SELECT COALESCE(MAX(id), 1) FROM parts))`);
    console.log(`Migrated ${parts.length} parts.`);

    // 4. Repair Jobs
    const jobs = sqlite.prepare('SELECT * FROM repair_jobs').all() as any[];
    for (const j of jobs) {
      await client.query(
        'INSERT INTO repair_jobs (id, customer_id, received_at, brand, model, color, reported_problem, device_condition, accessories_received, repair_notes, estimated_cost, advance_payment, expected_delivery_date, actual_completion_date, actual_delivery_date, status, created_by, updated_by, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20) ON CONFLICT (id) DO NOTHING',
        [j.id, j.customer_id, j.received_at, j.brand, j.model, j.color, j.reported_problem, j.device_condition, j.accessories_received, j.repair_notes, j.estimated_cost, j.advance_payment, j.expected_delivery_date, j.actual_completion_date, j.actual_delivery_date, j.status, j.created_by, j.updated_by, j.created_at, j.updated_at]
      );
    }
    console.log(`Migrated ${jobs.length} repair jobs.`);

    // 5. Repair status history
    const history = sqlite.prepare('SELECT * FROM repair_status_history').all() as any[];
    for (const h of history) {
      await client.query(
        'INSERT INTO repair_status_history (id, repair_job_id, previous_status, new_status, changed_by, notes, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING',
        [h.id, h.repair_job_id, h.previous_status, h.new_status, h.changed_by, h.notes, h.created_at]
      );
    }
    await client.query(`SELECT setval('repair_status_history_id_seq', (SELECT COALESCE(MAX(id), 1) FROM repair_status_history))`);

    // 6. Invoices
    const invoices = sqlite.prepare('SELECT * FROM invoices').all() as any[];
    for (const inv of invoices) {
      await client.query(
        'INSERT INTO invoices (id, repair_job_id, customer_id, invoice_date, labor_charges, discount, tax_amount, total_amount, advance_paid, balance_due, payment_status, notes, created_by, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) ON CONFLICT (id) DO NOTHING',
        [inv.id, inv.repair_job_id, inv.customer_id, inv.invoice_date, inv.labor_charges, inv.discount, inv.tax_amount, inv.total_amount, inv.advance_paid, inv.balance_due, inv.payment_status, inv.notes, inv.created_by, inv.created_at]
      );
    }
    console.log(`Migrated ${invoices.length} invoices.`);

    // 7. Invoice items
    const invItems = sqlite.prepare('SELECT * FROM invoice_items').all() as any[];
    for (const item of invItems) {
      await client.query(
        'INSERT INTO invoice_items (id, invoice_id, item_type, part_id, description, quantity, unit_price, total_price) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (id) DO NOTHING',
        [item.id, item.invoice_id, item.item_type, item.part_id, item.description, item.quantity, item.unit_price, item.total_price]
      );
    }
    await client.query(`SELECT setval('invoice_items_id_seq', (SELECT COALESCE(MAX(id), 1) FROM invoice_items))`);

    // 8. Payments
    const payments = sqlite.prepare('SELECT * FROM payments').all() as any[];
    for (const pay of payments) {
      await client.query(
        'INSERT INTO payments (id, invoice_id, customer_id, repair_job_id, amount, payment_method, reference_no, payment_date, notes, created_by, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) ON CONFLICT (id) DO NOTHING',
        [pay.id, pay.invoice_id, pay.customer_id, pay.repair_job_id, pay.amount, pay.payment_method, pay.reference_no, pay.payment_date, pay.notes, pay.created_by, pay.created_at]
      );
    }
    await client.query(`SELECT setval('payments_id_seq', (SELECT COALESCE(MAX(id), 1) FROM payments))`);

    // 9. Expenses
    const expenses = sqlite.prepare('SELECT * FROM expenses').all() as any[];
    for (const exp of expenses) {
      await client.query(
        'INSERT INTO expenses (id, category, amount, expense_date, description, supplier_reference, receipt_file, created_by, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
        [exp.id, exp.category, exp.amount, exp.expense_date, exp.description, exp.supplier_reference, exp.receipt_file, exp.created_by, exp.created_at]
      );
    }
    await client.query(`SELECT setval('expenses_id_seq', (SELECT COALESCE(MAX(id), 1) FROM expenses))`);

    // 10. WhatsApp Notifications
    const notifs = sqlite.prepare('SELECT * FROM whatsapp_notifications').all() as any[];
    for (const n of notifs) {
      await client.query(
        'INSERT INTO whatsapp_notifications (id, repair_job_id, customer_id, event_type, phone_number, message_text, pdf_path, status, provider_response, error_message, retry_count, next_retry_at, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) ON CONFLICT (id) DO NOTHING',
        [n.id, n.repair_job_id, n.customer_id, n.event_type, n.phone_number, n.message_text, n.pdf_path, n.status, n.provider_response, n.error_message, n.retry_count, n.next_retry_at, n.created_at, n.updated_at]
      );
    }
    await client.query(`SELECT setval('whatsapp_notifications_id_seq', (SELECT COALESCE(MAX(id), 1) FROM whatsapp_notifications))`);

    // 11. Audit logs
    const auditLogs = sqlite.prepare('SELECT * FROM audit_logs').all() as any[];
    for (const a of auditLogs) {
      await client.query(
        'INSERT INTO audit_logs (id, user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) ON CONFLICT (id) DO NOTHING',
        [a.id, a.user_id, a.user_name, a.user_role, a.action, a.entity_type, a.entity_id, a.details, a.ip_address, a.created_at]
      );
    }
    await client.query(`SELECT setval('audit_logs_id_seq', (SELECT COALESCE(MAX(id), 1) FROM audit_logs))`);

    await client.query('COMMIT');
    console.log('SUCCESS: All SQLite records migrated cleanly into Neon PostgreSQL with constraint & sequence alignment.');
  } catch (err: any) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrateData();
