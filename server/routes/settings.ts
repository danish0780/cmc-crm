import { Router, Response } from 'express';
import { queryAll, execute, withTransaction } from '../db';
import { authenticateUser, requireEmployeeOrAdmin, requireAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';

const router = Router();

// GET /api/settings - Fetch shop settings
router.get('/', authenticateUser, requireEmployeeOrAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const rows = await queryAll<{ key: string; value: string }>(`SELECT key, value FROM settings`);
    const settingsObj: Record<string, string> = {};
    for (const row of rows) {
      settingsObj[row.key] = row.value;
    }
    return res.json(settingsObj);
  } catch (err: any) {
    console.error('Failed to get settings:', err);
    return res.status(500).json({ error: 'Failed to retrieve settings.' });
  }
});

// PUT /api/settings - Update settings (Admin only)
router.put('/', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const settings = req.body; // Record<string, string>

  if (!settings || typeof settings !== 'object') {
    return res.status(400).json({ error: 'Settings object required.' });
  }

  try {
    await withTransaction(async (tx) => {
      for (const [key, val] of Object.entries(settings)) {
        if (typeof val === 'string') {
          await tx.execute(`
            INSERT INTO settings (key, value, updated_at) VALUES (?, ?, DATETIME('now'))
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = DATETIME('now')
          `, [key, val]);
        }
      }
    });

    await logAudit(req, 'UPDATE_SETTINGS', 'SETTING', undefined, 'Updated application settings');

    return res.json({ message: 'Settings updated successfully.' });
  } catch (err: any) {
    console.error('Failed to update settings:', err);
    return res.status(500).json({ error: 'Failed to update settings.' });
  }
});

export default router;
