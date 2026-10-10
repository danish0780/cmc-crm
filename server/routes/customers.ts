import { Router, Response } from 'express';
import db from '../db';
import { normalizePhoneNumber } from '../utils/phone';
import { authenticateUser, requireEmployeeOrAdmin, requireAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';

const router = Router();

// GET /api/customers - Search or list customers
router.get('/', authenticateUser, requireEmployeeOrAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { query, limit = 50, offset = 0 } = req.query;

  let sql = `
    SELECT c.*, 
      COUNT(r.id) as total_repairs, 
      MAX(r.created_at) as last_visit
    FROM customers c
    LEFT JOIN repair_jobs r ON c.id = r.customer_id
  `;
  const params: any[] = [];

  if (query && typeof query === 'string' && query.trim() !== '') {
    const q = `%${query.trim()}%`;
    const normalizedQ = `%${normalizePhoneNumber(query.trim())}%`;
    sql += ` WHERE c.name LIKE ? OR c.phone LIKE ? OR c.alt_phone LIKE ? OR c.phone LIKE ?`;
    params.push(q, q, q, normalizedQ);
  }

  sql += ` GROUP BY c.id ORDER BY c.updated_at DESC LIMIT ? OFFSET ?`;
  params.push(parseInt(String(limit), 10), parseInt(String(offset), 10));

  const customers = db.prepare(sql).all(...params);
  const totalCount = (db.prepare(`SELECT COUNT(*) as count FROM customers`).get() as any).count;

  return res.json({ customers, total: totalCount });
});

// GET /api/customers/check-duplicate?phone=xxx
router.get('/check-duplicate', authenticateUser, requireEmployeeOrAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { phone } = req.query;
  if (!phone || typeof phone !== 'string') {
    return res.json({ duplicate: false });
  }

  const normalized = normalizePhoneNumber(phone);
  if (!normalized) return res.json({ duplicate: false });

  const existing = db.prepare(`
    SELECT id, name, phone, alt_phone FROM customers 
    WHERE phone = ? OR phone = ? OR alt_phone = ? OR alt_phone = ?
  `).get(normalized, phone, normalized, phone);

  if (existing) {
    return res.json({ duplicate: true, customer: existing });
  }

  return res.json({ duplicate: false });
});

// GET /api/customers/:id - Single customer with complete repair history & permissions check
router.get('/:id', authenticateUser, requireEmployeeOrAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const customer = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(id) as any;

  if (!customer) {
    return res.status(404).json({ error: 'Customer not found.' });
  }

  // Get repair jobs for customer
  const repairs = db.prepare(`
    SELECT r.*, u.name as created_by_name
    FROM repair_jobs r
    LEFT JOIN users u ON r.created_by = u.id
    WHERE r.customer_id = ?
    ORDER BY r.received_at DESC
  `).all(id);

  // If Admin, include financial breakdown
  let financialSummary = null;
  if (req.user?.role === 'ADMIN') {
    const summary = db.prepare(`
      SELECT 
        COALESCE(SUM(total_amount), 0) as total_invoiced,
        COALESCE(SUM(advance_paid), 0) as total_advance,
        COALESCE(SUM(balance_due), 0) as total_balance_due
      FROM invoices
      WHERE customer_id = ?
    `).get(id) as any;

    const payments = db.prepare(`
      SELECT p.*, u.name as collected_by_name
      FROM payments p
      LEFT JOIN users u ON p.created_by = u.id
      WHERE p.customer_id = ?
      ORDER BY p.payment_date DESC
    `).all(id);

    financialSummary = {
      ...summary,
      payments,
    };
  }

  return res.json({
    customer,
    repairs,
    financialSummary, // null for EMPLOYEE role!
  });
});

