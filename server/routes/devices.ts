import { Router, Response } from 'express';
import { queryOne, queryAll, execute, isPostgres } from '../db';
import { authenticateUser, requireEmployeeOrAdmin, AuthenticatedRequest } from '../middleware/auth';
import fs from 'fs';
import path from 'path';

const router = Router();

export interface BrandModels {
  brand: string;
  models: string[];
}

/**
 * Verified base device catalogue updated through late 2026.
 * Contains latest released flagships and mid-range devices:
 * - Apple: iPhone 18 Pro Max, 18 Pro, 18 Plus, 18, iPhone 17 Pro Max, 17 Pro, 17 Air/Plus, 17, iPhone 16 series, etc.
 * - Samsung: Galaxy S26 Ultra, S26+, S26, Galaxy S25 Ultra, S25+, S25, Galaxy Z Fold 7/6, Z Flip 7/6, Galaxy A56/A55, etc.
 * - Google: Pixel 10 Pro Fold, Pixel 10 Pro XL, Pixel 10 Pro, Pixel 10, Pixel 9 series, etc.
 * - OnePlus: OnePlus 13, 13R, 12, 12R, Open 2/1, Nord 5/4 series.
 * - Xiaomi, Redmi, POCO, Vivo, OPPO, Realme, Motorola, etc.
 */
