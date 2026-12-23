# CashCue — Automated Payment Tracking & Notifications (V1.1)

![CashCue Web & Android Showcase](docs/images/cashcue-preview.jpg)

**CashCue** automatically captures bank and UPI payment notifications on Android, extracts debit/credit transaction details, filters out non-transaction noise (OTPs, promotional offers, failed payments, collect requests), deduplicates multi-channel bank/UPI alerts, and synchronizes everything in real time across the **React Web App** and **Android Mobile App** — powered by a **Vercel Serverless Express API** and **Neon PostgreSQL**.

🌐 **Live Web App:** [https://mycashcue.vercel.app](https://mycashcue.vercel.app)

---

## Key Features

- **Automatic Android Capture**: Uses `NotificationListenerService` + background `WorkManager` sync to detect incoming bank & UPI notifications even when the app is closed.
- **Smart Noise Filtering & Multi-Channel Deduplication**:
  - Automatically ignores OTPs, promos, bill reminders, failed payments, and collect requests.
  - Merges companion Bank + UPI alerts, duplicate UTR/reference numbers, and same-bank multi-channel alerts (e.g., Bank App + SMS) while preserving the richer counterparty name.
- **Auto-Categorization & Analytics**:
  - Keyword-based category detection across 10 default categories + custom user categories.
  - Interactive Dashboard with Cashflow charts, Bank Account cards, **Money Leak Detector**, **Unusual Spend Alerts**, and **Monthly Finance Wrapped**.
- **Exports & Backup**: Export filtered reports to **CSV**, **Excel (`.xlsx`)**, and **PDF**, plus full JSON Backup & Restore in Settings.
- **Hardened Security**:
  - `bcryptjs` (12 rounds) password hashing + `helmet` security headers + parameterized PostgreSQL queries.
  - Server-side JWT session revocation (`token_version`) on password reset and `POST /api/auth/logout-all`.
  - Serverless-safe PostgreSQL-backed 4-digit PIN brute-force lockout (5 attempts / 15 min) + Android Biometric & AES-GCM Keystore token encryption.
  - Production anti-enumeration, strict OTP delivery enforcement, and optional `ALLOW_PUBLIC_REGISTRATION=false` / `INVITE_CODE` lockdown.

---

## Architecture

```mermaid
flowchart LR
    A["Android Phone<br/>(NotificationListenerService)"] -->|HTTPS POST /api/notifications/ingest| B["Vercel Serverless API<br/>(api/index.js → Express)"]
    C["React Web App<br/>(mycashcue.vercel.app)"] -->|REST API + Live Sync| B
    B -->|Pooled SSL Connection| D["Neon PostgreSQL<br/>(users, bank_accounts,<br/>transactions, categories,<br/>notification_logs, auth_events)"]
```

---

## Project Structure

```text
CashCue/
├── api/
│   └── index.js          # Vercel Serverless entry point (wraps Express app)
├── backend/              # Node.js + Express.js REST API, SQL/Prisma schema & 27 tests
├── frontend/             # React.js (Vite) web application
├── android/              # Kotlin + Jetpack Compose Android app
├── docs/images/          # Application showcase visuals
├── vercel.json           # Single-project Vercel full-stack routing & build config
└── .github/workflows/    # GitHub Actions CI/CD (Backend, Frontend, and Android APK)
```

---

## Deploying on Vercel (Full-Stack Single Project)

1. Import this repository into **Vercel** with:
   - **Root Directory**: `./`
   - **Application Preset**: `Other`
2. Connect a **Neon Serverless Postgres** database (via Vercel **Storage** tab or `console.neon.tech`).
3. Configure **Environment Variables** in Vercel:
   - `DATABASE_URL` — Neon pooled PostgreSQL connection string (`?sslmode=require`)
   - `JWT_SECRET` — Strong random 32+ character secret
   - `NODE_ENV` — `production`
   - `ALLOW_PUBLIC_REGISTRATION` — *(optional)* set to `false` to lock signups after creating your account
   - `INVITE_CODE` — *(optional)* require an invite code for new registrations
4. Deploy and verify `https://<your-app>.vercel.app/api/health` returns `{"status":"ok","database":"connected"}`.

---

## Running Locally

### 1. Backend (`backend/`)
Ensure PostgreSQL is running and configure `backend/.env` (see [backend/.env.example](backend/.env.example)):

```bash
cd backend
npm install
npm test
npm run dev
```

The API runs at `http://localhost:5000` (tables are initialized automatically via `src/db/initDb.js`).

### 2. Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev
```

The web app runs at `http://localhost:5173` and proxies `/api` to `http://localhost:5000`.

---

## Building the Android APK (GitHub Actions)

You do **not** need Android Studio installed locally:

1. Push to `main` or `aniruddh-dev`.
2. Open the **Actions** tab in GitHub → select the latest **CashCue Android APK Build** run.
3. Download the **CashCue-Android-Debug-APK** artifact (`app-debug.apk`) and install it on your Android device.
4. Grant **Notification Access** in Settings — the app connects to `https://mycashcue.vercel.app/api/` by default (configurable in Login/Settings).
