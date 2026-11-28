import { Router, Response } from 'express';
import { queryAll, withTransaction } from '../db';
import { authenticateUser, requireAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';

const router = Router();

// ALL BACKUP & RESTORE ROUTES ARE ADMIN ONLY!

// GET /api/backups/export - Download full JSON database backup
router.get('/export', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const [
      users,
      customers,
      repairJobs,
      repairStatusHistory,
      parts,
      stockMovements,
      invoices,
      invoiceItems,
      payments,
      expenses,
      whatsappNotifications,
      settings,
      auditLogs,
    ] = await Promise.all([
      queryAll(`SELECT id, username, name, role, is_active, created_at FROM users`),
      queryAll(`SELECT * FROM customers`),
      queryAll(`SELECT * FROM repair_jobs`),
      queryAll(`SELECT * FROM repair_status_history`),
      queryAll(`SELECT * FROM parts`),
      queryAll(`SELECT * FROM stock_movements`),
      queryAll(`SELECT * FROM invoices`),
      queryAll(`SELECT * FROM invoice_items`),
      queryAll(`SELECT * FROM payments`),
      queryAll(`SELECT * FROM expenses`),
      queryAll(`SELECT * FROM whatsapp_notifications`),
      queryAll(`SELECT * FROM settings`),
      queryAll(`SELECT * FROM audit_logs`),
    ]);

    const backupData = {
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      exportedBy: req.user?.username,
      users,
      customers,
      repairJobs,
      repairStatusHistory,
      parts,
      stockMovements,
      invoices,
      invoiceItems,
      payments,
      expenses,
      whatsappNotifications,
      settings,
      auditLogs,
    };

    await logAudit(req, 'EXPORT_BACKUP', 'SYSTEM', undefined, 'Exported database JSON backup');

    const filename = `CMC_Backup_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(JSON.stringify(backupData, null, 2));
  } catch (err: any) {
    console.error('Export backup error:', err);
    return res.status(500).json({ error: 'Failed to generate backup: ' + err.message });
  }
});

// POST /api/backups/restore - Restore database from JSON backup file
router.post('/restore', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const backupData = req.body;

  if (!backupData || !backupData.customers || !backupData.repairJobs) {
    return res.status(400).json({ error: 'Invalid backup file structure. Mandatory tables missing.' });
  }

  try {
    await withTransaction(async (tx) => {
      // Clear existing records safely
      await tx.execute(`DELETE FROM payments`);
      await tx.execute(`DELETE FROM invoice_items`);
      await tx.execute(`DELETE FROM invoices`);
      await tx.execute(`DELETE FROM stock_movements`);
      await tx.execute(`DELETE FROM parts`);
      await tx.execute(`DELETE FROM repair_status_history`);
      await tx.execute(`DELETE FROM whatsapp_notifications`);
      await tx.execute(`DELETE FROM repair_jobs`);
      await tx.execute(`DELETE FROM customers`);
      await tx.execute(`DELETE FROM expenses`);

      // Restore Customers
      if (Array.isArray(backupData.customers)) {
        for (const c of backupData.customers) {
          await tx.execute(`
            INSERT INTO customers (id, name, phone, alt_phone, address, email, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `, [c.id, c.name, c.phone, c.alt_phone, c.address, c.email, c.notes, c.created_at, c.updated_at]);
        }
      }

      // Restore Repair Jobs
      if (Array.isArray(backupData.repairJobs)) {
        for (const r of backupData.repairJobs) {
          await tx.execute(`
            INSERT INTO repair_jobs (
              id, customer_id, received_at, brand, model, color, reported_problem, device_condition, accessories_received,
              repair_notes, estimated_cost, advance_payment, expected_delivery_date, actual_completion_date, actual_delivery_date,
              status, created_by, updated_by, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `, [
            r.id, r.customer_id, r.received_at, r.brand, r.model, r.color, r.reported_problem, r.device_condition,
            r.accessories_received, r.repair_notes, r.estimated_cost, r.advance_payment, r.expected_delivery_date,
            r.actual_completion_date, r.actual_delivery_date, r.status, r.created_by, r.updated_by, r.created_at, r.updated_at
          ]);
        }
      }

      // Restore Parts
      if (Array.isArray(backupData.parts)) {
        for (const p of backupData.parts) {
          await tx.execute(`
            INSERT INTO parts (id, sku, name, category, compatible_models, quantity, min_threshold, purchase_price, selling_price, supplier_name, supplier_phone, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `, [p.id, p.sku, p.name, p.category, p.compatible_models, p.quantity, p.min_threshold, p.purchase_price, p.selling_price, p.supplier_name, p.supplier_phone, p.created_at, p.updated_at]);
        }
      }

      // Restore Invoices
      if (Array.isArray(backupData.invoices)) {
        for (const inv of backupData.invoices) {
          await tx.execute(`
            INSERT INTO invoices (id, repair_job_id, customer_id, invoice_date, labor_charges, discount, tax_amount, total_amount, advance_paid, balance_due, payment_status, notes, created_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `, [inv.id, inv.repair_job_id, inv.customer_id, inv.invoice_date, inv.labor_charges, inv.discount, inv.tax_amount, inv.total_amount, inv.advance_paid, inv.balance_due, inv.payment_status, inv.notes, inv.created_by, inv.created_at]);
        }
      }

      // Restore Payments
      if (Array.isArray(backupData.payments)) {
        for (const pm of backupData.payments) {
          await tx.execute(`
            INSERT INTO payments (id, invoice_id, customer_id, repair_job_id, amount, payment_method, reference_no, payment_date, notes, created_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `, [pm.id, pm.invoice_id, pm.customer_id, pm.repair_job_id, pm.amount, pm.payment_method, pm.reference_no, pm.payment_date, pm.notes, pm.created_by, pm.created_at]);
        }
      }

      // Restore Expenses
      if (Array.isArray(backupData.expenses)) {
        for (const ex of backupData.expenses) {
          await tx.execute(`
            INSERT INTO expenses (id, category, amount, expense_date, description, supplier_reference, receipt_file, created_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `, [ex.id, ex.category, ex.amount, ex.expense_date, ex.description, ex.supplier_reference, ex.receipt_file, ex.created_by, ex.created_at]);
        }
      }
    });

    await logAudit(req, 'RESTORE_BACKUP', 'SYSTEM', undefined, 'Restored database from JSON backup file');

    return res.json({ message: 'Database restored successfully.' });
  } catch (err: any) {
    console.error('Restore backup error:', err);
    return res.status(500).json({ error: 'Failed to restore database: ' + err.message });
  }
});

export default router;
