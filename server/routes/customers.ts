import { Router, Response } from 'express';
import { queryAll, queryOne, execute, withTransaction } from '../db';
import { normalizePhoneNumber } from '../utils/phone';
import { authenticateUser, requireEmployeeOrAdmin, requireAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';

const router = Router();

// GET /api/customers - Search or list customers
router.get('/', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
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

  try {
    const customers = await queryAll(sql, params);
    const totalCount = await queryOne<any>(`SELECT COUNT(*) as count FROM customers`);

    return res.json({ customers, total: totalCount?.count || 0 });
  } catch (err: any) {
    console.error('Failed to get customers:', err);
    return res.status(500).json({ error: 'Failed to retrieve customers.' });
  }
});

// GET /api/customers/check-duplicate?phone=xxx
router.get('/check-duplicate', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { phone } = req.query;
  if (!phone || typeof phone !== 'string') {
    return res.json({ duplicate: false });
  }

  const normalized = normalizePhoneNumber(phone);
  if (!normalized) return res.json({ duplicate: false });

  try {
    const existing = await queryOne(`
      SELECT id, name, phone, alt_phone FROM customers 
      WHERE phone = ? OR phone = ? OR alt_phone = ? OR alt_phone = ?
    `, [normalized, phone, normalized, phone]);

    if (existing) {
      return res.json({ duplicate: true, customer: existing });
    }

    return res.json({ duplicate: false });
  } catch (err: any) {
    console.error('Check duplicate error:', err);
    return res.status(500).json({ error: 'Failed to check duplicate customer.' });
  }
});

// GET /api/customers/lookup-by-phone?phone=xxx - Complete phone-first intelligent lookup
router.get('/lookup-by-phone', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { phone } = req.query;
  if (!phone || typeof phone !== 'string') {
    return res.status(400).json({ error: 'Phone number parameter is required.' });
  }

  const normalized = normalizePhoneNumber(phone);
  if (!normalized || normalized.length < 10) {
    return res.json({ found: false, message: 'Invalid or incomplete phone number' });
  }

  try {
    const customer = await queryOne<any>(`
      SELECT * FROM customers 
      WHERE phone = ? OR phone = ? OR alt_phone = ? OR alt_phone = ?
      LIMIT 1
    `, [normalized, phone, normalized, phone]);

    if (!customer) {
      return res.json({ found: false, normalizedPhone: normalized });
    }

    // Retrieve previous repair history
    const repairs = await queryAll(`
      SELECT r.id, r.brand, r.model, r.color, r.reported_problem, r.device_condition,
             r.status, r.received_at, r.estimated_cost, r.advance_payment, r.actual_delivery_date
      FROM repair_jobs r
      WHERE r.customer_id = ?
      ORDER BY r.received_at DESC
      LIMIT 10
    `, [customer.id]);

    // Financial balance calculation
    const balance = await queryOne<any>(`
      SELECT 
        COALESCE(SUM(balance_due), 0) as total_balance_due,
        COALESCE(SUM(total_amount), 0) as total_invoiced,
        COALESCE(SUM(advance_paid), 0) as total_advance
      FROM invoices
      WHERE customer_id = ?
    `, [customer.id]);

    return res.json({
      found: true,
      customer,
      normalizedPhone: normalized,
      history: {
        totalRepairs: repairs.length,
        previousRepairs: repairs,
        totalBalanceDue: Number(balance?.total_balance_due || 0),
        totalInvoiced: Number(balance?.total_invoiced || 0),
        lastVisit: repairs[0]?.received_at || customer.created_at,
      }
    });
  } catch (err: any) {
    console.error('Lookup customer by phone error:', err);
    return res.status(500).json({ error: 'Failed to lookup customer.' });
  }
});

// GET /api/customers/:id - Single customer with complete repair history & permissions check
router.get('/:id', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;

  try {
    const customer = await queryOne(`SELECT * FROM customers WHERE id = ?`, [id]);

    if (!customer) {
      return res.status(404).json({ error: 'Customer not found.' });
    }

    // Get repair jobs for customer
    const repairs = await queryAll(`
      SELECT r.*, u.name as created_by_name
      FROM repair_jobs r
      LEFT JOIN users u ON r.created_by = u.id
      WHERE r.customer_id = ?
      ORDER BY r.received_at DESC
    `, [id]);

    // If Admin, include financial breakdown
    let financialSummary = null;
    if (req.user?.role === 'ADMIN') {
      const summary = await queryOne<any>(`
        SELECT 
          COALESCE(SUM(total_amount), 0) as total_invoiced,
          COALESCE(SUM(advance_paid), 0) as total_advance,
          COALESCE(SUM(balance_due), 0) as total_balance_due
        FROM invoices
        WHERE customer_id = ?
      `, [id]);

      const payments = await queryAll(`
        SELECT p.*, u.name as collected_by_name
        FROM payments p
        LEFT JOIN users u ON p.created_by = u.id
        WHERE p.customer_id = ?
        ORDER BY p.payment_date DESC
      `, [id]);

      financialSummary = {
        ...summary,
        payments,
      };
    }

    return res.json({
      customer,
      repairs,
      financialSummary,
    });
  } catch (err: any) {
    console.error('Failed to get customer details:', err);
    return res.status(500).json({ error: 'Failed to retrieve customer.' });
  }
});

