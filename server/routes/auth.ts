import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { queryOne, queryAll, execute, withTransaction } from '../db';
import { generateToken } from '../utils/jwt';
import { authenticateUser, requireAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';

const router = Router();

// GET /api/auth/setup-status - Check if initial admin setup is required
router.get('/setup-status', async (_req, res) => {
  try {
    const userCount = await queryOne<any>(`SELECT COUNT(*) as count FROM users`);
    return res.json({ needsSetup: Number(userCount?.count || 0) === 0 });
  } catch (err: any) {
    console.error('Setup status error:', err);
    return res.status(500).json({ error: 'Failed to check setup status.' });
  }
});

// POST /api/auth/setup-admin - First-time secure administrator setup (Only when 0 users exist)
router.post('/setup-admin', async (req, res) => {
  try {
    const userCount = await queryOne<any>(`SELECT COUNT(*) as count FROM users`);
    if (Number(userCount?.count || 0) > 0) {
      return res.status(400).json({ error: 'Initial administrator account is already configured.' });
    }

    const { username, name, password } = req.body;
    if (!username || !name || !password || password.length < 8) {
      return res.status(400).json({ error: 'Username, full name, and strong password (minimum 8 characters) are required.' });
    }

    // Prevent default insecure passwords in production
    if (password === 'admin123' || password === 'emp123' || password === 'password') {
      return res.status(400).json({ error: 'Default or easily guessable passwords (e.g. admin123, emp123) are not permitted in production.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const result = await execute(`
      INSERT INTO users (username, name, password_hash, role, is_active)
      VALUES (?, ?, ?, 'ADMIN', 1)
    `, [username.trim(), name.trim(), passwordHash]);

    return res.status(201).json({
      message: 'Primary Administrator account created successfully. You can now login.',
      userId: result.lastInsertRowid,
    });
  } catch (err: any) {
    console.error('Setup admin error:', err);
    return res.status(500).json({ error: 'Failed to configure initial administrator.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  // Validate credentials
  try {
    const user = await queryOne<any>(`SELECT * FROM users WHERE username = ?`, [username.trim()]);

    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'Invalid username or account is disabled.' });
    }

    const passwordValid = bcrypt.compareSync(password, user.password_hash);
    if (!passwordValid) {
      return res.status(401).json({ error: 'Invalid password.' });
    }

    // Session limit check (Max 3 concurrent active sessions)
    // Clean up expired sessions first
    await execute(`DELETE FROM sessions WHERE expires_at <= DATETIME('now')`);

    let maxSessions = 3;
    try {
      const maxSessionsSetting = await queryOne<any>(`SELECT value FROM settings WHERE key = 'max_concurrent_sessions'`);
      if (maxSessionsSetting?.value) {
        maxSessions = parseInt(maxSessionsSetting.value, 10);
      }
    } catch (e) {
      // In case settings table uses shop_name schema or lacks key/value
      maxSessions = 3;
    }

    const activeSessions = await queryOne<any>(`SELECT COUNT(*) as count FROM sessions WHERE expires_at > DATETIME('now')`);

    if (Number(activeSessions?.count || 0) >= maxSessions) {
      // Evict oldest session if limit reached to allow active user
      const oldestSession = await queryOne<any>(`SELECT id FROM sessions ORDER BY created_at ASC LIMIT 1`);
      if (oldestSession) {
        await execute(`DELETE FROM sessions WHERE id = ?`, [oldestSession.id]);
      }
    }

    const sessionId = crypto.randomUUID();
    const token = generateToken({
      userId: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      sessionId,
    });

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';
    const userAgent = req.headers['user-agent'] || 'Unknown';

    await execute(`
      INSERT INTO sessions (id, user_id, token, expires_at, ip_address, user_agent)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [sessionId, user.id, token, expiresAt, ipAddress, userAgent]);

    const isDefaultPassword = (user.username === 'admin' && bcrypt.compareSync('admin123', user.password_hash)) ||
                            (user.username === 'employee' && bcrypt.compareSync('emp123', user.password_hash));

    await logAudit({ user: { userId: user.id, name: user.name, role: user.role, username: user.username, sessionId } } as any, 'LOGIN', 'USER', String(user.id), `Logged in from ${ipAddress}`);

    return res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        canBackdateRepairs: user.role === 'ADMIN' || Boolean(user.can_backdate_repairs),
        requiresPasswordChange: isDefaultPassword,
      },
    });
  } catch (err: any) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'An error occurred during authentication.' });
  }
});

// POST /api/auth/logout
router.post('/logout', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
  if (req.user?.sessionId) {
    try {
      await execute(`DELETE FROM sessions WHERE id = ?`, [req.user.sessionId]);
      await logAudit(req, 'LOGOUT', 'USER', String(req.user.userId));
    } catch (err) {
      console.error('Logout error:', err);
    }
  }
  return res.json({ message: 'Logged out successfully.' });
});

