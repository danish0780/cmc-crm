# CMC CRM — MASTER LIMITATIONS AND BLOCKERS REPORT
## Transparent Documentation of Platform Capabilities, Environment Limits, and Dependencies

**Project:** CMC — Complete Mobile Care (Ratlam)  
**Workspace:** `C:\CMC`  
**Execution Timestamp:** 2026-11-29

---

## 1. Platform Limitations & Resolution Summary

### A. Android Build vs Runtime Verification
- **Build Status:** **COMPLETELY RESOLVED (DEBUG APK BUILT)**.
  - Installed official Android Command-Line Tools (`commandlinetools-win-11076708_latest.zip`) into user-scoped directory `C:\Users\Danish_\tools\android-sdk`.
  - Installed `platforms;android-35`, `build-tools;34.0.0`, and `platform-tools`.
  - Configured `android/local.properties` with `sdk.dir=C\:\\Users\\Danish_\\tools\\android-sdk`.
  - Built `android/app/build/outputs/apk/debug/app-debug.apk` (10,585,392 bytes).
- **Runtime Emulation Status:** **BLOCKED (NO ATTACHED DEVICE / EMULATOR)**.
  - Ran `adb.exe devices -l` which reported 0 attached devices/emulators.
  - No Android virtual device (AVD) image or third-party emulator daemon is currently running on the host system.
  - Distributable signed release APK was not generated because no release keystore/signing credentials exist in the local workspace.

### B. Windows Desktop NSIS Installation and Runtime Verification
- **Status:** **INSTALLED AND VERIFIED**.
  - Application installed into `%LOCALAPPDATA%\Programs\cmc\CMC Complete Mobile Care.exe` (210,149,888 bytes).
  - Unpacked application verified at `release\win-unpacked\CMC Complete Mobile Care.exe` (210,235,904 bytes).
  - Launched executable and verified over Chrome DevTools Protocol (CDP port 9229):
    - URL: `file:///C:/Users/Danish_/AppData/Local/Programs/cmc/resources/app.asar/dist/index.html#/login`
    - Title: `CMC — Complete Mobile Care CRM`
    - Main window rendered properly with complete branding, login controls, and zero crash errors.
    - Screenshot captured: `reports/screenshots/desktop/electron_installed_app.png`.

### C. Menu Inventory Reconciliation
- Discrepancy Clarification: The system has **11 top-level functional pages/routes** in the navigation menu (`/`, `/customers`, `/repairs`, `/inventory`, `/billing`, `/expenses`, `/campaigns`, `/whatsapp-logs`, `/contacts-import`, `/reports`, `/settings`) plus the unauthenticated gateway route (`/login`), bringing the total discovered route count to 12. Every route was independently audited, tested, and captured in screenshots.

---

## 2. Security and Outbound Communications Guarantees

1. **Meta WhatsApp Cloud API Outbound Block:**
   - In development/testing (`NODE_ENV !== 'production'` or `BLOCK_OUTBOUND_COMMUNICATION === 'true'`), no HTTP requests are sent to `graph.facebook.com`.
   - Notifications are automatically routed to status `MANUAL_REQUIRED` with prefilled click-to-chat links (`https://wa.me/...`).
2. **Password Change & Auth Sessions:**
   - Default passwords (`admin123`, `emp123`) trigger `requiresPasswordChange: true`.
   - The UI displays `ForcePasswordChangeModal`, forcing administrators and technicians to set an 8+ character custom credential.
   - Session table enforces a strict limit of 3 concurrent active sessions per user account.
