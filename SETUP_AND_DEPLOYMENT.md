# CMC — Complete Mobile Care CRM
# Comprehensive Production Deployment, Cloud Hosting & Multi-Platform Guide

**Brand:** CMC — Complete Mobile Care  
**Shop Location:** Wafi Plaza, Near Shaheed Chowk, Ratlam, Madhya Pradesh, India  
**Shop Contact:** +91 70004 17142 (11:00 AM – 9:00 PM IST)  
**Supported Platforms:** Web Browser, Windows Desktop (`.exe`), Android Mobile (`.apk`), Apple iOS App  

---

## 1. Central Cloud Hosting Architecture (Zero-Cost Setup)

To enable **Web, Windows EXE, Android, and iOS** to share the **same central database** with zero local isolation or drift, the backend and database must be hosted centrally online:

```mermaid
flowchart TD
    subgraph Clients["Authorized Client Applications"]
        WEB["Web App (Vercel / Cloudflare Pages)"]
        WIN["Windows Desktop (.exe)"]
        AND["Android Mobile (.apk)"]
        IOS["iOS Mobile App (Xcode)"]
    end

    subgraph Cloud["Production Cloud Infrastructure (Zero-Cost Free Tier)"]
        API["Node.js / Express Backend (Render / Railway / Koyeb)"]
        DB[("Managed PostgreSQL Database (Neon Free Tier)")]
    end

    WEB -->|HTTPS API Requests| API
    WIN -->|HTTPS API Requests| API
    AND -->|HTTPS API Requests| API
    IOS -->|HTTPS API Requests| API
    API -->|Encrypted SSL / Connection Pool| DB
```

### Free-Tier Provider Specifications & Limits:
1. **Managed PostgreSQL Database — Neon Free Tier (Recommended):**
   - **Storage:** 0.5 GB persistent NVMe storage (sufficient for ~25,000+ repair entries).
   - **Compute:** 0.25 vCPU serverless autoscaling.
   - **Cost:** ₹0 ($0/month).
   - **Sleep Behavior:** Scales to zero after 5 minutes of idle time. Wakes up in ~500ms on first incoming query.
   - **Backups:** Point-In-Time Restore (PITR) supported for 24 hours; downloadable SQL dumps via `pg_dump`.
2. **Node.js Express Backend — Render.com Free Web Service:**
   - **RAM / CPU:** 512 MB RAM, 0.1 vCPU.
   - **Cost:** ₹0 ($0/month).
   - **Sleep Behavior:** Spins down after 15 minutes of inactivity. First request takes ~30–50s cold start.
   - **SSL:** Automatic free HTTPS certificate on `*.onrender.com`.
3. **Frontend Web Hosting — Vercel or Cloudflare Pages:**
   - **Cost:** ₹0 ($0/month).
   - **Custom Domain / Subdomain:** Free `*.vercel.app` or `*.pages.dev` subdomain. Unlimited global CDN.

---

## 2. Empty Production Database & Migration

The production database is initialized **strictly empty** — zero dummy customers, zero test repair jobs, zero fake payments, and zero sample inventory records.

### Running Schema Migration against Cloud PostgreSQL:
1. Obtain your Neon connection string: `postgresql://user:password@ep-xyz.neon.tech/cmcdb?sslmode=require`
2. Run the migration runner from the project root:
   ```bash
   # Set the database URL in environment
   set DATABASE_URL=postgresql://user:password@ep-xyz.neon.tech/cmcdb?sslmode=require
   
   # Run the automated PostgreSQL migration script
   npm run db:migrate:postgres
   ```
