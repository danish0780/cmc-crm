import { Request, Response, NextFunction } from 'express';
import { verifyToken, TokenPayload } from '../utils/jwt';
import db from '../db';

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

export function authenticateUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. No token provided.' });
  }

  const token = authHeader.substring(7);
  const payload = verifyToken(token);

  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }

  // Check if session is active in database and not expired
  const session = db.prepare(`
    SELECT * FROM sessions WHERE id = ? AND expires_at > DATETIME('now')
  `).get(payload.sessionId);

  if (!session) {
    return res.status(401).json({ error: 'Session has expired or been revoked.' });
  }

  // Verify user exists and is active
  const user = db.prepare(`
    SELECT id, username, name, role, is_active FROM users WHERE id = ?
  `).get(payload.userId) as any;

  if (!user || !user.is_active) {
    return res.status(403).json({ error: 'User account is inactive or disabled.' });
  }

  req.user = {
    userId: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    sessionId: payload.sessionId,
  };

  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Access denied. Administrative privileges required.' });
  }

  next();
}

export function requireEmployeeOrAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  if (req.user.role !== 'ADMIN' && req.user.role !== 'EMPLOYEE') {
    return res.status(403).json({ error: 'Access denied. Invalid user role.' });
  }

  next();
}

export function logAudit(req: AuthenticatedRequest, action: string, entityType: string, entityId?: string, details?: string) {
  try {
    const userId = req.user?.userId || null;
    const userName = req.user?.name || 'System';
    const userRole = req.user?.role || 'SYSTEM';
    const ipAddress = (req.headers && req.headers['x-forwarded-for'] as string) || req.socket?.remoteAddress || '127.0.0.1';

    db.prepare(`
      INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(userId, userName, userRole, action, entityType, entityId || null, details || null, ipAddress);
  } catch (err) {
    console.error('Failed to record audit log:', err);
  }
}