export const VERIFIED_BASE_CATALOGUE: BrandModels[] = [
  {
    brand: 'Apple',
    models: [
      'iPhone 18 Pro Max', 'iPhone 18 Pro', 'iPhone 18 Plus', 'iPhone 18',
      'iPhone 17 Pro Max', 'iPhone 17 Pro', 'iPhone 17 Air', 'iPhone 17',
      'iPhone 16 Pro Max', 'iPhone 16 Pro', 'iPhone 16 Plus', 'iPhone 16',
      'iPhone 15 Pro Max', 'iPhone 15 Pro', 'iPhone 15 Plus', 'iPhone 15',
      'iPhone 14 Pro Max', 'iPhone 14 Pro', 'iPhone 14 Plus', 'iPhone 14',
      'iPhone 13 Pro Max', 'iPhone 13 Pro', 'iPhone 13 Mini', 'iPhone 13',
      'iPhone 12 Pro Max', 'iPhone 12 Pro', 'iPhone 12', 'iPhone 12 Mini',
      'iPhone 11 Pro Max', 'iPhone 11 Pro', 'iPhone 11',
      'iPhone XR', 'iPhone XS Max', 'iPhone XS', 'iPhone X',
      'iPhone SE (3rd Gen)', 'iPhone SE (2nd Gen)', 'iPhone 8 Plus', 'iPhone 8', 'iPhone 7 Plus', 'iPhone 7'
    ]
  },
  {
    brand: 'Samsung',
    models: [
      'Galaxy S26 Ultra', 'Galaxy S26+', 'Galaxy S26',
      'Galaxy S25 Ultra', 'Galaxy S25+', 'Galaxy S25', 'Galaxy S25 Slim',
      'Galaxy S24 Ultra', 'Galaxy S24+', 'Galaxy S24', 'Galaxy S24 FE',
      'Galaxy S23 Ultra', 'Galaxy S23+', 'Galaxy S23', 'Galaxy S23 FE',
      'Galaxy S22 Ultra', 'Galaxy S22+', 'Galaxy S22',
      'Galaxy S21 FE 5G', 'Galaxy S21 Ultra', 'Galaxy S21',
      'Galaxy Z Fold 7', 'Galaxy Z Flip 7', 'Galaxy Z Fold 6', 'Galaxy Z Flip 6', 'Galaxy Z Fold 5', 'Galaxy Z Flip 5',
      'Galaxy A56 5G', 'Galaxy A55 5G', 'Galaxy A36 5G', 'Galaxy A35 5G', 'Galaxy A26 5G', 'Galaxy A25 5G', 'Galaxy A16 5G', 'Galaxy A15 5G', 'Galaxy A06', 'Galaxy A05s',
      'Galaxy M55 5G', 'Galaxy M35 5G', 'Galaxy M34 5G', 'Galaxy M15 5G', 'Galaxy F55 5G', 'Galaxy F54 5G', 'Galaxy F15 5G'
    ]
  },
  {
    brand: 'Google Pixel',
    models: [
      'Pixel 10 Pro Fold', 'Pixel 10 Pro XL', 'Pixel 10 Pro', 'Pixel 10',
      'Pixel 9a', 'Pixel 9 Pro Fold', 'Pixel 9 Pro XL', 'Pixel 9 Pro', 'Pixel 9',
      'Pixel 8 Pro', 'Pixel 8', 'Pixel 8a',
      'Pixel 7 Pro', 'Pixel 7', 'Pixel 7a',
      'Pixel 6 Pro', 'Pixel 6', 'Pixel 6a',
      'Pixel 5a', 'Pixel 4a'
    ]
  },
  {
    brand: 'OnePlus',
    models: [
      'OnePlus 13', 'OnePlus 13R', 'OnePlus Open 2', 'OnePlus 12', 'OnePlus 12R', 'OnePlus Open',
      'OnePlus 11 5G', 'OnePlus 11R 5G',
      'OnePlus 10 Pro 5G', 'OnePlus 10T 5G', 'OnePlus 10R 5G',
      'OnePlus 9 Pro', 'OnePlus 9RT', 'OnePlus 9R', 'OnePlus 9',
      'OnePlus 8T', 'OnePlus 8 Pro', 'OnePlus 8', 'OnePlus 7T Pro', 'OnePlus 7',
      'OnePlus Nord 5 5G', 'OnePlus Nord 4 5G', 'OnePlus Nord 3 5G', 'OnePlus Nord CE 4 5G', 'OnePlus Nord CE 4 Lite 5G', 'OnePlus Nord CE 3 5G'
    ]
  },
  {
    brand: 'Xiaomi',
    models: [
      'Xiaomi 15 Ultra', 'Xiaomi 15 Pro', 'Xiaomi 15',
      'Xiaomi 14 Ultra', 'Xiaomi 14 Pro', 'Xiaomi 14', 'Xiaomi 14 Civi',
      'Xiaomi 13 Pro', 'Xiaomi 13T Pro', 'Xiaomi 12 Pro', 'Xiaomi 11T Pro', 'Mi 11X Pro', 'Mi 11X', 'Mi 10T Pro', 'Mi 10T'
    ]
  },
  {
    brand: 'Redmi',
    models: [
      'Redmi Note 14 Pro+ 5G', 'Redmi Note 14 Pro 5G', 'Redmi Note 14 5G',
      'Redmi Note 13 Pro+ 5G', 'Redmi Note 13 Pro 5G', 'Redmi Note 13 5G',
      'Redmi Note 12 Pro+ 5G', 'Redmi Note 12 Pro 5G', 'Redmi Note 12 5G',
      'Redmi Note 11 Pro+', 'Redmi Note 11', 'Redmi Note 10 Pro Max', 'Redmi Note 10 Pro',
      'Redmi 14C 5G', 'Redmi 13 5G', 'Redmi 13C 5G', 'Redmi 12 5G', 'Redmi 12C', 'Redmi 11 Prime 5G', 'Redmi 10A', 'Redmi 9A'
    ]
  },
  {
    brand: 'POCO',
    models: [
      'POCO F7 Ultra', 'POCO F7 Pro', 'POCO F7',
      'POCO X7 Pro 5G', 'POCO X7 5G', 'POCO X6 Pro 5G', 'POCO X6 5G', 'POCO X5 Pro 5G', 'POCO X4 Pro 5G', 'POCO X3 Pro',
      'POCO F6 Pro 5G', 'POCO F6 5G', 'POCO F5 5G', 'POCO F4 5G', 'POCO F3 GT',
      'POCO M7 Pro 5G', 'POCO M6 Pro 5G', 'POCO M6 5G', 'POCO M5', 'POCO M4 Pro 5G', 'POCO C65', 'POCO C55', 'POCO C51'
    ]
  },
  {
    brand: 'Vivo',
    models: [
      'X200 Pro', 'X200', 'X100 Ultra', 'X100 Pro', 'X100', 'X90 Pro', 'X90', 'X80 Pro', 'X80',
      'V50 Pro', 'V50', 'V40 Pro', 'V40', 'V40e', 'V30 Pro', 'V30', 'V30e', 'V29 Pro', 'V29', 'V29e', 'V27 Pro', 'V27',
      'T4 Pro 5G', 'T3 Pro 5G', 'T3 Ultra', 'T3 5G', 'T3x 5G', 'T2 Pro 5G', 'T2 5G', 'T2x 5G',
      'Y300 5G', 'Y200 Pro 5G', 'Y200 5G', 'Y200e 5G', 'Y58 5G', 'Y28 5G', 'Y18', 'Y17s'
    ]
  },
  {
    brand: 'OPPO',
    models: [
      'Find X8 Pro', 'Find X8', 'Find N3', 'Find N3 Flip',
      'Reno 13 Pro 5G', 'Reno 13 5G', 'Reno 12 Pro 5G', 'Reno 12 5G', 'Reno 11 Pro 5G', 'Reno 11 5G',
      'Reno 10 Pro+ 5G', 'Reno 10 Pro 5G', 'Reno 10 5G', 'Reno 8 Pro 5G', 'Reno 8 5G',
      'F27 Pro+ 5G', 'F27 5G', 'F25 Pro 5G', 'F23 5G', 'F21s Pro 5G', 'F21 Pro 5G', 'F19 Pro+',
      'A79 5G', 'A78 5G', 'A59 5G', 'A38', 'A18'
    ]
  },
  {
    brand: 'Realme',
    models: [
      'Realme GT 7 Pro', 'Realme GT 6', 'Realme GT 6T', 'Realme GT 2 Pro', 'Realme GT Neo 3',
      'Realme 14 Pro+ 5G', 'Realme 14 Pro 5G', 'Realme 13 Pro+ 5G', 'Realme 13 Pro 5G', 'Realme 13+ 5G', 'Realme 12 Pro+ 5G', 'Realme 12 Pro 5G', 'Realme 12+ 5G', 'Realme 12 5G',
      'Realme 11 Pro+ 5G', 'Realme 11 Pro 5G', 'Realme 11 5G', 'Realme 10 Pro+ 5G', 'Realme 10 Pro 5G',
      'Realme P2 Pro 5G', 'Realme P1 Pro 5G', 'Realme P1 5G',
      'Realme Narzo 70 Pro 5G', 'Realme Narzo 70 Turbo 5G', 'Realme Narzo 70x 5G', 'Realme Narzo 60 Pro 5G',
      'Realme C67 5G', 'Realme C65 5G', 'Realme C63', 'Realme C53', 'Realme C55'
    ]
  },
  {
    brand: 'Motorola',
    models: [
      'Razr 50 Ultra', 'Razr 50', 'Razr 40 Ultra', 'Razr 40',
      'Edge 50 Ultra', 'Edge 50 Pro', 'Edge 50 Neo', 'Edge 50 Fusion', 'Edge 40 Neo', 'Edge 40', 'Edge 30 Pro', 'Edge 30',
      'Moto G85 5G', 'Moto G64 5G', 'Moto G54 5G', 'Moto G45 5G', 'Moto G34 5G', 'Moto G24 Power', 'Moto G14', 'Moto G82 5G'
    ]
  },
  {
    brand: 'iQOO',
    models: [
      'iQOO 13 5G', 'iQOO 12 5G', 'iQOO 11 5G', 'iQOO 9 Pro 5G',
      'iQOO Neo 10 Pro 5G', 'iQOO Neo 9 Pro 5G', 'iQOO Neo 7 Pro 5G', 'iQOO Neo 6 5G',
      'iQOO Z10 5G', 'iQOO Z9 Turbo', 'iQOO Z9 5G', 'iQOO Z9x 5G', 'iQOO Z9 Lite 5G', 'iQOO Z7 Pro 5G'
    ]
  },
  {
    brand: 'Nothing',
    models: [
      'Phone (3)', 'Phone (2a) Plus', 'Phone (2a)', 'Phone (2)', 'Phone (1)', 'CMF Phone 1', 'CMF Phone 2'
    ]
  },
  {
    brand: 'Infinix',
    models: [
      'Zero Flip 5G', 'GT 20 Pro 5G', 'GT 10 Pro 5G',
      'Note 40 Pro+ 5G', 'Note 40 Pro 5G', 'Note 40 5G', 'Note 30 5G',
      'Hot 50 5G', 'Hot 50 Pro+ 5G', 'Hot 40 Pro', 'Hot 30 5G', 'Smart 8 HD'
    ]
  },
  {
    brand: 'Tecno',
    models: [
      'Phantom V Fold 2', 'Phantom V Flip 2',
      'Camon 30 Premier 5G', 'Camon 30 Pro 5G', 'Camon 30 5G', 'Camon 20 Pro 5G',
      'Pova 6 Pro 5G', 'Pova 5 Pro 5G', 'Spark 30 Pro', 'Spark 20 Pro+', 'Spark 10 Pro'
    ]
  },
  {
    brand: 'Lava',
    models: [
      'Agni 3 5G', 'Agni 2 5G', 'Blaze Curve 5G', 'Blaze 3 5G', 'Blaze 5G', 'Blaze 2 5G',
      'Yuva 3 Pro', 'Yuva 2 Pro', 'Storm 5G', 'O2'
    ]
  },
  {
    brand: 'Nokia',
    models: [
      'G42 5G', 'C32', 'C22', 'C12 Pro', 'G21', 'G20', 'G10', '5.4', '6.1 Plus', '7.2'
    ]
  },
  {
    brand: 'ASUS',
    models: [
      'ROG Phone 9 Pro', 'ROG Phone 9', 'ROG Phone 8 Pro', 'ROG Phone 7 Ultimate', 'ROG Phone 6', 'Zenfone 11 Ultra', 'Zenfone 10'
    ]
  },
  {
    brand: 'Honor',
    models: [
      'Magic 7 Pro', 'Magic 6 Pro', 'Magic V3', 'Honor 200 Pro', 'Honor 200', 'Honor 90 5G', 'Honor X9b 5G'
    ]
  }
];

