import { Router, Response } from 'express';
import db from '../db';
import { authenticateUser, requireAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';

const router = Router();

// All expense routes are ADMIN ONLY!

// GET /api/expenses
router.get('/', authenticateUser, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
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

  const expenses = db.prepare(sql).all(...params);
  const total = db.prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM expenses`).get() as any;

  return res.json({ expenses, totalExpenses: total.total });
});

// POST /api/expenses
router.post('/', authenticateUser, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { category, amount, description, supplierReference, expenseDate } = req.body;

  if (!category || !amount || Number(amount) <= 0 || !description) {
    return res.status(400).json({ error: 'Category, valid positive amount, and description are required.' });
  }

  const date = expenseDate || new Date().toISOString();
  const userId = req.user!.userId;

  const result = db.prepare(`
    INSERT INTO expenses (category, amount, expense_date, description, supplier_reference, created_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(category.trim(), Number(amount), date, description.trim(), supplierReference?.trim() || null, userId);

  const expenseId = Number(result.lastInsertRowid);
  logAudit(req, 'ADD_EXPENSE', 'EXPENSE', String(expenseId), `Recorded expense of ₹${amount} (${category})`);

  const created = db.prepare(`SELECT * FROM expenses WHERE id = ?`).get(expenseId);
  return res.status(201).json(created);
});

// DELETE /api/expenses/:id
router.delete('/:id', authenticateUser, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);

  const existing = db.prepare(`SELECT * FROM expenses WHERE id = ?`).get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Expense record not found.' });
  }

  db.prepare(`DELETE FROM expenses WHERE id = ?`).run(id);
  logAudit(req, 'DELETE_EXPENSE', 'EXPENSE', id, `Deleted expense record ID ${id}`);

  return res.json({ message: 'Expense deleted successfully.' });
});

export default router;
