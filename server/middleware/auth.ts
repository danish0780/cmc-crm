import { Request, Response, NextFunction } from 'express';
import { ParamsDictionary, Query } from 'express-serve-static-core';
import { verifyToken, TokenPayload } from '../utils/jwt';
import { queryOne, execute } from '../db';

export interface AuthenticatedRequest<
  P = ParamsDictionary,
  ResBody = any,
  ReqBody = any,
  ReqQuery = Query
> extends Request<P, ResBody, ReqBody, ReqQuery> {
  user?: TokenPayload;
}

export async function authenticateUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. No token provided.' });
  }

  const token = authHeader.substring(7);
  const payload = verifyToken(token);

  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }

  try {
    // Check if session is active in database and not expired
    const session = await queryOne(`
      SELECT * FROM sessions WHERE id = ? AND expires_at > DATETIME('now')
    `, [payload.sessionId]);

    if (!session) {
      return res.status(401).json({ error: 'Session has expired or been revoked.' });
    }

    // Verify user exists and is active
    let user: any = null;
    try {
      user = await queryOne<any>(`
        SELECT id, username, name, role, is_active, can_backdate_repairs FROM users WHERE id = ?
      `, [payload.userId]);
    } catch (colErr: any) {
      // Graceful fallback if can_backdate_repairs does not exist in schema yet
      user = await queryOne<any>(`
        SELECT id, username, name, role, is_active FROM users WHERE id = ?
      `, [payload.userId]);
    }

    if (!user || !user.is_active) {
      return res.status(403).json({ error: 'User account is inactive or disabled.' });
    }

    req.user = {
      userId: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      canBackdateRepairs: user.role === 'ADMIN' || Boolean(user.can_backdate_repairs),
      sessionId: payload.sessionId,
    };

    next();
  } catch (err: any) {
    console.error('Authentication check failed:', err);
    return res.status(500).json({ error: 'Authentication verification error.' });
  }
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

export async function logAudit(req: AuthenticatedRequest, action: string, entityType: string, entityId?: string, details?: string) {
  try {
    const userId = req.user?.userId || null;
    const userName = req.user?.name || 'System';
    const userRole = req.user?.role || 'SYSTEM';
    const ipAddress = (req.headers && (req.headers['x-forwarded-for'] as string)) || req.socket?.remoteAddress || '127.0.0.1';

    await execute(`
      INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [userId, userName, userRole, action, entityType, entityId || null, details || null, ipAddress]);
  } catch (err) {
    console.error('Failed to record audit log:', err);
  }
}
