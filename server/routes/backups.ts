import { Router, Response } from 'express';
import db from '../db';
import { authenticateUser, requireAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';

const router = Router();

// ALL BACKUP & RESTORE ROUTES ARE ADMIN ONLY!

// GET /api/backups/export - Download full JSON database backup
router.get('/export', authenticateUser, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  try {
    // Flush WAL journal checkpoint before backup export
    try {
      db.pragma('wal_checkpoint(TRUNCATE)');
    } catch (e) {
      console.warn('WAL checkpoint notice:', e);
    }

    const backupData = {
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      exportedBy: req.user?.username,
      users: db.prepare(`SELECT id, username, name, role, is_active, created_at FROM users`).all(),
      customers: db.prepare(`SELECT * FROM customers`).all(),
      repairJobs: db.prepare(`SELECT * FROM repair_jobs`).all(),
      repairStatusHistory: db.prepare(`SELECT * FROM repair_status_history`).all(),
      parts: db.prepare(`SELECT * FROM parts`).all(),
      stockMovements: db.prepare(`SELECT * FROM stock_movements`).all(),
      invoices: db.prepare(`SELECT * FROM invoices`).all(),
      invoiceItems: db.prepare(`SELECT * FROM invoice_items`).all(),
      payments: db.prepare(`SELECT * FROM payments`).all(),
      expenses: db.prepare(`SELECT * FROM expenses`).all(),
      whatsappNotifications: db.prepare(`SELECT * FROM whatsapp_notifications`).all(),
      settings: db.prepare(`SELECT * FROM settings`).all(),
      auditLogs: db.prepare(`SELECT * FROM audit_logs`).all(),
    };

    logAudit(req, 'EXPORT_BACKUP', 'SYSTEM', undefined, 'Exported database JSON backup');

    const filename = `CMC_Backup_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(JSON.stringify(backupData, null, 2));
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to generate backup: ' + err.message });
  }
});

// POST /api/backups/restore - Restore database from JSON backup file
router.post('/restore', authenticateUser, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const backupData = req.body;

  if (!backupData || !backupData.customers || !backupData.repairJobs) {
    return res.status(400).json({ error: 'Invalid backup file structure. Mandatory tables missing.' });
  }

  try {
    db.transaction(() => {
      // Clear existing records safely
      db.prepare(`DELETE FROM payments`).run();
      db.prepare(`DELETE FROM invoice_items`).run();
      db.prepare(`DELETE FROM invoices`).run();
      db.prepare(`DELETE FROM stock_movements`).run();
      db.prepare(`DELETE FROM parts`).run();
      db.prepare(`DELETE FROM repair_status_history`).run();
      db.prepare(`DELETE FROM whatsapp_notifications`).run();
      db.prepare(`DELETE FROM repair_jobs`).run();
      db.prepare(`DELETE FROM customers`).run();
      db.prepare(`DELETE FROM expenses`).run();

      // Restore Customers
      if (Array.isArray(backupData.customers)) {
        const stmt = db.prepare(`
          INSERT INTO customers (id, name, phone, alt_phone, address, email, notes, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const c of backupData.customers) {
          stmt.run(c.id, c.name, c.phone, c.alt_phone, c.address, c.email, c.notes, c.created_at, c.updated_at);
        }
      }

      // Restore Repair Jobs
      if (Array.isArray(backupData.repairJobs)) {
        const stmt = db.prepare(`
          INSERT INTO repair_jobs (
            id, customer_id, received_at, brand, model, color, reported_problem, device_condition, accessories_received,
            repair_notes, estimated_cost, advance_payment, expected_delivery_date, actual_completion_date, actual_delivery_date,
            status, created_by, updated_by, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const r of backupData.repairJobs) {
          stmt.run(
            r.id, r.customer_id, r.received_at, r.brand, r.model, r.color, r.reported_problem, r.device_condition,
            r.accessories_received, r.repair_notes, r.estimated_cost, r.advance_payment, r.expected_delivery_date,
            r.actual_completion_date, r.actual_delivery_date, r.status, r.created_by, r.updated_by, r.created_at, r.updated_at
          );
        }
      }

      // Restore Parts
      if (Array.isArray(backupData.parts)) {
        const stmt = db.prepare(`
          INSERT INTO parts (id, sku, name, category, compatible_models, quantity, min_threshold, purchase_price, selling_price, supplier_name, supplier_phone, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const p of backupData.parts) {
          stmt.run(p.id, p.sku, p.name, p.category, p.compatible_models, p.quantity, p.min_threshold, p.purchase_price, p.selling_price, p.supplier_name, p.supplier_phone, p.created_at, p.updated_at);
        }
      }

      // Restore Invoices
      if (Array.isArray(backupData.invoices)) {
        const stmt = db.prepare(`
          INSERT INTO invoices (id, repair_job_id, customer_id, invoice_date, labor_charges, discount, tax_amount, total_amount, advance_paid, balance_due, payment_status, notes, created_by, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const inv of backupData.invoices) {
          stmt.run(inv.id, inv.repair_job_id, inv.customer_id, inv.invoice_date, inv.labor_charges, inv.discount, inv.tax_amount, inv.total_amount, inv.advance_paid, inv.balance_due, inv.payment_status, inv.notes, inv.created_by, inv.created_at);
        }
      }

      // Restore Payments
      if (Array.isArray(backupData.payments)) {
        const stmt = db.prepare(`
          INSERT INTO payments (id, invoice_id, customer_id, repair_job_id, amount, payment_method, reference_no, payment_date, notes, created_by, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const pm of backupData.payments) {
          stmt.run(pm.id, pm.invoice_id, pm.customer_id, pm.repair_job_id, pm.amount, pm.payment_method, pm.reference_no, pm.payment_date, pm.notes, pm.created_by, pm.created_at);
        }
      }

      // Restore Expenses
      if (Array.isArray(backupData.expenses)) {
        const stmt = db.prepare(`
          INSERT INTO expenses (id, category, amount, expense_date, description, supplier_reference, receipt_file, created_by, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const ex of backupData.expenses) {
          stmt.run(ex.id, ex.category, ex.amount, ex.expense_date, ex.description, ex.supplier_reference, ex.receipt_file, ex.created_by, ex.created_at);
        }
      }
    })();

    logAudit(req, 'RESTORE_BACKUP', 'SYSTEM', undefined, 'Restored database from JSON backup file');

    return res.json({ message: 'Database restored successfully.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to restore database: ' + err.message });
  }
});

export default router;
