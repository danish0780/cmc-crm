import { Router, Response } from 'express';
import db from '../db';
import { authenticateUser, requireEmployeeOrAdmin, requireAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';

const router = Router();

// Helper to generate Invoice ID safely (INV-2026-000001)
export function generateNextInvoiceId(): string {
  const currentYear = new Date().getFullYear();
  const prefix = `INV-${currentYear}-`;

  const lastInvoice = db.prepare(`
    SELECT id FROM invoices 
    WHERE id LIKE ? 
    ORDER BY id DESC LIMIT 1
  `).get(`${prefix}%`) as any;

  let nextNum = 1;
  if (lastInvoice && lastInvoice.id) {
    const parts = lastInvoice.id.split('-');
    if (parts.length === 3) {
      const parsed = parseInt(parts[2], 10);
      if (!isNaN(parsed)) {
        nextNum = parsed + 1;
      }
    }
  }

  const paddedNum = String(nextNum).padStart(6, '0');
  return `${prefix}${paddedNum}`;
}

// GET /api/billing/invoices - List invoices (ADMIN sees all, EMPLOYEE sees recent operational invoices)
router.get('/invoices', authenticateUser, requireEmployeeOrAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { search, paymentStatus, limit = 50, offset = 0 } = req.query;

  let sql = `
    SELECT i.*, c.name as customer_name, c.phone as customer_phone, r.brand, r.model
    FROM invoices i
    JOIN customers c ON i.customer_id = c.id
    JOIN repair_jobs r ON i.repair_job_id = r.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (paymentStatus && (paymentStatus === 'UNPAID' || paymentStatus === 'PARTIAL' || paymentStatus === 'PAID')) {
    sql += ` AND i.payment_status = ?`;
    params.push(paymentStatus);
  }

  if (search && typeof search === 'string' && search.trim() !== '') {
    const q = `%${search.trim()}%`;
    sql += ` AND (i.id LIKE ? OR i.repair_job_id LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)`;
    params.push(q, q, q, q);
  }

  sql += ` ORDER BY i.created_at DESC LIMIT ? OFFSET ?`;
  params.push(parseInt(String(limit), 10), parseInt(String(offset), 10));

  const invoices = db.prepare(sql).all(...params);
  return res.json(invoices);
});

// GET /api/billing/invoices/:id - Single invoice with items & payments
router.get('/invoices/:id', authenticateUser, requireEmployeeOrAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;

  const invoice = db.prepare(`
    SELECT i.*, c.name as customer_name, c.phone as customer_phone, c.address as customer_address,
           r.brand, r.model, r.reported_problem
    FROM invoices i
    JOIN customers c ON i.customer_id = c.id
    JOIN repair_jobs r ON i.repair_job_id = r.id
    WHERE i.id = ?
  `).get(id) as any;

  if (!invoice) {
    return res.status(404).json({ error: 'Invoice not found.' });
  }

  const items = db.prepare(`SELECT * FROM invoice_items WHERE invoice_id = ?`).all(id);
  const payments = db.prepare(`
    SELECT p.*, u.name as created_by_name
    FROM payments p
    LEFT JOIN users u ON p.created_by = u.id
    WHERE p.invoice_id = ?
    ORDER BY p.payment_date ASC
  `).all(id);

  return res.json({ invoice, items, payments });
});

// POST /api/billing/invoices - Create invoice for repair job
router.post('/invoices', authenticateUser, requireEmployeeOrAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { repairJobId, laborCharges = 0, discount = 0, taxAmount = 0, items = [] } = req.body;

  if (!repairJobId) {
    return res.status(400).json({ error: 'Repair Job ID is required.' });
  }

  const job = db.prepare(`SELECT * FROM repair_jobs WHERE id = ?`).get(repairJobId) as any;
  if (!job) {
    return res.status(404).json({ error: 'Repair job not found.' });
  }

  // Check if invoice already exists for this job
  const existingInvoice = db.prepare(`SELECT id FROM invoices WHERE repair_job_id = ?`).get(repairJobId);
  if (existingInvoice) {
    return res.status(400).json({ error: `An invoice (${(existingInvoice as any).id}) already exists for this repair job.` });
  }

  let calculatedItemsTotal = 0;
  for (const item of items) {
    calculatedItemsTotal += Number(item.totalPrice || (item.quantity * item.unitPrice));
  }

  const labor = Number(laborCharges);
  const disc = Number(discount);
  const tax = Number(taxAmount);
  const totalAmount = Math.max(0, calculatedItemsTotal + labor + tax - disc);
  const advancePaid = Number(job.advance_payment || 0);
  const balanceDue = Math.max(0, totalAmount - advancePaid);
  const paymentStatus = balanceDue === 0 ? 'PAID' : (advancePaid > 0 ? 'PARTIAL' : 'UNPAID');

  const invoiceId = generateNextInvoiceId();
  const userId = req.user!.userId;

  db.transaction(() => {
    db.prepare(`
      INSERT INTO invoices (
        id, repair_job_id, customer_id, labor_charges, discount, tax_amount, total_amount, advance_paid, balance_due, payment_status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      invoiceId, repairJobId, job.customer_id, labor, disc, tax, totalAmount, advancePaid, balanceDue, paymentStatus, userId
    );

    // Save line items
    const insertItem = db.prepare(`
      INSERT INTO invoice_items (invoice_id, item_type, part_id, description, quantity, unit_price, total_price)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of items) {
      insertItem.run(
        invoiceId,
        item.itemType || 'LABOR',
        item.partId || null,
        item.description || 'Repair charge',
        Number(item.quantity || 1),
        Number(item.unitPrice || 0),
        Number(item.totalPrice || (item.quantity * item.unitPrice))
      );
    }

    // Record initial advance payment if present
    if (advancePaid > 0) {
      db.prepare(`
        INSERT INTO payments (invoice_id, customer_id, repair_job_id, amount, payment_method, notes, created_by)
        VALUES (?, ?, ?, ?, 'CASH', 'Advance payment received at job receipt', ?)
      `).run(invoiceId, job.customer_id, repairJobId, advancePaid, userId);
    }
  })();

  logAudit(req, 'CREATE_INVOICE', 'INVOICE', invoiceId, `Created invoice for ${repairJobId} totaling ₹${totalAmount}`);

  const created = db.prepare(`SELECT * FROM invoices WHERE id = ?`).get(invoiceId);
  return res.status(201).json(created);
});

// POST /api/billing/payments - Record customer payment (Cash/UPI)
router.post('/payments', authenticateUser, requireEmployeeOrAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { invoiceId, amount, paymentMethod = 'CASH', referenceNo, notes } = req.body;

  if (!invoiceId || !amount || Number(amount) <= 0) {
    return res.status(400).json({ error: 'Invoice ID and valid positive payment amount required.' });
  }

  const invoice = db.prepare(`SELECT * FROM invoices WHERE id = ?`).get(invoiceId) as any;
  if (!invoice) {
    return res.status(404).json({ error: 'Invoice not found.' });
  }

  const paymentAmt = Number(amount);
  if (paymentAmt > invoice.balance_due + 0.01) {
    return res.status(400).json({ error: `Payment amount (₹${paymentAmt}) exceeds current balance due (₹${invoice.balance_due}).` });
  }

  const newBalanceDue = Math.max(0, invoice.balance_due - paymentAmt);
  const newStatus = newBalanceDue === 0 ? 'PAID' : 'PARTIAL';
  const userId = req.user!.userId;

  db.transaction(() => {
    db.prepare(`
      INSERT INTO payments (invoice_id, customer_id, repair_job_id, amount, payment_method, reference_no, notes, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(invoiceId, invoice.customer_id, invoice.repair_job_id, paymentAmt, paymentMethod, referenceNo || null, notes || null, userId);

    db.prepare(`
      UPDATE invoices
      SET balance_due = ?, payment_status = ?
      WHERE id = ?
    `).run(newBalanceDue, newStatus, invoiceId);
  })();

  logAudit(req, 'RECORD_PAYMENT', 'PAYMENT', invoiceId, `Recorded ₹${paymentAmt} via ${paymentMethod}`);

  const updatedInvoice = db.prepare(`SELECT * FROM invoices WHERE id = ?`).get(invoiceId);
  return res.json(updatedInvoice);
});

export default router;