// POST /api/customers - Create new customer
router.post('/', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { name, phone, alt_phone, address, email, notes } = req.body;

  if (!name || !phone) {
    return res.status(400).json({ error: 'Customer name and primary phone number are required.' });
  }

  const normalizedPhone = normalizePhoneNumber(phone);
  const normalizedAlt = alt_phone ? normalizePhoneNumber(alt_phone) : null;

  try {
    // Check duplicate phone number
    const existing = await queryOne<any>(`
      SELECT id, name, phone FROM customers WHERE phone = ? OR phone = ?
    `, [normalizedPhone, phone]);

    if (existing) {
      return res.status(409).json({
        error: `A customer with phone number ${phone} already exists (${existing.name}).`,
        existingCustomer: existing,
      });
    }

    const result = await execute(`
      INSERT INTO customers (name, phone, alt_phone, address, email, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [name.trim(), normalizedPhone, normalizedAlt, address?.trim() || null, email?.trim() || null, notes?.trim() || null]);

    const newCustomerId = result.lastInsertRowid;
    await logAudit(req, 'CREATE_CUSTOMER', 'CUSTOMER', String(newCustomerId), `Created customer ${name} (${normalizedPhone})`);

    const created = await queryOne(`SELECT * FROM customers WHERE id = ?`, [newCustomerId]);
    return res.status(201).json(created);
  } catch (err: any) {
    console.error('Failed to create customer:', err);
    return res.status(500).json({ error: 'Failed to create customer.' });
  }
});

// PUT /api/customers/:id - Update customer
router.put('/:id', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  const { name, phone, alt_phone, address, email, notes } = req.body;

  try {
    const existing = await queryOne<any>(`SELECT * FROM customers WHERE id = ?`, [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Customer not found.' });
    }

    const normalizedPhone = phone ? normalizePhoneNumber(phone) : existing.phone;
    const normalizedAlt = alt_phone !== undefined ? (alt_phone ? normalizePhoneNumber(alt_phone) : null) : existing.alt_phone;

    await execute(`
      UPDATE customers
      SET name = ?, phone = ?, alt_phone = ?, address = ?, email = ?, notes = ?, updated_at = DATETIME('now')
      WHERE id = ?
    `, [
      name ? name.trim() : existing.name,
      normalizedPhone,
      normalizedAlt,
      address !== undefined ? (address ? address.trim() : null) : existing.address,
      email !== undefined ? (email ? email.trim() : null) : existing.email,
      notes !== undefined ? (notes ? notes.trim() : null) : existing.notes,
      id
    ]);

    await logAudit(req, 'UPDATE_CUSTOMER', 'CUSTOMER', id, `Updated customer details`);
    const updated = await queryOne(`SELECT * FROM customers WHERE id = ?`, [id]);
    return res.json(updated);
  } catch (err: any) {
    console.error('Failed to update customer:', err);
    return res.status(500).json({ error: 'Failed to update customer.' });
  }
});

// POST /api/customers/merge (Admin only) - Merge target customer into target primary customer
router.post('/merge', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { primaryCustomerId, secondaryCustomerId } = req.body;

  if (!primaryCustomerId || !secondaryCustomerId || primaryCustomerId === secondaryCustomerId) {
    return res.status(400).json({ error: 'Valid distinct primary and secondary customer IDs are required.' });
  }

  try {
    await withTransaction(async (tx) => {
      const primary = await tx.queryOne(`SELECT * FROM customers WHERE id = ?`, [primaryCustomerId]);
      const secondary = await tx.queryOne(`SELECT * FROM customers WHERE id = ?`, [secondaryCustomerId]);

      if (!primary || !secondary) {
        throw new Error('One or both customer records were not found.');
      }

      // Re-link repair jobs, invoices, payments to primary customer
      await tx.execute(`UPDATE repair_jobs SET customer_id = ? WHERE customer_id = ?`, [primaryCustomerId, secondaryCustomerId]);
      await tx.execute(`UPDATE invoices SET customer_id = ? WHERE customer_id = ?`, [primaryCustomerId, secondaryCustomerId]);
      await tx.execute(`UPDATE payments SET customer_id = ? WHERE customer_id = ?`, [primaryCustomerId, secondaryCustomerId]);
      await tx.execute(`UPDATE whatsapp_notifications SET customer_id = ? WHERE customer_id = ?`, [primaryCustomerId, secondaryCustomerId]);

      // Delete secondary customer
      await tx.execute(`DELETE FROM customers WHERE id = ?`, [secondaryCustomerId]);
    });

    await logAudit(req, 'MERGE_CUSTOMERS', 'CUSTOMER', String(primaryCustomerId), `Merged customer ID ${secondaryCustomerId} into ${primaryCustomerId}`);

    return res.json({ message: `Merged customer ID ${secondaryCustomerId} into customer ID ${primaryCustomerId} successfully.` });
  } catch (err: any) {
    console.error('Failed to merge customers:', err);
    return res.status(400).json({ error: err.message || 'Failed to merge customers.' });
  }
});

export default router;
