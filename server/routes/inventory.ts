import { Router, Response } from 'express';
import { queryOne, queryAll, execute, withTransaction } from '../db';
import { authenticateUser, requireEmployeeOrAdmin, requireAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';

const router = Router();

// GET /api/inventory - List parts (Filtered by role: purchase_price & valuation stripped for EMPLOYEE)
router.get('/', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { category, search, lowStockOnly } = req.query;

  let sql = `SELECT * FROM parts WHERE 1=1`;
  const params: any[] = [];

  if (category && typeof category === 'string' && category.trim() !== '') {
    sql += ` AND category = ?`;
    params.push(category.trim());
  }

  if (lowStockOnly === 'true') {
    sql += ` AND quantity <= min_threshold`;
  }

  if (search && typeof search === 'string' && search.trim() !== '') {
    const q = `%${search.trim()}%`;
    sql += ` AND (name LIKE ? OR sku LIKE ? OR compatible_models LIKE ? OR category LIKE ?)`;
    params.push(q, q, q, q);
  }

  sql += ` ORDER BY name ASC`;

  try {
    const parts = (await queryAll(sql, params)) as any[];

    // Server-side financial restriction: Remove purchase_price for EMPLOYEE role!
    const sanitizedParts = parts.map(p => {
      if (req.user?.role !== 'ADMIN') {
        const { purchase_price, ...employeeSafe } = p;
        return employeeSafe;
      }
      return p;
    });

    return res.json(sanitizedParts);
  } catch (err: any) {
    console.error('Failed to get inventory:', err);
    return res.status(500).json({ error: 'Failed to retrieve inventory.' });
  }
});

// GET /api/inventory/low-stock-alerts
router.get('/low-stock-alerts', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const lowStock = await queryAll(`
      SELECT id, sku, name, category, quantity, min_threshold, selling_price
      FROM parts
      WHERE quantity <= min_threshold
      ORDER BY quantity ASC
    `);

    return res.json(lowStock);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to retrieve low stock alerts.' });
  }
});

// GET /api/inventory/valuation (Admin only)
router.get('/valuation', authenticateUser, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const valuation = await queryOne(`
      SELECT 
        COUNT(*) as total_skus,
        COALESCE(SUM(quantity), 0) as total_units,
        COALESCE(SUM(quantity * purchase_price), 0) as total_purchase_valuation,
        COALESCE(SUM(quantity * selling_price), 0) as total_selling_valuation
      FROM parts
    `);

    return res.json(valuation);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to retrieve inventory valuation.' });
  }
});

