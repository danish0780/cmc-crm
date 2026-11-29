import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'cmc_jwt_secret_key_change_in_prod_ratlam_7000417142';

export interface TokenPayload {
  userId: number;
  username: string;
  name: string;
  role: 'ADMIN' | 'EMPLOYEE';
  canBackdateRepairs?: boolean;
  sessionId: string;
}

export function generateToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch (err) {
    return null;
  }
}