3. The migration runner applies [`server/schema-postgres.sql`](file:///C:/CMC/server/schema-postgres.sql), which sets up:
   - 14 relational tables (`users`, `sessions`, `customers`, `repair_jobs`, `repair_status_history`, `parts`, `stock_movements`, `invoices`, `invoice_items`, `payments`, `expenses`, `whatsapp_notifications`, `audit_logs`, `settings`).
   - Indexes on phone, customer ID, status, and received dates.
   - Default shop settings metadata (Ratlam shop address, phone, terms & conditions).
   - **Zero customer records, zero repair records, and zero inventory records.**

---

## 3. Secure Production Authentication & Bootstrap

To prevent default development credentials (`admin123` / `emp123`) from being exploited in production:
1. In `NODE_ENV=production`, default passwords are **permanently blocked** by the login API (returns HTTP 403).
2. **First-Time Administrator Setup:**
   - On first launch with an empty database, navigate to:
     `POST /api/auth/setup-admin`
     Payload:
     ```json
     {
       "username": "shopadmin",
       "name": "CMC Owner",
       "password": "StrongPassword987!"
     }
     ```
   - Passwords must be at least 8 characters. Default passwords (`admin123`, `emp123`) are explicitly rejected.
   - Once the primary Admin account is created, the setup endpoint is permanently locked.

---

## 4. Multi-Platform Client Configuration

All clients must point to the central cloud backend URL via `VITE_API_URL`.

### Building the Production Web App:
```bash
# In .env.production:
VITE_API_URL=https://your-cmc-backend.onrender.com

# Build production bundle:
npm run build:web
```

### Packaging Windows Desktop Executable:
```bash
# Build desktop package:
npx electron-builder --win --dir
```
- **Generated Executable:** `C:\CMC\release\win-unpacked\CMC Complete Mobile Care.exe`
- **Network Safety:** The desktop app includes [`NetworkStatusBanner.tsx`](file:///C:/CMC/src/components/NetworkStatusBanner.tsx). If internet connectivity drops or the cloud server is unreachable, a persistent banner alerts the user. The app will never silently write to an isolated local SQLite file during production mode.

### Packaging Android Debug & Release APK:
1. Ensure Android SDK is installed and `ANDROID_HOME` points to the SDK.
2. Synchronize web assets and build APK:
   ```bash
   npm run cap:sync
   cd android
   gradlew.bat assembleDebug
   ```
- **Generated APK:** `C:\CMC\android\app\build\outputs\apk\debug\app-debug.apk`
- **Contact Access:** Native contact permissions are requested via `@capacitor-community/contacts`. If denied, staff can use the manual CSV/Excel import tab.

### Packaging iOS App (iPhone & iPad):
The native iOS Xcode project is located at `ios/App`.
1. **Requirements:**
   - macOS machine with Xcode 15+ and CocoaPods installed.
   - CocoaPods command: `cd ios/App && pod install`
2. **Building & Testing on iOS:**
   - Open Xcode: `npm run cap:open:ios` or open `ios/App/App.xcworkspace`.
   - In Xcode Signing & Capabilities, select your Apple Developer Team.
   - **Free Testing Option:** Free Apple ID personal teams allow sideloading directly to physical iPhones via USB (valid for 7 days without paid account).
   - **App Store / TestFlight Distribution:** Requires an Apple Developer Program enrollment ($99/year recurring fee).
3. **Permissions:**
   - Contact access permission description (`NSContactsUsageDescription`) is configured in [`ios/App/App/Info.plist`](file:///C:/CMC/ios/App/App/Info.plist).

---

## 5. Production Safety, Backups & PDF Handling

1. **Role Enforcement:**
   - Staff with `EMPLOYEE` role receive HTTP 403 Forbidden on `/api/reports/*`, `/api/expenses`, `/api/auth/employees`, and `/api/inventory/valuation`.
   - Inventory spare parts purchase prices (`purchase_price`) are automatically stripped from API responses for employees.
2. **Job Card PDF Security:**
   - Generated A4 PDFs (`/api/pdf/job-card/:jobId`) require active authenticated session (`authenticateUser`).
   - PDFs contain shop branding, customer details, device condition, accessories, repair notes, and balance due.
   - **Strict Privacy Rule:** Zero IMEI fields and zero warranty claims anywhere on the document.
3. **External Backup & Disaster Recovery:**
   - **Cloud PostgreSQL Dump:**
     ```bash
     pg_dump "postgresql://user:password@ep-xyz.neon.tech/cmcdb?sslmode=require" > cmc_backup_$(date +%F).sql
     ```
   - **CRM In-App JSON Backup:**
     Navigate to **Settings** -> **Backup & Recovery** as Admin to download a full JSON snapshot (`/api/backups/export`) with WAL checkpointing.

---

## 6. Official WhatsApp & Manual Click-to-Chat

1. **Notification Rules:**
   - **Job Created (`NOT_STARTED`):** 1 notification queued.
   - **Job In Progress (`IN_PROGRESS`):** 0 notifications (silent).
   - **Job Completed (`DONE`):** 1 notification queued.
   - **Idempotency:** Duplicate requests within 5 minutes are safely skipped.
2. **Live Cloud API vs Click-to-Chat Fallback:**
   - When Meta Cloud API tokens (`WHATSAPP_CLOUD_API_TOKEN`) are configured in `.env`, messages dispatch automatically in the background.
   - Without tokens, messages transition cleanly to `MANUAL_REQUIRED`. Staff can click the WhatsApp icon on any repair job card or outbox record to launch a 1-click Click-to-Chat window (`https://wa.me/...`) with pre-filled bilingual Hindi/English text.
