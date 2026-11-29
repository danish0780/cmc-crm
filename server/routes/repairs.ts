import { Router, Response } from 'express';
import { queryOne, queryAll, execute, withTransaction } from '../db';
import { authenticateUser, requireEmployeeOrAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';
import { generateJobCardPdf } from './pdf';
import { queueWhatsAppNotification } from './whatsapp';

const router = Router();

// Utility to generate unique Job ID safely (CMC-2026-000001)
export async function generateNextJobId(): Promise<string> {
  const currentYear = new Date().getFullYear();
  const prefix = `CMC-${currentYear}-`;

  const lastJob = await queryOne<any>(`
    SELECT id FROM repair_jobs 
    WHERE id LIKE ? 
    ORDER BY id DESC LIMIT 1
  `, [`${prefix}%`]);

  let nextNum = 1;
  if (lastJob && lastJob.id) {
    const parts = lastJob.id.split('-');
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

// GET /api/repairs/dashboard-counts - Operational counts (Asia/Kolkata date filter)
router.get('/dashboard-counts', authenticateUser, requireEmployeeOrAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  const now = new Date();
  const kolkataOffset = 5.5 * 60 * 60 * 1000;
  const kolkataDate = new Date(now.getTime() + kolkataOffset).toISOString().split('T')[0];

  try {
    // 1. Mobiles Received today
    const receivedToday = await queryOne<any>(`
      SELECT COUNT(*) as count FROM repair_jobs 
      WHERE DATE(received_at, '+05:30') = ?
    `, [kolkataDate]);

    // 2. Mobiles Completed today (Marked DONE today)
    const completedToday = await queryOne<any>(`
      SELECT COUNT(*) as count FROM repair_jobs 
      WHERE status = 'DONE' AND DATE(actual_completion_date, '+05:30') = ?
    `, [kolkataDate]);

    // 3. Current Pending Jobs by status
    const notStarted = await queryOne<any>(`SELECT COUNT(*) as count FROM repair_jobs WHERE status = 'NOT_STARTED'`);
    const inProgress = await queryOne<any>(`SELECT COUNT(*) as count FROM repair_jobs WHERE status = 'IN_PROGRESS'`);
    const donePendingDelivery = await queryOne<any>(`SELECT COUNT(*) as count FROM repair_jobs WHERE status = 'DONE' AND actual_delivery_date IS NULL`);

    return res.json({
      date: kolkataDate,
      receivedToday: Number(receivedToday?.count || 0),
      completedToday: Number(completedToday?.count || 0),
      notStarted: Number(notStarted?.count || 0),
      inProgress: Number(inProgress?.count || 0),
      donePendingDelivery: Number(donePendingDelivery?.count || 0),
    });
  } catch (err: any) {
    console.error('Failed to get repair counts:', err);
    return res.status(500).json({ error: 'Failed to retrieve repair dashboard counts.' });
  }
});

// GET /api/repairs - Search & filter repair jobs
router.get('/', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { status, filterDate, search, limit = 50, offset = 0 } = req.query;

  let sql = `
    SELECT r.*, c.name as customer_name, c.phone as customer_phone, u.name as created_by_name
    FROM repair_jobs r
    JOIN customers c ON r.customer_id = c.id
    LEFT JOIN users u ON r.created_by = u.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (status && (status === 'NOT_STARTED' || status === 'IN_PROGRESS' || status === 'DONE')) {
    sql += ` AND r.status = ?`;
    params.push(status);
  }

  if (filterDate === 'received_today') {
    const kolkataDate = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().split('T')[0];
    sql += ` AND DATE(r.received_at, '+05:30') = ?`;
    params.push(kolkataDate);
  } else if (filterDate === 'completed_today') {
    const kolkataDate = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().split('T')[0];
    sql += ` AND r.status = 'DONE' AND DATE(r.actual_completion_date, '+05:30') = ?`;
    params.push(kolkataDate);
  }

  if (search && typeof search === 'string' && search.trim() !== '') {
    const q = `%${search.trim()}%`;
    sql += ` AND (r.id LIKE ? OR c.name LIKE ? OR c.phone LIKE ? OR r.brand LIKE ? OR r.model LIKE ?)`;
    params.push(q, q, q, q, q);
  }

  sql += ` ORDER BY r.received_at DESC LIMIT ? OFFSET ?`;
  params.push(parseInt(String(limit), 10), parseInt(String(offset), 10));

  try {
    const jobs = await queryAll(sql, params);
    return res.json(jobs);
  } catch (err: any) {
    console.error('Failed to get repairs:', err);
    return res.status(500).json({ error: 'Failed to retrieve repair jobs.' });
  }
});

// GET /api/repairs/:id - Single repair job details with history & PDF status
router.get('/:id', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);

  try {
    const job = await queryOne<any>(`
      SELECT r.*, c.name as customer_name, c.phone as customer_phone, c.address as customer_address,
             u1.name as created_by_name, u2.name as updated_by_name
      FROM repair_jobs r
      JOIN customers c ON r.customer_id = c.id
      LEFT JOIN users u1 ON r.created_by = u1.id
      LEFT JOIN users u2 ON r.updated_by = u2.id
      WHERE r.id = ?
    `, [id]);

    if (!job) {
      return res.status(404).json({ error: 'Repair job not found.' });
    }

    const statusHistory = await queryAll(`
      SELECT h.*, u.name as changed_by_name
      FROM repair_status_history h
      LEFT JOIN users u ON h.changed_by = u.id
      WHERE h.repair_job_id = ?
      ORDER BY h.created_at ASC
    `, [id]);

    return res.json({ job, statusHistory });
  } catch (err: any) {
    console.error('Failed to get repair job:', err);
    return res.status(500).json({ error: 'Failed to retrieve repair details.' });
  }
});

// POST /api/repairs - Create new repair job (supports existing customerId or new customer creation in one safe transaction)
router.post('/', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const {
    customerId: providedCustomerId,
    customerData,
    brand,
    model,
    color,
    reportedProblem,
    deviceCondition,
    accessoriesReceived,
    repairNotes,
    estimatedCost = 0,
    advancePayment = 0,
    expectedDeliveryDate,
    receivedAt: requestedReceivedAt,
  } = req.body;

  if (!brand || !model || !reportedProblem || !deviceCondition) {
    return res.status(400).json({ error: 'Brand, Model, Reported Problem, and Device Condition are required.' });
  }

  if (!providedCustomerId && (!customerData || !customerData.name || !customerData.phone)) {
    return res.status(400).json({ error: 'Customer information (Name and Phone) or existing Customer ID is required.' });
  }

  try {
    let finalCustomerId = providedCustomerId;
    let customer: any = null;

    if (finalCustomerId) {
      customer = await queryOne<any>(`SELECT * FROM customers WHERE id = ?`, [finalCustomerId]);
      if (!customer) {
        return res.status(404).json({ error: 'Customer not found.' });
      }
    } else {
      // Find or create customer safely
      const normalizedPhone = customerData.phone.replace(/[^\d+]/g, '');
      const existing = await queryOne<any>(`
        SELECT * FROM customers 
        WHERE phone = ? OR phone = ? OR alt_phone = ? OR alt_phone = ?
        LIMIT 1
      `, [normalizedPhone, customerData.phone, normalizedPhone, customerData.phone]);

      if (existing) {
        finalCustomerId = existing.id;
        customer = existing;
      } else {
        const custResult = await execute(`
          INSERT INTO customers (name, phone, alt_phone, address, email, notes)
          VALUES (?, ?, ?, ?, ?, ?)
        `, [
          customerData.name.trim(),
          normalizedPhone,
          customerData.altPhone?.trim() || null,
          customerData.address?.trim() || null,
          customerData.email?.trim() || null,
          customerData.notes?.trim() || null,
        ]);
        finalCustomerId = custResult.lastInsertRowid;
        customer = await queryOne<any>(`SELECT * FROM customers WHERE id = ?`, [finalCustomerId]);
      }
    }

    const jobId = await generateNextJobId();
    const userId = req.user!.userId;
    
    // Determine received_at timestamp
    let receivedAt = new Date().toISOString();
    if (requestedReceivedAt) {
      const parsedDate = new Date(requestedReceivedAt);
      if (isNaN(parsedDate.getTime())) {
        return res.status(400).json({ error: 'Invalid received date format.' });
      }

      // Check if requested date is in the past compared to today in Asia/Kolkata
      const kolkataToday = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().split('T')[0];
      const requestedDateKolkata = new Date(parsedDate.getTime() + 5.5 * 3600 * 1000).toISOString().split('T')[0];

      if (requestedDateKolkata < kolkataToday) {
        // Requires backdate permission
        const canBackdate = req.user?.canBackdateRepairs ?? (req.user?.role === 'ADMIN');
        if (!canBackdate) {
          return res.status(403).json({ error: 'Unauthorized: You do not have permission to enter backdated repair jobs.' });
        }
      }
      receivedAt = parsedDate.toISOString();
    }

    // Insert repair job with default status 'NOT_STARTED'
    await execute(`
      INSERT INTO repair_jobs (
        id, customer_id, received_at, brand, model, color, reported_problem,
        device_condition, accessories_received, repair_notes, estimated_cost, advance_payment,
        expected_delivery_date, status, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NOT_STARTED', ?, ?)
    `, [
      jobId, finalCustomerId, receivedAt, brand.trim(), model.trim(), color?.trim() || null,
      reportedProblem.trim(), deviceCondition.trim(), accessoriesReceived?.trim() || null,
      repairNotes?.trim() || null, Number(estimatedCost), Number(advancePayment),
      expectedDeliveryDate || null, userId, userId
    ]);

    // Record initial status history
    await execute(`
      INSERT INTO repair_status_history (repair_job_id, previous_status, new_status, changed_by, notes)
      VALUES (?, NULL, 'NOT_STARTED', ?, 'Job created')
    `, [jobId, userId]);

    await logAudit(req, 'CREATE_REPAIR_JOB', 'REPAIR_JOB', jobId, `Created repair job for ${customer.name} (${brand} ${model})`);

    // Generate Mandatory Job Card PDF
    let pdfPath = '';
    try {
      pdfPath = await generateJobCardPdf(jobId);
    } catch (pdfErr) {
      console.error('Failed to generate Job Card PDF:', pdfErr);
    }

    // Trigger Event A: New Repair Job WhatsApp notification
    try {
      await queueWhatsAppNotification(jobId, 'NEW_JOB', pdfPath);
    } catch (waErr) {
      console.error('Failed to queue WhatsApp notification:', waErr);
    }

    const createdJob = await queryOne(`
      SELECT r.*, c.name as customer_name, c.phone as customer_phone
      FROM repair_jobs r
      JOIN customers c ON r.customer_id = c.id
      WHERE r.id = ?
    `, [jobId]);

    return res.status(201).json(createdJob);
  } catch (err: any) {
    console.error('Create repair error:', err);
    return res.status(500).json({ error: 'Failed to create repair job.' });
  }
});

// PUT /api/repairs/:id/status - Update repair job status with transition rules
router.put('/:id/status', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  const { status: newStatus, notes } = req.body;

  if (!newStatus || (newStatus !== 'NOT_STARTED' && newStatus !== 'IN_PROGRESS' && newStatus !== 'DONE')) {
    return res.status(400).json({ error: 'Status must be NOT_STARTED, IN_PROGRESS, or DONE.' });
  }

  try {
    const currentJob = await queryOne<any>(`SELECT * FROM repair_jobs WHERE id = ?`, [id]);
    if (!currentJob) {
      return res.status(404).json({ error: 'Repair job not found.' });
    }

    const previousStatus = currentJob.status;
    if (previousStatus === newStatus) {
      return res.json({ message: 'Status is already set to ' + newStatus, job: currentJob });
    }

    const userId = req.user!.userId;
    let completionDate = currentJob.actual_completion_date;

    if (newStatus === 'DONE' && previousStatus !== 'DONE') {
      completionDate = new Date().toISOString();
    }

    await execute(`
      UPDATE repair_jobs
      SET status = ?, actual_completion_date = ?, updated_by = ?, updated_at = DATETIME('now')
      WHERE id = ?
    `, [newStatus, completionDate, userId, id]);

    // Record status history
    await execute(`
      INSERT INTO repair_status_history (repair_job_id, previous_status, new_status, changed_by, notes)
      VALUES (?, ?, ?, ?, ?)
    `, [id, previousStatus, newStatus, userId, notes || `Status changed to ${newStatus}`]);

    await logAudit(req, 'UPDATE_REPAIR_STATUS', 'REPAIR_JOB', id, `Status updated from ${previousStatus} to ${newStatus}`);

    // Trigger Event B: Repair marked DONE notification (ONLY when transitioning to DONE)
    if (newStatus === 'DONE' && previousStatus !== 'DONE') {
      try {
        const pdfPath = await generateJobCardPdf(id);
        await queueWhatsAppNotification(id, 'REPAIR_DONE', pdfPath);
      } catch (waErr) {
        console.error('Failed to trigger completion WhatsApp notification:', waErr);
      }
    }

    const updatedJob = await queryOne(`
      SELECT r.*, c.name as customer_name, c.phone as customer_phone
      FROM repair_jobs r
      JOIN customers c ON r.customer_id = c.id
      WHERE r.id = ?
    `, [id]);

    return res.json(updatedJob);
  } catch (err: any) {
    console.error('Update repair status error:', err);
    return res.status(500).json({ error: 'Failed to update repair status.' });
  }
});

// PUT /api/repairs/:id/delivery-confirm - Record physical delivery to customer
router.put('/:id/delivery-confirm', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);

  try {
    const currentJob = await queryOne<any>(`SELECT * FROM repair_jobs WHERE id = ?`, [id]);

    if (!currentJob) {
      return res.status(404).json({ error: 'Repair job not found.' });
    }

    if (currentJob.status !== 'DONE') {
      return res.status(400).json({ error: 'Repair must be marked DONE before physical delivery confirmation.' });
    }

    const actualDeliveryDate = new Date().toISOString();
    await execute(`
      UPDATE repair_jobs
      SET actual_delivery_date = ?, updated_by = ?, updated_at = DATETIME('now')
      WHERE id = ?
    `, [actualDeliveryDate, req.user!.userId, id]);

    await logAudit(req, 'CONFIRM_DELIVERY', 'REPAIR_JOB', id, `Physical delivery confirmed`);

    const updatedJob = await queryOne(`SELECT * FROM repair_jobs WHERE id = ?`, [id]);
    return res.json(updatedJob);
  } catch (err: any) {
    console.error('Delivery confirm error:', err);
    return res.status(500).json({ error: 'Failed to confirm delivery.' });
  }
});

export default router;