// Helper to normalize and deduplicate models
function normalizeModelList(models: string[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const m of models) {
    const trimmed = m.trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      normalized.push(trimmed);
    }
  }
  return normalized;
}

// Ensure database table for custom or dynamic models exists
export async function initCatalogueStorage() {
  try {
    if (isPostgres) {
      await execute(`
        CREATE TABLE IF NOT EXISTS device_catalogue (
          id SERIAL PRIMARY KEY,
          brand VARCHAR(100) NOT NULL,
          model VARCHAR(150) NOT NULL,
          is_verified INTEGER NOT NULL DEFAULT 1,
          source VARCHAR(100) NOT NULL DEFAULT 'SYSTEM',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT uq_brand_model UNIQUE(brand, model)
        );
      `);
    } else {
      await execute(`
        CREATE TABLE IF NOT EXISTS device_catalogue (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          brand TEXT NOT NULL,
          model TEXT NOT NULL,
          is_verified INTEGER NOT NULL DEFAULT 1,
          source TEXT NOT NULL DEFAULT 'SYSTEM',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(brand, model)
        );
      `);
    }
  } catch (err: any) {
    console.warn('[CATALOGUE] Table setup note:', err.message);
  }
}

// In-memory cached catalogue
let cachedCatalogue: BrandModels[] = [];
let lastSyncTimestamp = new Date().toISOString();

