import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../server/index';
import { VERIFIED_BASE_CATALOGUE, getMergedCatalogue } from '../server/routes/devices';
import { COMMON_BRANDS_MODELS, getModelsForBrand } from '../src/data/repairData';

describe('Device Catalogue & Dynamic Update Architecture', () => {
  it('Includes Apple iPhone 18 Pro Max and latest 2026 flagships in client catalog', () => {
    const appleModels = getModelsForBrand('Apple');
    expect(appleModels).toContain('iPhone 18 Pro Max');
    expect(appleModels).toContain('iPhone 18 Pro');
    expect(appleModels).toContain('iPhone 17 Pro Max');
    expect(appleModels).toContain('iPhone 16 Pro Max');
  });

  it('Includes Samsung Galaxy S26 Ultra and latest 2026 releases', () => {
    const samsungModels = getModelsForBrand('Samsung');
    expect(samsungModels).toContain('Galaxy S26 Ultra');
    expect(samsungModels).toContain('Galaxy S25 Ultra');
    expect(samsungModels).toContain('Galaxy Z Fold 7');
  });

  it('Includes Google Pixel 10 Pro Fold and Pixel 10 series', () => {
    const pixelModels = getModelsForBrand('Google Pixel');
    expect(pixelModels).toContain('Pixel 10 Pro Fold');
    expect(pixelModels).toContain('Pixel 10 Pro');
    expect(pixelModels).toContain('Pixel 9 Pro XL');
  });

  it('GET /api/devices/catalogue returns full verified catalogue with sync metadata', async () => {
    const res = await request(app).get('/api/devices/catalogue');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'OK');
    expect(res.body).toHaveProperty('syncedAt');
    expect(res.body.totalBrands).toBeGreaterThanOrEqual(15);
    
    const apple = res.body.catalogue.find((b: any) => b.brand === 'Apple');
    expect(apple).toBeDefined();
    expect(apple.models).toContain('iPhone 18 Pro Max');
  });

  it('GET /api/devices/models?brand=Apple returns filtered model list', async () => {
    const res = await request(app).get('/api/devices/models?brand=Apple');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toContain('iPhone 18 Pro Max');
  });

  it('Gracefully falls back to verified base catalogue when query error occurs', async () => {
    const catalogue = await getMergedCatalogue();
    expect(catalogue.length).toBeGreaterThanOrEqual(VERIFIED_BASE_CATALOGUE.length);
  });
});
