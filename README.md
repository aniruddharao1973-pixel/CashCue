# CashCue — Payment Tracking & Notifications Application (V1.0)

CashCue automatically detects bank and UPI debit/credit notifications, extracts transaction details, categorizes expenses, and synchronizes records across both a **React.js Web Application** and an **Android Application** backed by **Node.js / Express.js** and **PostgreSQL (`payment_tracker`)**.

---

## Project Structure

```text
CashCue/
├── backend/                # Node.js + Express.js REST API & PostgreSQL schema
├── frontend/               # React.js (Vite) Web Application
├── android/                # Native Kotlin + Jetpack Compose Android App
└── .github/workflows/      # GitHub Actions CI/CD (Backend tests, Web build, Android APK build)
```

---

## V1.0 Modules & Screens

### Modules
1. **Dashboard** — Total, Today's, and Monthly Income & Expenses, Recent Transactions, Income vs Expense Chart.
2. **Bank Notification Tracking** — Automatic debit/credit notification detection, amount, bank name, masked account number, date/time, UPI reference, sender/receiver extraction, and strict ignoring of non-transaction alerts (OTPs, promos, failed alerts, UPI collect requests, reminders).
3. **Transaction Management** — All/Credit/Debit views, transaction details, manual entry, edit, delete, search, date filter, bank filter.
4. **Expense Categorization** — 10 default categories (`Food`, `Groceries`, `Shopping`, `Transportation`, `Fuel`, `Bills & Utilities`, `Medical`, `Entertainment`, `Money Transfers`, `Others`) with automatic keyword detection, manual override, and custom categories.
5. **Bank Management** — Add/edit/remove bank accounts, masked account numbers, bank-wise transactions, enable/disable notification tracking per bank.
6. **Basic Reports** — Daily Income & Expense, Monthly Income & Expense, Category-wise Expense breakdown, CSV & Excel (`.xlsx`) export.
7. **Settings & Security** — User Profile, App PIN Lock, Biometric Authentication, Notification Access Permission, INR currency, Light/Dark theme, JSON Backup & Restore.

### Initial Screens
1. Splash Screen
2. Login / Registration
3. Dashboard
4. Transactions
5. Transaction Details
6. Bank Accounts
7. Categories
8. Reports
9. Settings

---

## Local Setup (Backend & Web Frontend)

### 1. Database (`payment_tracker`)
Ensure PostgreSQL 16 is running and database `payment_tracker` exists.
Configure `backend/.env` from `backend/.env.example`.

```powershell
cd backend
npm install
npm run db:init
npm test
npm run dev
```
The Express API runs on `http://localhost:5000`.

### 2. Web Frontend
```powershell
cd frontend
npm install
npm run dev
```
The React web app runs on `http://localhost:5173` (with `/api` proxied to `http://localhost:5000`).

---

## Building the Android APK via GitHub Actions (No Android Studio Required)

You do **not** need Android Studio installed locally to build the Android `.apk`:

1. Push your branch (`aniruddh-dev`, `dev`, or `main`) to GitHub.
2. Open the **Actions** tab in your GitHub repository (`https://github.com/aniruddharao1973-pixel/CashCue/actions`).
3. Select the latest **CashCue Android APK Build** workflow run.
4. Once complete, download the **`CashCue-Android-Debug-APK`** artifact to get `app-debug.apk` and install it on your Android phone.
5. On Android, open **CashCue → Settings → Notification Access Permission → Grant Permission** and set the **Backend API URL** to your running server (e.g., `http://<your-pc-ip>:5000/api/`).

---

## Branch Workflow
- `main` — Stable application code
- `dev` — Integrated development code
- `aniruddh-dev` — Individual development branch
