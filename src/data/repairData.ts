// Centralized Smart Suggestion Catalog for Repair Job Form

export interface BrandModels {
  brand: string;
  models: string[];
}

export const COMMON_BRANDS_MODELS: BrandModels[] = [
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
      'iPhone SE (3rd Gen)', 'iPhone SE (2nd Gen)', 'iPhone 8 Plus', 'iPhone 8', 'iPhone 7 Plus', 'iPhone 7',
    ],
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
      'Galaxy M55 5G', 'Galaxy M35 5G', 'Galaxy M34 5G', 'Galaxy M15 5G', 'Galaxy F55 5G', 'Galaxy F54 5G', 'Galaxy F15 5G',
    ],
  },
  {
    brand: 'Google Pixel',
    models: [
      'Pixel 10 Pro Fold', 'Pixel 10 Pro XL', 'Pixel 10 Pro', 'Pixel 10',
      'Pixel 9a', 'Pixel 9 Pro Fold', 'Pixel 9 Pro XL', 'Pixel 9 Pro', 'Pixel 9',
      'Pixel 8 Pro', 'Pixel 8', 'Pixel 8a',
      'Pixel 7 Pro', 'Pixel 7', 'Pixel 7a',
      'Pixel 6 Pro', 'Pixel 6', 'Pixel 6a',
      'Pixel 5a', 'Pixel 4a',
    ],
  },
  {
    brand: 'OnePlus',
    models: [
      'OnePlus 13', 'OnePlus 13R', 'OnePlus Open 2', 'OnePlus 12', 'OnePlus 12R', 'OnePlus Open',
      'OnePlus 11 5G', 'OnePlus 11R 5G',
      'OnePlus 10 Pro 5G', 'OnePlus 10T 5G', 'OnePlus 10R 5G',
      'OnePlus 9 Pro', 'OnePlus 9RT', 'OnePlus 9R', 'OnePlus 9',
      'OnePlus 8T', 'OnePlus 8 Pro', 'OnePlus 8', 'OnePlus 7T Pro', 'OnePlus 7',
      'OnePlus Nord 5 5G', 'OnePlus Nord 4 5G', 'OnePlus Nord 3 5G', 'OnePlus Nord CE 4 5G', 'OnePlus Nord CE 4 Lite 5G', 'OnePlus Nord CE 3 5G',
    ],
  },
  {
    brand: 'Xiaomi',
    models: [
      'Xiaomi 15 Ultra', 'Xiaomi 15 Pro', 'Xiaomi 15',
      'Xiaomi 14 Ultra', 'Xiaomi 14 Pro', 'Xiaomi 14', 'Xiaomi 14 Civi',
      'Xiaomi 13 Pro', 'Xiaomi 13T Pro', 'Xiaomi 12 Pro', 'Xiaomi 11T Pro', 'Mi 11X Pro', 'Mi 11X', 'Mi 10T Pro', 'Mi 10T',
    ],
  },
  {
    brand: 'Redmi',
    models: [
      'Redmi Note 14 Pro+ 5G', 'Redmi Note 14 Pro 5G', 'Redmi Note 14 5G',
      'Redmi Note 13 Pro+ 5G', 'Redmi Note 13 Pro 5G', 'Redmi Note 13 5G',
      'Redmi Note 12 Pro+ 5G', 'Redmi Note 12 Pro 5G', 'Redmi Note 12 5G',
      'Redmi Note 11 Pro+', 'Redmi Note 11', 'Redmi Note 10 Pro Max', 'Redmi Note 10 Pro',
      'Redmi 14C 5G', 'Redmi 13 5G', 'Redmi 13C 5G', 'Redmi 12 5G', 'Redmi 12C', 'Redmi 11 Prime 5G', 'Redmi 10A', 'Redmi 9A',
    ],
  },
  {
    brand: 'POCO',
    models: [
      'POCO F7 Ultra', 'POCO F7 Pro', 'POCO F7',
      'POCO X7 Pro 5G', 'POCO X7 5G', 'POCO X6 Pro 5G', 'POCO X6 5G', 'POCO X5 Pro 5G', 'POCO X4 Pro 5G', 'POCO X3 Pro',
      'POCO F6 Pro 5G', 'POCO F6 5G', 'POCO F5 5G', 'POCO F4 5G', 'POCO F3 GT',
      'POCO M7 Pro 5G', 'POCO M6 Pro 5G', 'POCO M6 5G', 'POCO M5', 'POCO M4 Pro 5G', 'POCO C65', 'POCO C55', 'POCO C51',
    ],
  },
  {
    brand: 'OnePlus',
    models: [
      'OnePlus 13', 'OnePlus 13R', 'OnePlus Open 2', 'OnePlus 12', 'OnePlus 12R', 'OnePlus Open',
      'OnePlus 11 5G', 'OnePlus 11R 5G',
      'OnePlus 10 Pro 5G', 'OnePlus 10T 5G', 'OnePlus 10R 5G',
      'OnePlus 9 Pro', 'OnePlus 9RT', 'OnePlus 9R', 'OnePlus 9',
      'OnePlus 8T', 'OnePlus 8 Pro', 'OnePlus 8', 'OnePlus 7T Pro', 'OnePlus 7T', 'OnePlus 7 Pro', 'OnePlus 7',
      'OnePlus Nord 5 5G', 'OnePlus Nord 4 5G', 'OnePlus Nord 3 5G', 'OnePlus Nord CE 4 5G', 'OnePlus Nord CE 4 Lite 5G', 'OnePlus Nord CE 3 5G', 'OnePlus Nord 2T 5G',
    ],
  },
  {
    brand: 'OPPO',
    models: [
      'Find X8 Pro', 'Find X8', 'Find N3', 'Find N3 Flip',
      'Reno 13 Pro 5G', 'Reno 13 5G', 'Reno 12 Pro 5G', 'Reno 12 5G', 'Reno 11 Pro 5G', 'Reno 11 5G',
      'Reno 10 Pro+ 5G', 'Reno 10 Pro 5G', 'Reno 10 5G', 'Reno 8 Pro 5G', 'Reno 8 5G',
      'F27 Pro+ 5G', 'F27 5G', 'F25 Pro 5G', 'F23 5G', 'F21s Pro 5G', 'F21 Pro 5G', 'F19 Pro+',
      'A79 5G', 'A78 5G', 'A59 5G', 'A38', 'A18',
    ],
  },
  {
    brand: 'Vivo',
    models: [
      'X200 Pro', 'X200', 'X100 Ultra', 'X100 Pro', 'X100', 'X90 Pro', 'X90', 'X80 Pro', 'X80',
      'V50 Pro', 'V50', 'V40 Pro', 'V40', 'V40e', 'V30 Pro', 'V30', 'V30e', 'V29 Pro', 'V29', 'V29e', 'V27 Pro', 'V27',
      'T4 Pro 5G', 'T3 Pro 5G', 'T3 Ultra', 'T3 5G', 'T3x 5G', 'T2 Pro 5G', 'T2 5G', 'T2x 5G',
      'Y300 5G', 'Y200 Pro 5G', 'Y200 5G', 'Y200e 5G', 'Y58 5G', 'Y28 5G', 'Y18', 'Y17s',
    ],
  },
  {
    brand: 'Realme',
    models: [
      'Realme GT 7 Pro', 'Realme GT 6', 'Realme GT 6T', 'Realme GT 2 Pro', 'Realme GT Neo 3',
      'Realme 14 Pro+ 5G', 'Realme 14 Pro 5G', 'Realme 13 Pro+ 5G', 'Realme 13 Pro 5G', 'Realme 13+ 5G', 'Realme 12 Pro+ 5G', 'Realme 12 Pro 5G', 'Realme 12+ 5G', 'Realme 12 5G',
      'Realme 11 Pro+ 5G', 'Realme 11 Pro 5G', 'Realme 11 5G', 'Realme 10 Pro+ 5G', 'Realme 10 Pro 5G',
      'Realme P2 Pro 5G', 'Realme P1 Pro 5G', 'Realme P1 5G',
      'Realme Narzo 70 Pro 5G', 'Realme Narzo 70 Turbo 5G', 'Realme Narzo 70x 5G', 'Realme Narzo 60 Pro 5G',
      'Realme C67 5G', 'Realme C65 5G', 'Realme C63', 'Realme C53', 'Realme C55',
    ],
  },
  {
    brand: 'Motorola',
    models: [
      'Razr 50 Ultra', 'Razr 50', 'Razr 40 Ultra', 'Razr 40',
      'Edge 50 Ultra', 'Edge 50 Pro', 'Edge 50 Neo', 'Edge 50 Fusion', 'Edge 40 Neo', 'Edge 40', 'Edge 30 Pro', 'Edge 30',
      'Moto G85 5G', 'Moto G64 5G', 'Moto G54 5G', 'Moto G45 5G', 'Moto G34 5G', 'Moto G24 Power', 'Moto G14', 'Moto G82 5G',
    ],
  },
  {
    brand: 'Nothing',
    models: [
      'Phone (3)', 'Phone (2a) Plus', 'Phone (2a)', 'Phone (2)', 'Phone (1)', 'CMF Phone 1', 'CMF Phone 2',
    ],
  },
  {
    brand: 'iQOO',
    models: [
      'iQOO 13 5G', 'iQOO 12 5G', 'iQOO 11 5G', 'iQOO 9 Pro 5G', 'iQOO 9T 5G',
      'iQOO Neo 10 Pro 5G', 'iQOO Neo 9 Pro 5G', 'iQOO Neo 7 Pro 5G', 'iQOO Neo 6 5G',
      'iQOO Z10 5G', 'iQOO Z9 Turbo', 'iQOO Z9 5G', 'iQOO Z9x 5G', 'iQOO Z9 Lite 5G', 'iQOO Z7 Pro 5G', 'iQOO Z7 5G',
    ],
  },
  {
    brand: 'Infinix',
    models: [
      'Zero Flip 5G', 'GT 20 Pro 5G', 'GT 10 Pro 5G',
      'Note 40 Pro+ 5G', 'Note 40 Pro 5G', 'Note 40 5G', 'Note 30 5G',
      'Hot 50 5G', 'Hot 50 Pro+ 5G', 'Hot 40 Pro', 'Hot 30 5G', 'Smart 8 HD',
    ],
  },
  {
    brand: 'Tecno',
    models: [
      'Phantom V Fold 2', 'Phantom V Flip 2',
      'Camon 30 Premier 5G', 'Camon 30 Pro 5G', 'Camon 30 5G', 'Camon 20 Pro 5G',
      'Pova 6 Pro 5G', 'Pova 5 Pro 5G', 'Spark 30 Pro', 'Spark 20 Pro+', 'Spark 10 Pro',
    ],
  },
  {
    brand: 'Lava',
    models: [
      'Agni 3 5G', 'Agni 2 5G', 'Blaze Curve 5G', 'Blaze 3 5G', 'Blaze 5G', 'Blaze 2 5G',
      'Yuva 3 Pro', 'Yuva 2 Pro', 'Storm 5G', 'O2',
    ],
  },
  {
    brand: 'ASUS',
    models: [
      'ROG Phone 9 Pro', 'ROG Phone 9', 'ROG Phone 8 Pro', 'ROG Phone 7 Ultimate', 'ROG Phone 6', 'Zenfone 11 Ultra', 'Zenfone 10', 'Zenfone 9',
    ],
  },
  {
    brand: 'Sony',
    models: [
      'Xperia 1 VI', 'Xperia 1 V', 'Xperia 5 V', 'Xperia 10 VI', 'Xperia 1 IV',
    ],
  },
  {
    brand: 'Huawei',
    models: [
      'Pura 70 Ultra', 'Mate 60 Pro', 'P60 Pro', 'Mate 50 Pro', 'P40 Pro', 'Nova 11',
    ],
  },
  {
    brand: 'Honor',
    models: [
      'Honor 200 Pro', 'Honor 200', 'Honor Magic 6 Pro', 'Honor 90 5G', 'Honor X9b 5G',
    ],
  },
  {
    brand: 'Other',
    models: [],
  },
];

