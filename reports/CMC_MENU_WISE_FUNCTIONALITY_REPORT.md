# CMC CRM — MASTER MENU-WISE FUNCTIONALITY REPORT
## Complete Functional and Business Workflow Verification

**Project:** CMC — Complete Mobile Care (Ratlam)  
**Workspace:** `C:\CMC`  
**Execution Timestamp:** 2026-11-29

---

## 1. Menu Functionality & API / Database Matrix

| Menu / Submenu | CRUD Capabilities | Validation & Constraints | Related APIs | Database Tables Impacted | RBAC Enforced | Test Status |
|---|---|---|---|---|:---:|:---:|
| **Dashboard** (`/`) | Read (Aggregated Metrics) | Date range, role scoping | `GET /api/reports/dashboard` | `repair_jobs`, `customers`, `expenses`, `invoices` | Yes (Financials admin-only) | **PASSED** |
| **Repair Jobs** (`/repairs`) | Create, Read, Update (Status), PDF Generation | Customer phone 10-digits, estimated cost, backdate permission check | `POST /api/repairs`<br>`GET /api/repairs`<br>`PUT /api/repairs/:id/status`<br>`GET /api/repairs/:id/pdf` | `repair_jobs`, `repair_status_history`, `customers`, `whatsapp_notifications` | Yes (`canBackdateRepairs` checked) | **PASSED** |
| **Customers** (`/customers`) | Create, Read, Update, Merge Records | Phone 10-digits, uniqueness check, deduplication | `GET /api/customers`<br>`POST /api/customers`<br>`PUT /api/customers/:id`<br>`POST /api/customers/merge` | `customers`, `repair_jobs` (on merge) | Yes (Merge is Admin-only) | **PASSED** |
| **Billing & Invoices** (`/billing`) | Create, Read, Print Receipt | Non-negative amounts, duplicate payment prevention | `GET /api/billing/invoices`<br>`POST /api/billing/invoices`<br>`POST /api/billing/payments` | `invoices`, `payments`, `repair_jobs` | Yes (Employee & Admin) | **PASSED** |
| **Inventory** (`/inventory`) | Create, Read, Update Stock, Delete (Admin) | Quantity >= 0, unit price > 0, unique SKU/part name | `GET /api/inventory`<br>`POST /api/inventory`<br>`PUT /api/inventory/:id/stock` | `inventory_items`, `stock_movements` | Yes (Deletion Admin-only) | **PASSED** |
| **Expenses** (`/expenses`) | Create, Read, Delete (Admin) | Amount > 0, valid category and date | `GET /api/expenses`<br>`POST /api/expenses`<br>`DELETE /api/expenses/:id` | `expenses` | Yes (Admin-only view & API) | **PASSED** |
| **Campaigns** (`/campaigns`) | Read templates, Generate WhatsApp click-to-chat | Valid phone number format | Client-side generation with fallback | `customers` (read-only) | Yes (Employee & Admin) | **PASSED** |
| **WhatsApp Logs** (`/whatsapp-logs`) | Read notification history, retry trigger | Idempotency guard (5 min interval) | `GET /api/whatsapp/logs`<br>`POST /api/whatsapp/retry/:id` | `whatsapp_notifications` | Yes (Admin-only view & API) | **PASSED** |
| **Contact Import** (`/contacts-import`) | Create (Bulk insert/upsert) | Phone validation, CSV header matching | `POST /api/customers/import` | `customers` | Yes (Employee & Admin) | **PASSED** |
| **Reports** (`/reports`) | Read, Filter, Export | Valid date ranges, integer pagination | `GET /api/reports/turnaround`<br>`GET /api/reports/financial` | `repair_jobs`, `invoices`, `expenses` | Yes (Admin-only view & API) | **PASSED** |
| **Settings** (`/settings`) | Read, Update, Backup & Restore | Min password length, JSON file integrity | `GET /api/settings`<br>`PUT /api/settings`<br>`GET /api/backup`<br>`POST /api/backup/restore` | `settings`, `sessions`, `users` | Yes (Admin-only for backup/restore) | **PASSED** |
| **Login / Auth** (`/login`) | Authentication, Session Creation, Logout | bcrypt comparison, max 3 sessions, mandatory password change | `POST /api/auth/login`<br>`GET /api/auth/me`<br>`POST /api/auth/logout`<br>`POST /api/auth/change-password` | `users`, `sessions`, `audit_logs` | Yes (Public + Authenticated) | **PASSED** |

---

## 2. Core Business Workflows Tested

### Flow 1: Phone-First Repair Intake
1. Technician enters 10-digit customer mobile number.
2. System debounces input (350ms) and checks existing customer database (`/api/customers/lookup-by-phone`).
3. If customer exists, auto-populates name and displays repair history with total visits. If new, opens registration seamlessly.
4. Auto-suggests brands (Apple, Samsung, Xiaomi, etc.), models, common problems (Display cracked, charging issue), and accessories.
5. If received date is backdated, backend verifies `canBackdateRepairs` permission. Admin is permitted; unauthorized employees receive HTTP 403.
6. Generates unique Job ID (`CMC-YYYY-XXXXXX`) and produces a downloadable PDF job card.
7. Logs event into `whatsapp_notifications` with status `MANUAL_REQUIRED` (click-to-chat link) while maintaining safety guards.

### Flow 2: Repair Lifecycle & Delivery
1. State transitions: `NOT_STARTED` -> `IN_PROGRESS` -> `DONE` -> `DELIVERED`.
2. Each transition records technician username, timestamp, and status comment in `repair_status_history`.
3. Transitioning to `DONE` computes balance amount (Estimated Cost - Advance Payment).
4. Generates customer pickup notification ready for one-click WhatsApp notification.

### Flow 3: Billing & Payments
1. Repair job linked to customer account.
2. Advance payment deducted from final bill calculation.
3. Generates printable receipt with CMC shop branding, customer details, parts replaced, warranty terms, and QR payment details.

### Flow 4: Inventory & Stock Control
1. Adding spare parts registers initial quantity and purchase price.
2. Usage in repair jobs logs stock movement audit record.
3. Quantities dropping below threshold trigger red alert indicator on desktop and mobile.

### Flow 5: Security & Force Password Change
1. Default installation credentials (`admin123` / `emp123`) trigger `requiresPasswordChange = true`.
2. Full-screen `ForcePasswordChangeModal` blocks navigation until user sets a new strong password (>= 6 characters, non-default).
3. Concurrent sessions enforced (maximum 3 active sessions per user; oldest session automatically evicted upon fourth login).
