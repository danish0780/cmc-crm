# CMC — Complete Mobile Care CRM

Production-quality **Mobile Repair Shop Management CRM** built for **CMC Complete Mobile Care** (Ratlam, MP).

![Brand](https://img.shields.io/badge/Brand-CMC%20Complete%20Mobile%20Care-E30613)
![Platform](https://img.shields.io/badge/Platform-Web%20%7C%20Windows%20.exe%20%7C%20Android%20.apk-17191D)
![Currency](https://img.shields.io/badge/Currency-INR%20(%E2%82%B9)-emerald)
![License](https://img.shields.io/badge/License-Zero--Cost%20Open%20Source-blue)

---

## 🏬 Business Overview

- **Brand Name:** CMC — Complete Mobile Care
- **Business Address:** Wafi Plaza, Near Shaheed Chowk, Ratlam, Madhya Pradesh, India
- **Business Phone:** 70004 17142
- **Business Hours:** 11:00 AM – 9:00 PM IST
- **Timezone:** Asia/Kolkata (+05:30)
- **Currency:** INR (₹)
- **Repair Warranty Policy:** None (CMC provides no repair warranty)
- **GST Registered:** No (Tax optional)
- **IMEI Policy:** NO IMEI fields stored, tracked, or displayed anywhere in the CRM or Job Cards.

---

## 🚀 Key Features & Architecture

### 1. Dual-Role Security (Admin vs. Employee)
- **Admin Role:** Complete access to financial dashboards, daily/monthly collections, invoiced revenue, receivables, estimated profit, shop expenses, inventory purchase valuation, employee account creation, database backup/restore, and audit logs.
- **Employee Role:** Operational access to customer records, repair job creation/management, status updates, printing job cards, and contact import.
- **SERVER-SIDE SECURITY ENFORCEMENT:** Financial figures are strictly stripped on the server for Employee API requests (e.g. `/api/reports/*` returns 403, `/api/inventory` strips purchase prices).

### 2. Core Repair Workflow & Exactly 3 Repair Statuses
1. `NOT_STARTED` ("Not Started") - Default status on creation. Generates mandatory PDF Job Card & queues Event A WhatsApp notification.
2. `IN_PROGRESS` ("In Progress") - Repair underway. No WhatsApp notification triggered.
3. `DONE` ("Done") - Repair completed and ready for customer pickup. Triggers Event B WhatsApp completion notification.
- **Unique Job Identifier:** `CMC-YYYY-XXXXXX` (e.g. `CMC-2026-000001`).

### 3. PDF Job Card Generation
- Automated printable A4 PDF generated via PDFKit using CMC branding (Red swoosh, charcoal header, shop contact info, customer info, device details, estimated cost, advance paid, signature boxes, terms & conditions).
- **NO IMEI** and **NO WARRANTY** promises on document.

### 4. WhatsApp Automation & Zero-Cost Fallback
- **Official Meta Cloud API:** If `WHATSAPP_CLOUD_API_TOKEN` & `WHATSAPP_PHONE_NUMBER_ID` are set in `.env`, background messages are dispatched automatically.
- **Zero-Cost Fallback:** If API credentials are not set, the CRM automatically generates prefilled bilingual (Hindi/English) **WhatsApp Click-to-Chat** deep links (`https://wa.me/917000417142?text=...`) with direct PDF links.

### 5. Multi-Platform Support
- **Web Application:** Vite + React + TailwindCSS + Lucide Icons.
- **Windows Desktop Application:** Electron (`release/win-unpacked/electron.exe`).
- **Android Mobile Application:** Capacitor Android native integration (`android/`) with native contact permission (`READ_CONTACTS`, `WRITE_CONTACTS`).

---

## 🔑 Default Credentials

| Role | Username | Default Password | Access Level |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `admin123` | Complete Financial & Operational Access |
| **Employee** | `employee` | `emp123` | Operational Access Only (No Financial Data) |

---

## 🛠️ Quick Start & Local Execution

```bash
# 1. Install dependencies
npm install --legacy-peer-deps

# 2. Run backend and web frontend concurrently
npm run dev

# 3. Open browser at http://localhost:3000
```

---

## 🧪 Automated Testing

```bash
# Run Vitest API integration & security test suite
npm test
```

---

## 📁 Build Deliverables & Artifact Locations

- **Web Static Bundle:** `C:\CMC\dist\`
- **Windows Portable Executable:** `C:\CMC\release\win-unpacked\electron.exe`
- **Android Native Project:** `C:\CMC\android\`