// POST /api/customers - Create new customer
router.post('/', authenticateUser, requireEmployeeOrAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { name, phone, alt_phone, address, email, notes } = req.body;

  if (!name || !phone) {
    return res.status(400).json({ error: 'Customer name and primary phone number are required.' });
  }

  const normalizedPhone = normalizePhoneNumber(phone);
  const normalizedAlt = alt_phone ? normalizePhoneNumber(alt_phone) : null;

  // Check duplicate phone number
  const existing = db.prepare(`
    SELECT id, name, phone FROM customers WHERE phone = ? OR phone = ?
  `).get(normalizedPhone, phone) as any;

  if (existing) {
    return res.status(409).json({
      error: `A customer with phone number ${phone} already exists (${existing.name}).`,
      existingCustomer: existing,
    });
  }

  const result = db.prepare(`
    INSERT INTO customers (name, phone, alt_phone, address, email, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(name.trim(), normalizedPhone, normalizedAlt, address?.trim() || null, email?.trim() || null, notes?.trim() || null);

  const newCustomerId = result.lastInsertRowid;
  logAudit(req, 'CREATE_CUSTOMER', 'CUSTOMER', String(newCustomerId), `Created customer ${name} (${normalizedPhone})`);

  const created = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(newCustomerId);
  return res.status(201).json(created);
});

// PUT /api/customers/:id - Update customer
router.put('/:id', authenticateUser, requireEmployeeOrAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  const { name, phone, alt_phone, address, email, notes } = req.body;

  const existing = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Customer not found.' });
  }

  const normalizedPhone = phone ? normalizePhoneNumber(phone) : (existing as any).phone;
  const normalizedAlt = alt_phone !== undefined ? (alt_phone ? normalizePhoneNumber(alt_phone) : null) : (existing as any).alt_phone;

  db.prepare(`
    UPDATE customers
    SET name = ?, phone = ?, alt_phone = ?, address = ?, email = ?, notes = ?, updated_at = DATETIME('now')
    WHERE id = ?
  `).run(
    name ? name.trim() : (existing as any).name,
    normalizedPhone,
    normalizedAlt,
    address !== undefined ? (address ? address.trim() : null) : (existing as any).address,
    email !== undefined ? (email ? email.trim() : null) : (existing as any).email,
    notes !== undefined ? (notes ? notes.trim() : null) : (existing as any).notes,
    id
  );

  logAudit(req, 'UPDATE_CUSTOMER', 'CUSTOMER', id, `Updated customer details`);
  const updated = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(id);
  return res.json(updated);
});

// POST /api/customers/merge (Admin only) - Merge target customer into target primary customer
router.post('/merge', authenticateUser, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { primaryCustomerId, secondaryCustomerId } = req.body;

  if (!primaryCustomerId || !secondaryCustomerId || primaryCustomerId === secondaryCustomerId) {
    return res.status(400).json({ error: 'Valid distinct primary and secondary customer IDs are required.' });
  }

  const primary = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(primaryCustomerId);
  const secondary = db.prepare(`SELECT * FROM customers WHERE id = ?`).get(secondaryCustomerId);

  if (!primary || !secondary) {
    return res.status(404).json({ error: 'One or both customer records were not found.' });
  }

  // Re-link repair jobs, invoices, payments to primary customer
  db.prepare(`UPDATE repair_jobs SET customer_id = ? WHERE customer_id = ?`).run(primaryCustomerId, secondaryCustomerId);
  db.prepare(`UPDATE invoices SET customer_id = ? WHERE customer_id = ?`).run(primaryCustomerId, secondaryCustomerId);
  db.prepare(`UPDATE payments SET customer_id = ? WHERE customer_id = ?`).run(primaryCustomerId, secondaryCustomerId);
  db.prepare(`UPDATE whatsapp_notifications SET customer_id = ? WHERE customer_id = ?`).run(primaryCustomerId, secondaryCustomerId);

  // Delete secondary customer
  db.prepare(`DELETE FROM customers WHERE id = ?`).run(secondaryCustomerId);

  logAudit(req, 'MERGE_CUSTOMERS', 'CUSTOMER', String(primaryCustomerId), `Merged customer ID ${secondaryCustomerId} into ${primaryCustomerId}`);

  return res.json({ message: `Merged customer ID ${secondaryCustomerId} into customer ID ${primaryCustomerId} successfully.` });
});

export default router;
