import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { generateToken } from '../server/utils/jwt';

// Mock DB queryOne for auth middleware
vi.mock('../server/db', () => ({
  queryOne: vi.fn(async (sql: string, params: any[]) => {
    // Session check
    if (sql.includes('FROM sessions')) {
      return { id: params[0], expires_at: new Date(Date.now() + 86400000).toISOString() };
    }
    // User check
    if (sql.includes('FROM users')) {
      const userId = params[0];
      if (userId === 1) {
        return { id: 1, username: 'admin', name: 'Admin User', role: 'ADMIN', is_active: 1 };
      }
      if (userId === 2) {
        return { id: 2, username: 'employee', name: 'Employee User', role: 'EMPLOYEE', is_active: 1 };
      }
    }
    return null;
  }),
  execute: vi.fn(),
  queryAll: vi.fn()
}));

// Import releases router AFTER db mock
import releasesRouter from '../server/routes/releases';

// Setup express test app with releases route
const app = express();
app.use(express.json());
app.use('/api/releases', releasesRouter);

describe('Release Distribution & In-App Download API', () => {
  const adminToken = generateToken({
    userId: 1,
    username: 'admin',
    name: 'Admin User',
    role: 'ADMIN',
    sessionId: 'session-admin-123'
  });

  const employeeToken = generateToken({
    userId: 2,
    username: 'employee',
    name: 'Employee User',
    role: 'EMPLOYEE',
    sessionId: 'session-employee-456'
  });

  it('rejects unauthenticated requests with 401 Unauthorized', async () => {
    const res = await request(app).get('/api/releases/latest');
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('error');
  });

  it('allows ADMIN role to access latest releases metadata', async () => {
    const res = await request(app)
      .get('/api/releases/latest')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('version');
    expect(res.body).toHaveProperty('releaseDate');
    expect(res.body).toHaveProperty('assets');
    expect(res.body.assets).toHaveProperty('android');
    expect(res.body.assets).toHaveProperty('windows');
    expect(res.body.assets).toHaveProperty('web');
  });

  it('allows EMPLOYEE role to access latest releases metadata', async () => {
    const res = await request(app)
      .get('/api/releases/latest')
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('version');
    expect(res.body.assets.android).toHaveProperty('downloadUrl');
    expect(res.body.assets.windows).toHaveProperty('downloadUrl');
    expect(res.body.assets.web).toHaveProperty('url');
  });

  it('provides persistent, permanent download URLs without temporary expiration tokens', async () => {
    const res = await request(app)
      .get('/api/releases/latest')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const { android, windows, web } = res.body.assets;

    // Must point to permanent GitHub releases or production domain
    expect(android.downloadUrl).toMatch(/https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/download\//);
    expect(android.downloadUrl).toMatch(/\.apk$/);

    expect(windows.downloadUrl).toMatch(/https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/download\//);
    expect(windows.downloadUrl).toMatch(/\.exe$/);

    expect(web.url).toMatch(/https:\/\//);
    expect(android.downloadUrl).not.toContain('actions/artifacts');
    expect(windows.downloadUrl).not.toContain('actions/artifacts');
  });
});
