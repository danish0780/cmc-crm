import dotenv from 'dotenv';
dotenv.config();

import Database from 'better-sqlite3';
import { Pool, PoolClient, types } from 'pg';
import path from 'path';
import bcrypt from 'bcryptjs';
import fs from 'fs';

// Parse PostgreSQL NUMERIC/DECIMAL (OID 1700) to JavaScript float
types.setTypeParser(1700, (val: string) => parseFloat(val));

export const isPostgres = !!process.env.DATABASE_URL;

// PostgreSQL Connection Pool
let pgPool: Pool | null = null;
if (isPostgres) {
  pgPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL?.includes('localhost')
      ? false
      : { rejectUnauthorized: false },
  });
}

// SQLite Local Database fallback
let sqliteDb: Database.Database | null = null;
if (!isPostgres) {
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

  sqliteDb = new Database(absoluteDbPath);
  sqliteDb.pragma('journal_mode = WAL');
  sqliteDb.pragma('foreign_keys = ON');
}

/**
 * Universal SQL dialect transformer
 * Automatically adapts SQLite-specific date/time syntax and ? placeholders to PostgreSQL
 */
export function transformSql(sql: string, params: any[] = []): { sql: string; params: any[] } {
  if (!isPostgres) {
    return { sql, params };
  }

  let paramIdx = 1;
  let pgSql = sql.replace(/\?/g, () => '$' + paramIdx++);

  // Date and timestamp replacements
  pgSql = pgSql.replace(/DATETIME\('now'\)/gi, 'NOW()');
  pgSql = pgSql.replace(/DATETIME\('now',\s*'-5 minutes'\)/gi, "(NOW() - INTERVAL '5 minutes')");
  pgSql = pgSql.replace(/DATE\((\w+(?:\.\w+)?),\s*'\+05:30'\)/gi, "($1 AT TIME ZONE 'Asia/Kolkata')::date");
  pgSql = pgSql.replace(/DATE\('now',\s*'-7 days',\s*'\+05:30'\)/gi, "((NOW() AT TIME ZONE 'Asia/Kolkata')::date - INTERVAL '7 days')");
  pgSql = pgSql.replace(/strftime\('%Y-%m',\s*(\w+(?:\.\w+)?),\s*'\+05:30'\)/gi, "to_char($1 AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM')");
  pgSql = pgSql.replace(/strftime\('%Y',\s*(\w+(?:\.\w+)?),\s*'\+05:30'\)/gi, "to_char($1 AT TIME ZONE 'Asia/Kolkata', 'YYYY')");
  pgSql = pgSql.replace(/DATE\((\w+\.\w+)\)/gi, '($1)::date');

  // Insert returning ID handling
  const trimmed = pgSql.trim();
  const isInsert = /^INSERT\s+INTO/i.test(trimmed);
  const hasReturning = /RETURNING/i.test(trimmed);
  const isSettings = /INSERT\s+INTO\s+settings/i.test(trimmed);
  if (isInsert && !hasReturning && !isSettings) {
    pgSql = `${trimmed} RETURNING id`;
  }

  return { sql: pgSql, params };
}

export interface RunResult {
  lastInsertRowid: number | string;
  changes: number;
}

/**
 * Unified Async Database Interface
 */
export async function queryAll<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  if (isPostgres && pgPool) {
    const { sql: pgSql, params: pgParams } = transformSql(sql, params);
    const res = await pgPool.query(pgSql, pgParams);
    return res.rows as T[];
  } else if (sqliteDb) {
    return sqliteDb.prepare(sql).all(...params) as T[];
  }
  return [];
}

export async function queryOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
  if (isPostgres && pgPool) {
    const { sql: pgSql, params: pgParams } = transformSql(sql, params);
    const res = await pgPool.query(pgSql, pgParams);
    return (res.rows[0] as T) || null;
  } else if (sqliteDb) {
    const row = sqliteDb.prepare(sql).get(...params) as T;
    return row || null;
  }
  return null;
}

