-- ============================================================================
-- CMC — Complete Mobile Care CRM
-- Production PostgreSQL Database Schema (Empty Production Instance)
-- Brand: CMC Complete Mobile Care, Ratlam, MP, India
-- Note: Contains ZERO sample/dummy data. Creates schema, constraints, and indexes.
-- ============================================================================

-- 1. Users table
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(100) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK(role IN ('ADMIN', 'EMPLOYEE')),
  can_backdate_repairs INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. Active Sessions table (Cap: 3 concurrent sessions)
CREATE TABLE IF NOT EXISTS sessions (
  id VARCHAR(100) PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  ip_address VARCHAR(100),
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. Customers table
CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  alt_phone VARCHAR(50),
  address TEXT,
  email VARCHAR(255),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);

-- 4. Repair Jobs table (NO IMEI FIELD!)
CREATE TABLE IF NOT EXISTS repair_jobs (
  id VARCHAR(50) PRIMARY KEY, -- e.g. CMC-2026-000001
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  received_at TIMESTAMPTZ NOT NULL,
  brand VARCHAR(100) NOT NULL,
  model VARCHAR(100) NOT NULL,
  color VARCHAR(50),
  reported_problem TEXT NOT NULL,
  device_condition TEXT NOT NULL,
  accessories_received TEXT,
  repair_notes TEXT,
  estimated_cost NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
  advance_payment NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
  expected_delivery_date VARCHAR(50),
  actual_completion_date TIMESTAMPTZ,
  actual_delivery_date TIMESTAMPTZ,
  status VARCHAR(30) NOT NULL CHECK(status IN ('NOT_STARTED', 'IN_PROGRESS', 'DONE')) DEFAULT 'NOT_STARTED',
  created_by INTEGER NOT NULL REFERENCES users(id),
  updated_by INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_repairs_customer ON repair_jobs(customer_id);
CREATE INDEX IF NOT EXISTS idx_repairs_status ON repair_jobs(status);
CREATE INDEX IF NOT EXISTS idx_repairs_received ON repair_jobs(received_at);

-- 5. Repair Status History table
CREATE TABLE IF NOT EXISTS repair_status_history (
  id SERIAL PRIMARY KEY,
  repair_job_id VARCHAR(50) NOT NULL REFERENCES repair_jobs(id) ON DELETE CASCADE,
  previous_status VARCHAR(30),
  new_status VARCHAR(30) NOT NULL,
  changed_by INTEGER NOT NULL REFERENCES users(id),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. Parts Inventory table
CREATE TABLE IF NOT EXISTS parts (
  id SERIAL PRIMARY KEY,
  sku VARCHAR(100) UNIQUE,
  name VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  compatible_models TEXT,
  quantity INTEGER NOT NULL DEFAULT 0,
  min_threshold INTEGER NOT NULL DEFAULT 2,
  purchase_price NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
  selling_price NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
  supplier_name VARCHAR(255),
  supplier_phone VARCHAR(50),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. Stock Movements table
CREATE TABLE IF NOT EXISTS stock_movements (
  id SERIAL PRIMARY KEY,
  part_id INTEGER NOT NULL REFERENCES parts(id) ON DELETE RESTRICT,
  repair_job_id VARCHAR(50) REFERENCES repair_jobs(id) ON DELETE SET NULL,
  movement_type VARCHAR(50) NOT NULL CHECK(movement_type IN ('PURCHASE', 'REPAIR_CONSUMPTION', 'ADJUSTMENT', 'RETURN')),
  quantity INTEGER NOT NULL,
  reason TEXT,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. Invoices table
CREATE TABLE IF NOT EXISTS invoices (
  id VARCHAR(50) PRIMARY KEY, -- e.g. INV-2026-000001
  repair_job_id VARCHAR(50) NOT NULL REFERENCES repair_jobs(id),
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  invoice_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  labor_charges NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
  discount NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
  advance_paid NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
  balance_due NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
  payment_status VARCHAR(20) NOT NULL CHECK(payment_status IN ('UNPAID', 'PARTIAL', 'PAID')) DEFAULT 'UNPAID',
  notes TEXT,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. Invoice Line Items table
CREATE TABLE IF NOT EXISTS invoice_items (
  id SERIAL PRIMARY KEY,
  invoice_id VARCHAR(50) NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  item_type VARCHAR(20) NOT NULL CHECK(item_type IN ('LABOR', 'PART')),
  part_id INTEGER REFERENCES parts(id),
  description TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
  total_price NUMERIC(12, 2) NOT NULL DEFAULT 0.0
);

-- 10. Payments table
CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  invoice_id VARCHAR(50) NOT NULL REFERENCES invoices(id),
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  repair_job_id VARCHAR(50) NOT NULL REFERENCES repair_jobs(id),
  amount NUMERIC(12, 2) NOT NULL,
  payment_method VARCHAR(20) NOT NULL CHECK(payment_method IN ('CASH', 'UPI', 'CARD', 'OTHER')) DEFAULT 'CASH',
  reference_no VARCHAR(100),
  payment_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  notes TEXT,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 11. Expenses table (Admin only)
CREATE TABLE IF NOT EXISTS expenses (
  id SERIAL PRIMARY KEY,
  category VARCHAR(100) NOT NULL,
  amount NUMERIC(12, 2) NOT NULL,
  expense_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  description TEXT NOT NULL,
  supplier_reference VARCHAR(100),
  receipt_file TEXT,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 12. WhatsApp Notifications table
CREATE TABLE IF NOT EXISTS whatsapp_notifications (
  id SERIAL PRIMARY KEY,
  repair_job_id VARCHAR(50) NOT NULL REFERENCES repair_jobs(id) ON DELETE CASCADE,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  event_type VARCHAR(30) NOT NULL CHECK(event_type IN ('NEW_JOB', 'REPAIR_DONE')),
  phone_number VARCHAR(50) NOT NULL,
  message_text TEXT NOT NULL,
  pdf_path TEXT,
  status VARCHAR(30) NOT NULL CHECK(status IN ('PENDING', 'SENDING', 'SENT', 'DELIVERED', 'FAILED', 'MANUAL_REQUIRED')) DEFAULT 'PENDING',
  provider_response TEXT,
  error_message TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  next_retry_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 13. Audit Logs table
CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER,
  user_name VARCHAR(255),
  user_role VARCHAR(50),
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  entity_id VARCHAR(100),
  details TEXT,
  ip_address VARCHAR(100),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 14. Application Settings table
CREATE TABLE IF NOT EXISTS settings (
  key VARCHAR(100) PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Seed shop configuration metadata only (No business customer records!)
INSERT INTO settings (key, value) VALUES
  ('shop_name', 'CMC — Complete Mobile Care'),
  ('shop_address', 'Wafi Plaza, Near Shaheed Chowk, Ratlam, Madhya Pradesh'),
  ('shop_phone', '70004 17142'),
  ('business_hours', '11:00 AM–9:00 PM'),
  ('currency', 'INR'),
  ('timezone', 'Asia/Kolkata'),
  ('job_id_prefix', 'CMC-2026-'),
  ('invoice_prefix', 'INV-2026-'),
  ('gst_required', 'false'),
  ('repair_terms', '1. Accessories left with device are acknowledged above.
2. CMC is not responsible for data loss during repair. Backup data before handing over.
3. Uncollected devices after 30 days may incur storage fees.
4. No repair warranty provided.'),
  ('max_concurrent_sessions', '3')
ON CONFLICT (key) DO NOTHING;