export const COMMON_BRANDS = COMMON_BRANDS_MODELS.map(b => b.brand);

export function getModelsForBrand(brandName: string): string[] {
  if (!brandName) return [];
  const entry = COMMON_BRANDS_MODELS.find(
    b => b.brand.toLowerCase() === brandName.trim().toLowerCase()
  );
  return entry ? entry.models : [];
}

/**
 * Optional async sync function to fetch dynamically updated models from the server
 */
export async function syncDeviceCatalogue(): Promise<BrandModels[]> {
  try {
    const res = await fetch('/api/devices/catalogue');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.catalogue)) {
        return data.catalogue;
      }
    }
  } catch (e) {
    // Graceful fallback to client catalog
  }
  return COMMON_BRANDS_MODELS;
}

export const COMMON_COLORS = [
  'Black',
  'White',
  'Silver',
  'Gold',
  'Blue',
  'Red',
  'Green',
  'Purple',
  'Pink',
  'Grey',
  'Graphite',
  'Titanium',
  'Natural Titanium',
  'Deep Purple',
  'Midnight Green',
  'Sierra Blue',
  'Space Black',
  'Rose Gold',
  'Emerald Green',
  'Sunset Orange',
  'Other',
];

export interface ProblemCategory {
  category: string;
  problems: string[];
}