export async function getMergedCatalogue(): Promise<BrandModels[]> {
  if (cachedCatalogue.length > 0) {
    return cachedCatalogue;
  }

  // Start with verified base catalogue
  const brandMap = new Map<string, Set<string>>();
  for (const bm of VERIFIED_BASE_CATALOGUE) {
    if (!brandMap.has(bm.brand)) {
      brandMap.set(bm.brand, new Set());
    }
    const set = brandMap.get(bm.brand)!;
    bm.models.forEach(m => set.add(m));
  }

  // Fetch any dynamic or user-added models stored in DB
  try {
    const dbEntries = await queryAll<any>(`
      SELECT brand, model FROM device_catalogue WHERE is_verified = 1 ORDER BY brand, model
    `);
    for (const entry of dbEntries) {
      const b = entry.brand?.trim();
      const m = entry.model?.trim();
      if (b && m) {
        if (!brandMap.has(b)) {
          brandMap.set(b, new Set());
        }
        brandMap.get(b)!.add(m);
      }
    }
  } catch (e) {
    // If table not yet ready or empty, base catalogue continues
  }

  // Convert to sorted list
  const merged: BrandModels[] = [];
  for (const [brand, modelsSet] of brandMap.entries()) {
    merged.push({
      brand,
      models: normalizeModelList(Array.from(modelsSet))
    });
  }

  cachedCatalogue = merged;
  return cachedCatalogue;
}

