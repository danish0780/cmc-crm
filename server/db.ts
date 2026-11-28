import Database from 'better-sqlite3';
import path from 'path';
import bcrypt from 'bcryptjs';
import fs from 'fs';

let defaultDbPath = 'cmc.sqlite';
if (process.env.ELECTRON_USER_DATA) {
  const electronDataDir = process.env.ELECTRON_USER_DATA;
  if (!fs.existsSync(electronDataDir)) {
    fs.mkdirSync(electronDataDir, { recursive: true });
  }
  defaultDbPath = path.join(electronDataDir, 'cmc.sqlite');
}

const dbPath = process.env.DATABASE_PATH || defaultDbPath;
const absoluteDbPath = path.isAbsolute(dbPath) ? dbPath : path.join(process.cwd(), dbPath);

const db = new Database(absoluteDbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDb() {
  console.log('Initializing SQLite database at:', absoluteDbPath);

  // 1. Users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMIN', 'EMPLOYEE')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 2. Active Sessions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      token TEXT NOT NULL,
      expires_at DATETIME NOT NULL,
      ip_address TEXT,
      user_agent TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // 3. Customers table
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      alt_phone TEXT,
      address TEXT,
      email TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
    CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);
  `);

  // 4. Repair Jobs table (NO IMEI FIELD!)
  db.exec(`
    CREATE TABLE IF NOT EXISTS repair_jobs (
      id TEXT PRIMARY KEY, -- e.g. CMC-2026-000001
      customer_id INTEGER NOT NULL,
      received_at DATETIME NOT NULL,
      brand TEXT NOT NULL,
      model TEXT NOT NULL,
      color TEXT,
      reported_problem TEXT NOT NULL,
      device_condition TEXT NOT NULL,
      accessories_received TEXT,
      repair_notes TEXT,
      estimated_cost REAL NOT NULL DEFAULT 0.0,
      advance_payment REAL NOT NULL DEFAULT 0.0,
      expected_delivery_date TEXT,
      actual_completion_date DATETIME,
      actual_delivery_date DATETIME,
      status TEXT NOT NULL CHECK(status IN ('NOT_STARTED', 'IN_PROGRESS', 'DONE')) DEFAULT 'NOT_STARTED',
      created_by INTEGER NOT NULL,
      updated_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
      FOREIGN KEY (created_by) REFERENCES users(id),
      FOREIGN KEY (updated_by) REFERENCES users(id)
    );
    CREATE INDEX IF NOT EXISTS idx_repairs_customer ON repair_jobs(customer_id);
    CREATE INDEX IF NOT EXISTS idx_repairs_status ON repair_jobs(status);
    CREATE INDEX IF NOT EXISTS idx_repairs_received ON repair_jobs(received_at);
  `);

  // 5. Repair Status History table
  db.exec(`
    CREATE TABLE IF NOT EXISTS repair_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      repair_job_id TEXT NOT NULL,
      previous_status TEXT,
      new_status TEXT NOT NULL,
      changed_by INTEGER NOT NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (repair_job_id) REFERENCES repair_jobs(id) ON DELETE CASCADE,
      FOREIGN KEY (changed_by) REFERENCES users(id)
    );
  `);

  // 6. Parts Inventory table
  db.exec(`
    CREATE TABLE IF NOT EXISTS parts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      compatible_models TEXT,
      quantity INTEGER NOT NULL DEFAULT 0,
      min_threshold INTEGER NOT NULL DEFAULT 2,
      purchase_price REAL NOT NULL DEFAULT 0.0,
      selling_price REAL NOT NULL DEFAULT 0.0,
      supplier_name TEXT,
      supplier_phone TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 7. Stock Movements table
  db.exec(`
    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      part_id INTEGER NOT NULL,
      repair_job_id TEXT,
      movement_type TEXT NOT NULL CHECK(movement_type IN ('PURCHASE', 'REPAIR_CONSUMPTION', 'ADJUSTMENT', 'RETURN')),
      quantity INTEGER NOT NULL, -- positive for addition, negative for reduction
      reason TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (part_id) REFERENCES parts(id) ON DELETE RESTRICT,
      FOREIGN KEY (repair_job_id) REFERENCES repair_jobs(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by) REFERENCES users(id)
    );
  `);

  // 8. Invoices table
  db.exec(`
    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY, -- e.g. INV-2026-000001
      repair_job_id TEXT NOT NULL,
      customer_id INTEGER NOT NULL,
      invoice_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      labor_charges REAL NOT NULL DEFAULT 0.0,
      discount REAL NOT NULL DEFAULT 0.0,
      tax_amount REAL NOT NULL DEFAULT 0.0,
      total_amount REAL NOT NULL DEFAULT 0.0,
      advance_paid REAL NOT NULL DEFAULT 0.0,
      balance_due REAL NOT NULL DEFAULT 0.0,
      payment_status TEXT NOT NULL CHECK(payment_status IN ('UNPAID', 'PARTIAL', 'PAID')) DEFAULT 'UNPAID',
      notes TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (repair_job_id) REFERENCES repair_jobs(id),
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    );
  `);

  // 9. Invoice Line Items table
  db.exec(`
    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id TEXT NOT NULL,
      item_type TEXT NOT NULL CHECK(item_type IN ('LABOR', 'PART')),
      part_id INTEGER,
      description TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price REAL NOT NULL DEFAULT 0.0,
      total_price REAL NOT NULL DEFAULT 0.0,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
      FOREIGN KEY (part_id) REFERENCES parts(id)
    );
  `);

  // 10. Payments table
  db.exec(`
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id TEXT NOT NULL,
      customer_id INTEGER NOT NULL,
      repair_job_id TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('CASH', 'UPI', 'CARD', 'OTHER')) DEFAULT 'CASH',
      reference_no TEXT,
      payment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      notes TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id),
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (repair_job_id) REFERENCES repair_jobs(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    );
  `);

  // 11. Expenses table (Admin only)
  db.exec(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      expense_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      description TEXT NOT NULL,
      supplier_reference TEXT,
      receipt_file TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id)
    );
  `);

  // 12. WhatsApp Notifications table
  db.exec(`
    CREATE TABLE IF NOT EXISTS whatsapp_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      repair_job_id TEXT NOT NULL,
      customer_id INTEGER NOT NULL,
      event_type TEXT NOT NULL CHECK(event_type IN ('NEW_JOB', 'REPAIR_DONE')),
      phone_number TEXT NOT NULL,
      message_text TEXT NOT NULL,
      pdf_path TEXT,
      status TEXT NOT NULL CHECK(status IN ('PENDING', 'SENDING', 'SENT', 'DELIVERED', 'FAILED', 'MANUAL_REQUIRED')) DEFAULT 'PENDING',
      provider_response TEXT,
      error_message TEXT,
      retry_count INTEGER NOT NULL DEFAULT 0,
      next_retry_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (repair_job_id) REFERENCES repair_jobs(id) ON DELETE CASCADE,
      FOREIGN KEY (customer_id) REFERENCES customers(id)
    );
  `);

  // 13. Audit Logs table
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      user_name TEXT,
      user_role TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT,
      ip_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 14. Application Settings table
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Prepopulate default shop settings
  const defaultSettings = [
    ['shop_name', 'CMC — Complete Mobile Care'],
    ['shop_address', 'Wafi Plaza, Near Shaheed Chowk, Ratlam, Madhya Pradesh'],
    ['shop_phone', '70004 17142'],
    ['business_hours', '11:00 AM–9:00 PM'],
    ['currency', 'INR'],
    ['timezone', 'Asia/Kolkata'],
    ['job_id_prefix', 'CMC-2026-'],
    ['invoice_prefix', 'INV-2026-'],
    ['gst_required', 'false'],
    ['repair_terms', '1. Accessories left with device are acknowledged above.\n2. CMC is not responsible for data loss during repair. Backup data before handing over.\n3. Uncollected devices after 30 days may incur storage fees.\n4. No repair warranty provided.'],
    ['max_concurrent_sessions', '3'],
  ];

  const insertSetting = db.prepare(`INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`);
  for (const [key, val] of defaultSettings) {
    insertSetting.run(key, val);
  }

  // Seed initial Admin user safely (Strictly NO default credentials in production!)
  const userCount = (db.prepare(`SELECT COUNT(*) as count FROM users`).get() as any).count;
  if (userCount === 0) {
    if (process.env.NODE_ENV === 'production') {
      const initialUser = process.env.INITIAL_ADMIN_USERNAME;
      const initialPass = process.env.INITIAL_ADMIN_PASSWORD;
      if (initialUser && initialPass && initialPass.length >= 8 && initialPass !== 'admin123' && initialPass !== 'emp123') {
        const passwordHash = bcrypt.hashSync(initialPass, 10);
        db.prepare(`
          INSERT INTO users (username, name, password_hash, role, is_active)
          VALUES (?, ?, ?, 'ADMIN', 1)
        `).run(initialUser.trim(), 'CMC Administrator', passwordHash);
        console.log(`[BOOTSTRAP] Secure initial Admin account initialized for username: ${initialUser}`);
      } else {
        console.log('[BOOTSTRAP] Production database starts with 0 users. Complete secure admin setup via /api/auth/setup-admin.');
      }
    } else {
      const defaultPasswordHash = bcrypt.hashSync('admin123', 10);
      db.prepare(`
        INSERT INTO users (username, name, password_hash, role, is_active)
        VALUES (?, ?, ?, 'ADMIN', 1)
      `).run('admin', 'CMC Admin', defaultPasswordHash);

      const empPasswordHash = bcrypt.hashSync('emp123', 10);
      db.prepare(`
        INSERT INTO users (username, name, password_hash, role, is_active)
        VALUES (?, ?, ?, 'EMPLOYEE', 1)
      `).run('employee', 'Shop Front Staff', empPasswordHash);

      console.log('Database initialized with default development accounts.');
    }
  }

  // Ensure uploads directory exists
  const uploadsDir = path.join(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  console.log('Database initialization complete.');
}

export default db;
