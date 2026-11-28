import { Router, Response } from 'express';
import { queryAll, queryOne, execute } from '../db';
import { authenticateUser, requireAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';

const router = Router();

// All expense routes are ADMIN ONLY!

// GET /api/expenses
router.get('/', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { category, startDate, endDate, limit = 100, offset = 0 } = req.query;

  let sql = `
    SELECT e.*, u.name as created_by_name
    FROM expenses e
    LEFT JOIN users u ON e.created_by = u.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (category && typeof category === 'string' && category.trim() !== '') {
    sql += ` AND e.category = ?`;
    params.push(category.trim());
  }

  if (startDate && typeof startDate === 'string') {
    sql += ` AND DATE(e.expense_date) >= ?`;
    params.push(startDate);
  }

  if (endDate && typeof endDate === 'string') {
    sql += ` AND DATE(e.expense_date) <= ?`;
    params.push(endDate);
  }

  sql += ` ORDER BY e.expense_date DESC LIMIT ? OFFSET ?`;
  params.push(parseInt(String(limit), 10), parseInt(String(offset), 10));

  try {
    const expenses = await queryAll(sql, params);
    const total = await queryOne<any>(`SELECT COALESCE(SUM(amount), 0) as total FROM expenses`);

    return res.json({ expenses, totalExpenses: total?.total || 0 });
  } catch (err: any) {
    console.error('Failed to get expenses:', err);
    return res.status(500).json({ error: 'Failed to retrieve expenses.' });
  }
});

// POST /api/expenses
router.post('/', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { category, amount, description, supplierReference, expenseDate } = req.body;

  if (!category || !amount || Number(amount) <= 0 || !description) {
    return res.status(400).json({ error: 'Category, valid positive amount, and description are required.' });
  }

  const date = expenseDate || new Date().toISOString();
  const userId = req.user!.userId;

  try {
    const result = await execute(`
      INSERT INTO expenses (category, amount, expense_date, description, supplier_reference, created_by)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [category.trim(), Number(amount), date, description.trim(), supplierReference?.trim() || null, userId]);

    const expenseId = Number(result.lastInsertRowid);
    await logAudit(req, 'ADD_EXPENSE', 'EXPENSE', String(expenseId), `Recorded expense of ₹${amount} (${category})`);

    const created = await queryOne(`SELECT * FROM expenses WHERE id = ?`, [expenseId]);
    return res.status(201).json(created);
  } catch (err: any) {
    console.error('Failed to create expense:', err);
    return res.status(500).json({ error: 'Failed to record expense.' });
  }
});

// DELETE /api/expenses/:id
router.delete('/:id', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);

  try {
    const existing = await queryOne(`SELECT * FROM expenses WHERE id = ?`, [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Expense record not found.' });
    }

    await execute(`DELETE FROM expenses WHERE id = ?`, [id]);
    await logAudit(req, 'DELETE_EXPENSE', 'EXPENSE', id, `Deleted expense record ID ${id}`);

    return res.json({ message: 'Expense deleted successfully.' });
  } catch (err: any) {
    console.error('Failed to delete expense:', err);
    return res.status(500).json({ error: 'Failed to delete expense.' });
  }
});

export default router;