export async function execute(sql: string, params: any[] = []): Promise<RunResult> {
  if (isPostgres && pgPool) {
    const { sql: pgSql, params: pgParams } = transformSql(sql, params);
    const res = await pgPool.query(pgSql, pgParams);
    const firstRow = res.rows[0];
    const insertedId = firstRow?.id !== undefined ? firstRow.id : 0;
    return {
      lastInsertRowid: insertedId,
      changes: res.rowCount || 0,
    };
  } else if (sqliteDb) {
    const info = sqliteDb.prepare(sql).run(...params);
    return {
      lastInsertRowid: info.lastInsertRowid,
      changes: info.changes,
    };
  }
  return { lastInsertRowid: 0, changes: 0 };
}

/**
 * Transaction execution runner
 */
export async function withTransaction<T>(callback: (tx: {
  queryAll: <R = any>(sql: string, params?: any[]) => Promise<R[]>;
  queryOne: <R = any>(sql: string, params?: any[]) => Promise<R | null>;
  execute: (sql: string, params?: any[]) => Promise<RunResult>;
}) => Promise<T>): Promise<T> {
  if (isPostgres && pgPool) {
    const client = await pgPool.connect();
    try {
      await client.query('BEGIN');
      const txHelper = {
        queryAll: async <R = any>(sql: string, params: any[] = []) => {
          const { sql: pgSql, params: pgParams } = transformSql(sql, params);
          const res = await client.query(pgSql, pgParams);
          return res.rows as R[];
        },
        queryOne: async <R = any>(sql: string, params: any[] = []) => {
          const { sql: pgSql, params: pgParams } = transformSql(sql, params);
          const res = await client.query(pgSql, pgParams);
          return (res.rows[0] as R) || null;
        },
        execute: async (sql: string, params: any[] = []) => {
          const { sql: pgSql, params: pgParams } = transformSql(sql, params);
          const res = await client.query(pgSql, pgParams);
          const firstRow = res.rows[0];
          return {
            lastInsertRowid: firstRow?.id !== undefined ? firstRow.id : 0,
            changes: res.rowCount || 0,
          };
        },
      };
      const result = await callback(txHelper);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } else if (sqliteDb) {
    // SQLite synchronous transaction wrapped in Promise
    const txHelper = {
      queryAll: async <R = any>(sql: string, params: any[] = []) => sqliteDb!.prepare(sql).all(...params) as R[],
      queryOne: async <R = any>(sql: string, params: any[] = []) => (sqliteDb!.prepare(sql).get(...params) as R) || null,
      execute: async (sql: string, params: any[] = []) => {
        const info = sqliteDb!.prepare(sql).run(...params);
        return { lastInsertRowid: info.lastInsertRowid, changes: info.changes };
      },
    };
    return await callback(txHelper);
  }
  throw new Error('No database connection available');
}

/**
 * Synchronous backward-compatibility proxy for local tests and legacy scripts
 */
export const db = sqliteDb || {
  prepare: (sql: string) => {
    throw new Error(`Synchronous db.prepare() is deprecated in PostgreSQL production mode. Use queryAll / queryOne / execute instead: ${sql}`);
  },
  exec: () => {},
  pragma: () => {},
  transaction: (fn: any) => fn,
};

export async function initPostgresSchema() {
  if (!isPostgres || !pgPool) return;
  try {
    // Ensure all critical columns and tables exist safely and idempotently
    await pgPool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS can_backdate_repairs INTEGER NOT NULL DEFAULT 0;
    `);
    console.log('[DATABASE] PostgreSQL schema verified: users.can_backdate_repairs present.');
  } catch (err: any) {
    console.error('[DATABASE] PostgreSQL schema verification error:', err.message);
  }
}

export function initDb() {
  if (isPostgres) {
    console.log('[DATABASE] Running in PostgreSQL Mode with Neon Cloud connection pool.');
    initPostgresSchema();
    return;
  }

  if (!sqliteDb) return;
  console.log('Initializing SQLite database...');

  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMIN', 'EMPLOYEE')),
      can_backdate_repairs INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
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
    CREATE TABLE IF NOT EXISTS repair_jobs (
      id TEXT PRIMARY KEY,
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
    CREATE INDEX IF NOT EXISTS idx_parts_sku ON parts(sku);
    CREATE INDEX IF NOT EXISTS idx_parts_category ON parts(category);

    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      part_id INTEGER NOT NULL,
      repair_job_id TEXT,
      movement_type TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      reason TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (part_id) REFERENCES parts(id) ON DELETE RESTRICT,
      FOREIGN KEY (repair_job_id) REFERENCES repair_jobs(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      repair_job_id TEXT,
      customer_id INTEGER NOT NULL,
      invoice_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      labor_charges REAL NOT NULL DEFAULT 0.0,
      discount REAL NOT NULL DEFAULT 0.0,
      tax_amount REAL NOT NULL DEFAULT 0.0,
      total_amount REAL NOT NULL DEFAULT 0.0,
      advance_paid REAL NOT NULL DEFAULT 0.0,
      balance_due REAL NOT NULL DEFAULT 0.0,
      payment_status TEXT NOT NULL DEFAULT 'UNPAID',
      notes TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (repair_job_id) REFERENCES repair_jobs(id),
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
      FOREIGN KEY (created_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id TEXT NOT NULL,
      item_type TEXT NOT NULL,
      part_id INTEGER,
      description TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price REAL NOT NULL DEFAULT 0.0,
      total_price REAL NOT NULL DEFAULT 0.0,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
      FOREIGN KEY (part_id) REFERENCES parts(id)
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id TEXT NOT NULL,
      customer_id INTEGER NOT NULL,
      repair_job_id TEXT,
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'CASH',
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

    CREATE TABLE IF NOT EXISTS whatsapp_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      repair_job_id TEXT NOT NULL,
      customer_id INTEGER NOT NULL,
      event_type TEXT NOT NULL DEFAULT 'NEW_JOB',
      phone_number TEXT NOT NULL DEFAULT '',
      message_text TEXT NOT NULL DEFAULT '',
      pdf_path TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING',
      provider_response TEXT,
      error_message TEXT,
      retry_count INTEGER NOT NULL DEFAULT 0,
      next_retry_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (repair_job_id) REFERENCES repair_jobs(id) ON DELETE CASCADE,
      FOREIGN KEY (customer_id) REFERENCES customers(id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    INSERT OR IGNORE INTO settings (key, value) VALUES
      ('shop_name', 'CMC — Complete Mobile Care'),
      ('shop_address', 'Wafi Plaza, Near Shaheed Chowk, Ratlam, Madhya Pradesh'),
      ('shop_phone', '70004 17142'),
      ('business_hours', '11:00 AM–9:00 PM'),
      ('currency', 'INR'),
      ('timezone', 'Asia/Kolkata'),
      ('job_id_prefix', 'CMC-2026-'),
      ('invoice_prefix', 'INV-2026-'),
      ('gst_required', 'false'),
      ('repair_terms', '1. Accessories left with device are acknowledged above.\n2. CMC is not responsible for data loss during repair. Backup data before handing over.\n3. Uncollected devices after 30 days may incur storage fees.\n4. No repair warranty provided.'),
      ('max_concurrent_sessions', '3');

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
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `);

  // Migration: Ensure can_backdate_repairs column exists in users
  try {
    if (sqliteDb) {
      const userColumns = sqliteDb.pragma('table_info(users)') as any[];
      const hasBackdate = userColumns.some(col => col.name === 'can_backdate_repairs');
      if (!hasBackdate) {
        sqliteDb.exec('ALTER TABLE users ADD COLUMN can_backdate_repairs INTEGER NOT NULL DEFAULT 0');
      }
    }
  } catch (mErr) {
    console.error('Migration error for can_backdate_repairs:', mErr);
  }

  // Bootstrap default admin if users table is empty
  try {
    const userCount = (sqliteDb.prepare('SELECT COUNT(*) as count FROM users').get() as any)?.count || 0;
    if (userCount === 0) {
      const defaultPasswordHash = bcrypt.hashSync('admin123', 10);
      const empPasswordHash = bcrypt.hashSync('emp123', 10);
      sqliteDb.prepare('INSERT OR IGNORE INTO users (username, name, password_hash, role) VALUES (?, ?, ?, ?)').run('admin', 'Shop Administrator', defaultPasswordHash, 'ADMIN');
      sqliteDb.prepare('INSERT OR IGNORE INTO users (username, name, password_hash, role) VALUES (?, ?, ?, ?)').run('employee', 'Shop Employee', empPasswordHash, 'EMPLOYEE');
    }
  } catch (e) {}

  // Ensure uploads directory exists
  const uploadsDir = path.join(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  console.log('Database initialization complete.');
}

export default db;
