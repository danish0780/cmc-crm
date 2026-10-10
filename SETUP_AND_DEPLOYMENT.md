# SETUP AND DEPLOYMENT GUIDE — CMC COMPLETE MOBILE CARE CRM

## 🌐 Zero-Cost Hosting & Deployment Strategy

The CRM is designed to operate at **₹0 recurring cost** for small mobile repair shop operations (~20 entries/day, up to 3 concurrent sessions).

### Recommended Free-Tier Architecture:

1. **Database:** SQLite (`cmc.sqlite`) running locally or on self-hosted Node server. Optional PostgreSQL (Supabase / Render Free PostgreSQL) connection.
2. **Backend API:** Render.com / Railway.app Free Web Service tier or local shop server.
3. **Web Frontend:** Cloudflare Pages or Vercel static hosting (`dist/`).
4. **Desktop:** Standalone Electron `.exe` running on shop Windows PC.
5. **Android:** Capacitor APK installed on shop Android phones.

---

## 📱 Android APK Packaging Instructions

To build the release Android `.apk` file:

1. Install Android Studio & Android SDK Build-Tools.
2. Ensure `ANDROID_HOME` environment variable is set (e.g., `C:\Users\<User>\AppData\Local\Android\Sdk`).
3. Run the following commands inside `C:\CMC`:

```bash
# 1. Sync web assets and Capacitor plugins
npm run cap:sync

# 2. Open project in Android Studio or compile debug APK via Gradle wrapper
cd android
./gradlew assembleDebug
```

- **Generated APK Output Location:** `C:\CMC\android\app\build\outputs\apk\debug\app-debug.apk`

---

## 💻 Windows `.exe` Packaging Instructions

```bash
# 1. Compile Electron main typescript files
npx tsc electron/main.ts electron/preload.ts --outDir dist-electron --module CommonJS --target ES2022 --moduleResolution node --skipLibCheck --esModuleInterop

# 2. Package Windows executable
npx electron-builder --win --dir
```

- **Generated Windows Executable Output:** `C:\CMC\release\win-unpacked\electron.exe`

---

## 💬 WhatsApp Integration & Cloud API Configuration

### Official Meta WhatsApp Cloud API (Optional Automatic Sending):
Add the following keys to your `.env` file:

```env
WHATSAPP_CLOUD_API_TOKEN=EAAG...
WHATSAPP_PHONE_NUMBER_ID=109283...
WHATSAPP_BUSINESS_ACCOUNT_ID=928374...
```

### Zero-Cost Fallback (Click-to-Chat):
If Meta Cloud API keys are omitted:
1. The outbox marks status as `MANUAL_REQUIRED`.
2. Staff can click **"Send WhatsApp"** from the WhatsApp Outbox or Repair Job screen to open prefilled bilingual Hindi/English messages directly in WhatsApp Web or WhatsApp Mobile.

---

## 💾 Database Backup & Disaster Recovery

1. Log in as **Admin** (`admin` / `admin123`).
2. Navigate to **Settings** -> **Backup & Recovery**.
3. Click **"Export Full Backup"** to download `CMC_Backup_<TIMESTAMP>.json`.
4. To restore on a new machine or cloud instance, click **"Restore Backup File"** and upload the exported JSON file.