// Refresh cache trigger
export function invalidateCatalogueCache() {
  cachedCatalogue = [];
  lastSyncTimestamp = new Date().toISOString();
}

// GET /api/devices/catalogue - Fetch full brand and model catalogue
router.get('/catalogue', async (_req, res: Response) => {
  try {
    const catalogue = await getMergedCatalogue();
    return res.json({
      status: 'OK',
      syncedAt: lastSyncTimestamp,
      totalBrands: catalogue.length,
      catalogue,
    });
  } catch (err: any) {
    console.error('Failed to get device catalogue:', err);
    return res.status(500).json({
      status: 'FALLBACK',
      syncedAt: lastSyncTimestamp,
      totalBrands: VERIFIED_BASE_CATALOGUE.length,
      catalogue: VERIFIED_BASE_CATALOGUE,
    });
  }
});

// GET /api/devices/brands - Fetch brand list only
router.get('/brands', async (_req, res: Response) => {
  try {
    const catalogue = await getMergedCatalogue();
    return res.json(catalogue.map(c => c.brand));
  } catch (err: any) {
    return res.json(VERIFIED_BASE_CATALOGUE.map(c => c.brand));
  }
});

// GET /api/devices/models?brand=Apple - Fetch models for specific brand
router.get('/models', async (req, res: Response) => {
  const brandQuery = (req.query.brand as string || '').trim().toLowerCase();
  try {
    const catalogue = await getMergedCatalogue();
    const match = catalogue.find(c => c.brand.toLowerCase() === brandQuery);
    return res.json(match ? match.models : []);
  } catch (err: any) {
    const match = VERIFIED_BASE_CATALOGUE.find(c => c.brand.toLowerCase() === brandQuery);
    return res.json(match ? match.models : []);
  }
});

// POST /api/devices/sync - Force catalogue refresh / seed
router.post('/sync', authenticateUser, requireEmployeeOrAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    invalidateCatalogueCache();
    const catalogue = await getMergedCatalogue();
    return res.json({
      message: 'Catalogue refreshed successfully.',
      syncedAt: lastSyncTimestamp,
      totalBrands: catalogue.length,
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to refresh catalogue.' });
  }
});

export default router;