// POST /api/inventory (Admin only: Add new spare part)
router.post('/', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { sku, name, category, compatibleModels, quantity = 0, minThreshold = 2, purchasePrice = 0, sellingPrice = 0, supplierName, supplierPhone } = req.body;

  if (!name || !category) {
    return res.status(400).json({ error: 'Part name and category are required.' });
  }

  try {
    const result = await execute(`
      INSERT INTO parts (
        sku, name, category, compatible_models, quantity, min_threshold, purchase_price, selling_price, supplier_name, supplier_phone
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      sku?.trim() || null,
      name.trim(),
      category.trim(),
      compatibleModels?.trim() || null,
      Number(quantity),
      Number(minThreshold),
      Number(purchasePrice),
      Number(sellingPrice),
      supplierName?.trim() || null,
      supplierPhone?.trim() || null
    ]);

    const partId = Number(result.lastInsertRowid);

    // Log initial purchase movement if quantity > 0
    if (Number(quantity) > 0) {
      await execute(`
        INSERT INTO stock_movements (part_id, movement_type, quantity, reason, created_by)
        VALUES (?, 'PURCHASE', ?, 'Initial inventory stock', ?)
      `, [partId, Number(quantity), req.user!.userId]);
    }

    await logAudit(req, 'ADD_PART', 'PART', String(partId), `Added part ${name} (${category})`);

    const created = await queryOne(`SELECT * FROM parts WHERE id = ?`, [partId]);
    return res.status(201).json(created);
  } catch (err: any) {
    console.error('Add part error:', err);
    return res.status(500).json({ error: 'Failed to add spare part.' });
  }
});

// PUT /api/inventory/:id (Admin only: Edit part)
router.put('/:id', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  const { sku, name, category, compatibleModels, minThreshold, purchasePrice, sellingPrice, supplierName, supplierPhone } = req.body;

  try {
    const existing = await queryOne(`SELECT * FROM parts WHERE id = ?`, [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Part not found.' });
    }

    await execute(`
      UPDATE parts
      SET sku = ?, name = ?, category = ?, compatible_models = ?, min_threshold = ?, purchase_price = ?, selling_price = ?, supplier_name = ?, supplier_phone = ?, updated_at = DATETIME('now')
      WHERE id = ?
    `, [
      sku?.trim() || null,
      name.trim(),
      category.trim(),
      compatibleModels?.trim() || null,
      Number(minThreshold),
      Number(purchasePrice),
      Number(sellingPrice),
      supplierName?.trim() || null,
      supplierPhone?.trim() || null,
      id
    ]);

    await logAudit(req, 'UPDATE_PART', 'PART', id, `Updated part ${name}`);
    const updated = await queryOne(`SELECT * FROM parts WHERE id = ?`, [id]);
    return res.json(updated);
  } catch (err: any) {
    console.error('Update part error:', err);
    return res.status(500).json({ error: 'Failed to update part.' });
  }
});

// POST /api/inventory/:id/adjust (Admin only or Employee for repair deduction)
router.post('/:id/adjust', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  const { adjustmentType, quantity, reason, repairJobId } = req.body;

  if (!quantity || Number(quantity) <= 0) {
    return res.status(400).json({ error: 'Valid positive quantity required.' });
  }

  try {
    const part = await queryOne<any>(`SELECT * FROM parts WHERE id = ?`, [id]);
    if (!part) {
      return res.status(404).json({ error: 'Part not found.' });
    }

    const delta = (adjustmentType === 'REDUCTION' || adjustmentType === 'REPAIR_CONSUMPTION') ? -Math.abs(Number(quantity)) : Math.abs(Number(quantity));

    if (delta < 0 && part.quantity + delta < 0) {
      return res.status(400).json({ error: `Insufficient stock for ${part.name}. Current stock: ${part.quantity}` });
    }

    // Idempotency check for repair consumption
    if (repairJobId && adjustmentType === 'REPAIR_CONSUMPTION') {
      const existingDeduction = await queryOne(`
        SELECT id FROM stock_movements 
        WHERE part_id = ? AND repair_job_id = ? AND movement_type = 'REPAIR_CONSUMPTION'
      `, [id, repairJobId]);

      if (existingDeduction) {
        return res.status(400).json({ error: 'Part consumption already recorded for this repair job.' });
      }
    }

    await withTransaction(async (tx) => {
      await tx.execute(`UPDATE parts SET quantity = quantity + ?, updated_at = DATETIME('now') WHERE id = ?`, [delta, id]);

      await tx.execute(`
        INSERT INTO stock_movements (part_id, repair_job_id, movement_type, quantity, reason, created_by)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        id,
        repairJobId || null,
        adjustmentType === 'REPAIR_CONSUMPTION' ? 'REPAIR_CONSUMPTION' : (delta > 0 ? 'PURCHASE' : 'ADJUSTMENT'),
        delta,
        reason?.trim() || `Manual stock adjustment`,
        req.user!.userId
      ]);
    });

    await logAudit(req, 'ADJUST_STOCK', 'PART', id, `Adjusted stock by ${delta} units for ${part.name}`);

    const updated = await queryOne(`SELECT * FROM parts WHERE id = ?`, [id]);
    return res.json(updated);
  } catch (err: any) {
    console.error('Adjust stock error:', err);
    return res.status(400).json({ error: err.message || 'Failed to adjust stock.' });
  }
});

// GET /api/inventory/:id/movements - View stock movement history
router.get('/:id/movements', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;

  try {
    const movements = await queryAll(`
      SELECT m.*, u.name as created_by_name
      FROM stock_movements m
      LEFT JOIN users u ON m.created_by = u.id
      WHERE m.part_id = ?
      ORDER BY m.created_at DESC
    `, [id]);

    return res.json(movements);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to retrieve stock movements.' });
  }
});

export default router;
