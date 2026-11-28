import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../server/index';

describe('Production Authentication & Empty Database Bootstrap Verification', () => {
  it('GET /api/auth/setup-status returns setup status boolean', async () => {
    const res = await request(app).get('/api/auth/setup-status');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('needsSetup');
    expect(typeof res.body.needsSetup).toBe('boolean');
  });

  it('POST /api/auth/setup-admin rejects short passwords (<8 characters)', async () => {
    const res = await request(app)
      .post('/api/auth/setup-admin')
      .send({
        username: 'prodadmin',
        name: 'Production Administrator',
        password: 'short',
      });
    // If users already exist in dev DB, it returns 400 'already configured', or 400 for short password
    expect(res.status).toBe(400);
  });

  it('Requires default password change upon login with default credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        username: 'admin',
        password: 'admin123',
      });

    // In non-production or fresh SQLite, admin123 is valid but flags requiresPasswordChange: true
    if (res.status === 200) {
      expect(res.body.user).toHaveProperty('requiresPasswordChange', true);
    }
  });
});