export const CATEGORIZED_PROBLEMS: ProblemCategory[] = [
  {
    category: 'Display and Touch',
    problems: [
      'Display Broken',
      'Display Cracked',
      'Touch Not Working',
      'Display Flickering',
      'Black Screen',
      'White Screen',
      'Display Lines',
      'Dead Pixels',
    ],
  },
  {
    category: 'Battery and Power',
    problems: [
      'Battery Draining Fast',
      'Battery Not Charging',
      'Battery Swollen',
      'Phone Not Turning On',
      'Random Restart',
      'Power Button Not Working',
    ],
  },
  {
    category: 'Charging',
    problems: [
      'Charging Port Damaged',
      'Loose Charging Connection',
      'Slow Charging',
      'Not Detecting Charger',
    ],
  },
  {
    category: 'Audio',
    problems: [
      'Speaker Not Working',
      'Earpiece Not Working',
      'Microphone Not Working',
      'Low Sound',
      'No Sound',
    ],
  },
  {
    category: 'Camera',
    problems: [
      'Front Camera Not Working',
      'Rear Camera Not Working',
      'Camera Glass Broken',
      'Camera Focus Issue',
    ],
  },
  {
    category: 'Network and Connectivity',
    problems: [
      'No Network',
      'SIM Not Detecting',
      'Wi-Fi Not Working',
      'Bluetooth Not Working',
      'Mobile Data Not Working',
    ],
  },
  {
    category: 'Physical Damage',
    problems: [
      'Water Damage',
      'Body Damage',
      'Back Glass Broken',
      'Frame Bent',
      'Buttons Damaged',
    ],
  },
  {
    category: 'Software',
    problems: [
      'Software Issue',
      'Hanging / Lagging',
      'Boot Loop',
      'Operating System Error',
      'App Crashing',
    ],
  },
  {
    category: 'Other',
    problems: ['Other / Custom Problem'],
  },
];

export const ALL_FLAT_PROBLEMS = CATEGORIZED_PROBLEMS.flatMap(c => c.problems);

export const PROBLEM_OPTIONS = CATEGORIZED_PROBLEMS.flatMap(cat => 
  cat.problems.map(p => ({
    label: p,
    value: p,
    category: cat.category,
  }))
);

export const COMMON_CONDITIONS = [
  'Excellent',
  'Good',
  'Minor Scratches',
  'Heavy Scratches',
  'Display Damaged',
  'Body Damaged',
  'Water Damaged',
  'Not Turning On',
  'Physically Damaged',
  'Dents on Frame',
  'Back Panel Broken',
  'Other',
];

export const COMMON_ACCESSORIES = [
  'Charger',
  'Charging Cable',
  'SIM Tray',
  'SIM Card',
  'Back Cover',
  'Phone Case',
  'Screen Protector',
  'Earphones',
  'Memory Card',
  'Battery',
  'Box',
  'No Accessories',
  'Other',
];
