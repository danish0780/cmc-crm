import { Router, Response } from 'express';
import db from '../db';
import { authenticateUser, requireEmployeeOrAdmin, requireAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';

const router = Router();

// GET /api/settings - Fetch shop settings
router.get('/', authenticateUser, requireEmployeeOrAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const rows = db.prepare(`SELECT key, value FROM settings`).all() as any[];
  const settingsObj: Record<string, string> = {};
  for (const row of rows) {
    settingsObj[row.key] = row.value;
  }
  return res.json(settingsObj);
});

// PUT /api/settings - Update settings (Admin only)
router.put('/', authenticateUser, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const settings = req.body; // Record<string, string>

  if (!settings || typeof settings !== 'object') {
    return res.status(400).json({ error: 'Settings object required.' });
  }

  const updateStmt = db.prepare(`
    INSERT INTO settings (key, value, updated_at) VALUES (?, ?, DATETIME('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = DATETIME('now')
  `);

  db.transaction(() => {
    for (const [key, val] of Object.entries(settings)) {
      if (typeof val === 'string') {
        updateStmt.run(key, val);
      }
    }
  })();

  logAudit(req, 'UPDATE_SETTINGS', 'SETTING', undefined, 'Updated application settings');

  return res.json({ message: 'Settings updated successfully.' });
});

export default router;
