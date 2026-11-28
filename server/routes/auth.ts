import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import db from '../db';
import { generateToken } from '../utils/jwt';
import { authenticateUser, requireAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';

const router = Router();

// GET /api/auth/setup-status - Check if initial admin setup is required
router.get('/setup-status', (_req, res) => {
  const userCount = (db.prepare(`SELECT COUNT(*) as count FROM users`).get() as any).count;
  return res.json({ needsSetup: userCount === 0 });
});

// POST /api/auth/setup-admin - First-time secure administrator setup (Only when 0 users exist)
router.post('/setup-admin', (req, res) => {
  const userCount = (db.prepare(`SELECT COUNT(*) as count FROM users`).get() as any).count;
  if (userCount > 0) {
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
  const result = db.prepare(`
    INSERT INTO users (username, name, password_hash, role, is_active)
    VALUES (?, ?, ?, 'ADMIN', 1)
  `).run(username.trim(), name.trim(), passwordHash);

  return res.status(201).json({
    message: 'Primary Administrator account created successfully. You can now login.',
    userId: result.lastInsertRowid,
  });
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  // Forbid default credentials in production
  if (process.env.NODE_ENV === 'production') {
    if ((username === 'admin' && password === 'admin123') ||
        (username === 'employee' && password === 'emp123')) {
      return res.status(403).json({ error: 'Default credentials cannot be used for production operation. Please use your configured administrator account.' });
    }
  }

  const user = db.prepare(`SELECT * FROM users WHERE username = ?`).get(username.trim()) as any;

  if (!user || !user.is_active) {
    return res.status(401).json({ error: 'Invalid username or account is disabled.' });
  }

  const passwordValid = bcrypt.compareSync(password, user.password_hash);
  if (!passwordValid) {
    return res.status(401).json({ error: 'Invalid password.' });
  }

  // Session limit check (Max 3 concurrent active sessions)
  // Clean up expired sessions first
  db.prepare(`DELETE FROM sessions WHERE expires_at <= DATETIME('now')`).run();

  const maxSessionsSetting = db.prepare(`SELECT value FROM settings WHERE key = 'max_concurrent_sessions'`).get() as any;
  const maxSessions = parseInt(maxSessionsSetting?.value || '3', 10);

  const activeSessions = (db.prepare(`SELECT COUNT(*) as count FROM sessions WHERE expires_at > DATETIME('now')`).get() as any).count;

  if (activeSessions >= maxSessions) {
    // Evict oldest session if limit reached to allow active user
    const oldestSession = db.prepare(`SELECT id FROM sessions ORDER BY created_at ASC LIMIT 1`).get() as any;
    if (oldestSession) {
      db.prepare(`DELETE FROM sessions WHERE id = ?`).run(oldestSession.id);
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

  db.prepare(`
    INSERT INTO sessions (id, user_id, token, expires_at, ip_address, user_agent)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(sessionId, user.id, token, expiresAt, ipAddress, userAgent);

  const isDefaultPassword = (user.username === 'admin' && bcrypt.compareSync('admin123', user.password_hash)) ||
                          (user.username === 'employee' && bcrypt.compareSync('emp123', user.password_hash));

  logAudit({ user: { userId: user.id, name: user.name, role: user.role, username: user.username, sessionId } } as any, 'LOGIN', 'USER', String(user.id), `Logged in from ${ipAddress}`);

  return res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      requiresPasswordChange: isDefaultPassword,
    },
  });
});

// POST /api/auth/logout
router.post('/logout', authenticateUser, (req: AuthenticatedRequest, res: Response) => {
  if (req.user?.sessionId) {
    db.prepare(`DELETE FROM sessions WHERE id = ?`).run(req.user.sessionId);
    logAudit(req, 'LOGOUT', 'USER', String(req.user.userId));
  }
  return res.json({ message: 'Logged out successfully.' });
});

// GET /api/auth/me
router.get('/me', authenticateUser, (req: AuthenticatedRequest, res: Response) => {
  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.user?.userId) as any;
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
      requiresPasswordChange: isDefaultPassword,
    }
  });
});

// POST /api/auth/change-password
router.post('/change-password', authenticateUser, (req: AuthenticatedRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }

  const user = db.prepare(`SELECT password_hash FROM users WHERE id = ?`).get(req.user?.userId) as any;
  if (!user || !bcrypt.compareSync(currentPassword, user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }

  const newHash = bcrypt.hashSync(newPassword, 10);
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = DATETIME('now') WHERE id = ?`).run(newHash, req.user?.userId);

  logAudit(req, 'CHANGE_PASSWORD', 'USER', String(req.user?.userId));
  return res.json({ message: 'Password updated successfully.' });
});

// --- ADMIN USER MANAGEMENT ENDPOINTS ---

// GET /api/auth/employees (Admin only)
router.get('/employees', authenticateUser, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const employees = db.prepare(`
    SELECT id, username, name, role, is_active, created_at, updated_at
    FROM users
    ORDER BY role ASC, name ASC
  `).all();
  return res.json(employees);
});

// POST /api/auth/employees (Admin only)
router.post('/employees', authenticateUser, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { username, name, password, role } = req.body;

  if (!username || !name || !password || !role) {
    return res.status(400).json({ error: 'All fields (username, name, password, role) are required.' });
  }

  if (role !== 'ADMIN' && role !== 'EMPLOYEE') {
    return res.status(400).json({ error: 'Role must be either ADMIN or EMPLOYEE.' });
  }

  const existing = db.prepare(`SELECT id FROM users WHERE username = ?`).get(username.trim());
  if (existing) {
    return res.status(400).json({ error: 'Username already exists.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db.prepare(`
    INSERT INTO users (username, name, password_hash, role, is_active)
    VALUES (?, ?, ?, ?, 1)
  `).run(username.trim(), name.trim(), passwordHash, role);

  logAudit(req, 'CREATE_USER', 'USER', String(result.lastInsertRowid), `Created user ${username} (${role})`);

  return res.status(201).json({
    id: result.lastInsertRowid,
    username: username.trim(),
    name: name.trim(),
    role,
    is_active: 1,
  });
});

// PUT /api/auth/employees/:id (Admin only)
router.put('/employees/:id', authenticateUser, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  const { name, is_active, role, password } = req.body;

  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id) as any;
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
  if (password && password.length >= 6) {
    query += `, password_hash = ?`;
    params.push(bcrypt.hashSync(password, 10));
  }

  query += ` WHERE id = ?`;
  params.push(id);

  db.prepare(query).run(...params);

  logAudit(req, 'UPDATE_USER', 'USER', id, `Updated user ${user.username}`);

  return res.json({ message: 'User updated successfully.' });
});

export default router;
