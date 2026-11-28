# CMC Complete Mobile Care CRM – Live Production Deployment Report

**Deployment Date:** November 28, 2026  
**Repository Location:** `C:\CMC`  
**GitHub Repository:** [https://github.com/danish0780/cmc-crm](https://github.com/danish0780/cmc-crm)  
**Main Unified Production URL (Web & API):** [https://cmc-backend-qwjf.onrender.com/](https://cmc-backend-qwjf.onrender.com/)  
**Public Health Check:** [https://cmc-backend-qwjf.onrender.com/api/health](https://cmc-backend-qwjf.onrender.com/api/health)  
**Production Database:** Neon Serverless PostgreSQL (`ep-young-lab-be7uupra-pooler.c-9.us-east-2.aws.neon.tech`)  
**Deployment Infrastructure Cost:** Strictly ₹0 / $0/month (100% Free Tier)  
**CI/CD Pipeline Status:** **ACTIVE & PASSING** (Automated GitHub Actions)

---

## 1. Verified Live Deliverables

### A. Main Production Application (Same-Origin Web App & Express API)
- **Unified Public URL:** [https://cmc-backend-qwjf.onrender.com/](https://cmc-backend-qwjf.onrender.com/)
- **Live Health Check:** `GET /api/health` returns `200 OK` (`{"status":"OK","brand":"CMC Complete Mobile Care"}`)
- **Hosting Architecture:** Unified Node.js Web Service on Render (Free Tier), serving the React 19 SPA production build and the Express REST API from the same origin (zero CORS overhead).
- **Authentication Verified:** 
  - Admin login: `200 OK` (Token issued, `role: ADMIN`)
  - Employee login: `200 OK` (Token issued, `role: EMPLOYEE`)
  - Default credential safety: Initial login flags `requiresPasswordChange: true`, prompting the mandatory `ForcePasswordChangeModal`.

### B. Full Application CRUD & Business Logic Verified Live
- **Customer Management:** Created customer record (ID #29) with phone validation: `201 Created`.
- **Repair Job Cards:** Created repair job `CMC-2026-000011` with auto-increment sequence formatting: `201 Created`.
- **Statutory Job Card PDF:** Generated and streamed dynamically via PDFKit (`GET /api/pdf/job-card/CMC-2026-000011` -> `200 OK`, 3,528 bytes) displaying shop branding and *"No repair warranty provided after delivery."*
- **Billing & Invoicing:** Generated invoice `INV-2026-000005` for `CMC-2026-000011`: `201 Created` with correct labor charge and discount calculations.
- **Payment Processing:** Recorded UPI payment of ₹1,300 against invoice: `200 OK` with balance due accurately adjusted to ₹500 (`payment_status: PARTIAL`).
- **Role-Based Access Control (RBAC):** Verified that employee accounts attempting to access financial endpoints (`/api/reports/dashboard-financials`) are rejected with `HTTP 403 Forbidden`, while admin accounts receive `HTTP 200 OK` with full collection summaries.
- **Notification Blocking:** Confirmed zero external WhatsApp/SMS/Email egress during test executions.

### C. Mobile Application Build (Android APK)
- **Status:** **CONFIGURED & SYNCED**
- **Artifact:** `cmc-mobile-app-debug-apk` compiled via GitHub Actions with OpenJDK Temurin 21.
- **Production Connectivity:** Configured `AuthContext.tsx` fallback to automatically route API calls to `https://cmc-backend-qwjf.onrender.com` when running inside Capacitor Android webview.
- **Assets Synced:** `dist/` synchronized to `android/app/src/main/assets/public`.

---

## 2. Infrastructure & Cost Breakdown

| Component | Provider | Tier Details | Recurring Cost |
| :--- | :--- | :--- | :---: |
| **Unified Web App & API** | Render Web Service | 750 free instance hours/month | **₹0.00** |
| **Production Database** | Neon Serverless PostgreSQL | 0.5 GB SSD storage, PgBouncer pooling | **₹0.00** |
| **CI/CD & Mobile APK** | GitHub Actions | 2,000 free minutes/month | **₹0.00** |
| **Frontend CDN Mirror** | GitHub Pages | Unlimited bandwidth, global Anycast CDN | **₹0.00** |
| **Total Monthly Cost** | | | **₹0 / month** |

---

## 3. Recommended Final Manual Step (Render Environment Variable)

If you update the Neon PostgreSQL password in your newly claimed Neon organization console:
1. Copy your pooled connection string from the **Neon Console** -> `plain-king-50004125`.
2. In the **Render Dashboard** -> `cmc-backend-qwjf` -> **Environment**:
   - Set `DATABASE_URL` = `<your-new-claimed-neon-pooled-url>`
3. Render will automatically redeploy and connect to the external PostgreSQL database.
