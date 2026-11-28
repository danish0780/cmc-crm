import { Router, Response } from 'express';
import { queryAll } from '../db';
import { authenticateUser, requireAdmin, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// GET /api/audit-logs (Admin only)
router.get('/', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { entityType, limit = 100, offset = 0 } = req.query;

  let sql = `SELECT * FROM audit_logs WHERE 1=1`;
  const params: any[] = [];

  if (entityType && typeof entityType === 'string' && entityType.trim() !== '') {
    sql += ` AND entity_type = ?`;
    params.push(entityType.trim());
  }

  sql += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
  params.push(parseInt(String(limit), 10), parseInt(String(offset), 10));

  try {
    const logs = await queryAll(sql, params);
    return res.json(logs);
  } catch (err: any) {
    console.error('Failed to query audit logs:', err);
    return res.status(500).json({ error: 'Failed to retrieve audit logs.' });
  }
});

export default router;