// GET /api/auth/me
router.get('/me', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  try {
    const user = await queryOne<any>(`SELECT * FROM users WHERE id = ?`, [req.user?.userId]);
    const isDefaultPassword = user ? (
      (user.username === 'admin' && bcrypt.compareSync('admin123', user.password_hash)) ||
      (user.username === 'employee' && bcrypt.compareSync('emp123', user.password_hash))
    ) : false;

    return res.json({
      user: {
        id: req.user?.userId,
        username: req.user?.username,
        name: req.user?.name,
        role: req.user?.role,
        canBackdateRepairs: req.user?.canBackdateRepairs ?? (req.user?.role === 'ADMIN'),
        requiresPasswordChange: isDefaultPassword,
      }
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to retrieve profile.' });
  }
});

// POST /api/auth/change-password
router.post('/change-password', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }

  try {
    const user = await queryOne<any>(`SELECT password_hash FROM users WHERE id = ?`, [req.user?.userId]);
    if (!user || !bcrypt.compareSync(currentPassword, user.password_hash)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const newHash = bcrypt.hashSync(newPassword, 10);
    await execute(`UPDATE users SET password_hash = ?, updated_at = DATETIME('now') WHERE id = ?`, [newHash, req.user?.userId]);

    await logAudit(req, 'CHANGE_PASSWORD', 'USER', String(req.user?.userId));
    return res.json({ message: 'Password updated successfully.' });
  } catch (err: any) {
    console.error('Change password error:', err);
    return res.status(500).json({ error: 'Failed to update password.' });
  }
});

// --- ADMIN USER MANAGEMENT ENDPOINTS ---

// GET /api/auth/employees (Admin only)
router.get('/employees', authenticateUser, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    let employees: any[] = [];
    try {
      employees = await queryAll(`
        SELECT id, username, name, role, can_backdate_repairs, is_active, created_at, updated_at
        FROM users
        ORDER BY role ASC, name ASC
      `);
    } catch (colErr: any) {
      employees = await queryAll(`
        SELECT id, username, name, role, 0 as can_backdate_repairs, is_active, created_at, updated_at
        FROM users
        ORDER BY role ASC, name ASC
      `);
    }
    return res.json(employees);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to retrieve employees.' });
  }
});

// POST /api/auth/employees (Admin only)
router.post('/employees', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { username, name, password, role, can_backdate_repairs } = req.body;

  if (!username || !name || !password || !role) {
    return res.status(400).json({ error: 'All fields (username, name, password, role) are required.' });
  }

  if (role !== 'ADMIN' && role !== 'EMPLOYEE') {
    return res.status(400).json({ error: 'Role must be either ADMIN or EMPLOYEE.' });
  }

  try {
    const existing = await queryOne(`SELECT id FROM users WHERE username = ?`, [username.trim()]);
    if (existing) {
      return res.status(400).json({ error: 'Username already exists.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const allowBackdate = role === 'ADMIN' ? 1 : (can_backdate_repairs ? 1 : 0);
    const result = await execute(`
      INSERT INTO users (username, name, password_hash, role, can_backdate_repairs, is_active)
      VALUES (?, ?, ?, ?, ?, 1)
    `, [username.trim(), name.trim(), passwordHash, role, allowBackdate]);

    await logAudit(req, 'CREATE_USER', 'USER', String(result.lastInsertRowid), `Created user ${username} (${role})`);

    return res.status(201).json({
      id: result.lastInsertRowid,
      username: username.trim(),
      name: name.trim(),
      role,
      can_backdate_repairs: allowBackdate,
      is_active: 1,
    });
  } catch (err: any) {
    console.error('Create employee error:', err);
    return res.status(500).json({ error: 'Failed to create user.' });
  }
});

// PUT /api/auth/employees/:id (Admin only)
router.put('/employees/:id', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  const { name, is_active, role, password, can_backdate_repairs } = req.body;

  try {
    const user = await queryOne<any>(`SELECT * FROM users WHERE id = ?`, [id]);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    // Prevent disabling sole admin
    if (user.username === 'admin' && is_active === 0) {
      return res.status(400).json({ error: 'The primary Admin user cannot be disabled.' });
    }

    let query = `UPDATE users SET updated_at = DATETIME('now')`;
    const params: any[] = [];

    if (name !== undefined) {
      query += `, name = ?`;
      params.push(name.trim());
    }
    if (is_active !== undefined) {
      query += `, is_active = ?`;
      params.push(is_active ? 1 : 0);
    }
    if (role !== undefined && (role === 'ADMIN' || role === 'EMPLOYEE')) {
      query += `, role = ?`;
      params.push(role);
    }
    if (can_backdate_repairs !== undefined) {
      query += `, can_backdate_repairs = ?`;
      params.push(can_backdate_repairs ? 1 : 0);
    }
    if (password && password.length >= 6) {
      query += `, password_hash = ?`;
      params.push(bcrypt.hashSync(password, 10));
    }

    query += ` WHERE id = ?`;
    params.push(id);

    await execute(query, params);
    await logAudit(req, 'UPDATE_USER', 'USER', id, `Updated user ${user.username}`);

    return res.json({ message: 'User updated successfully.' });
  } catch (err: any) {
    console.error('Update employee error:', err);
    return res.status(500).json({ error: 'Failed to update user.' });
  }
});

export default router;
