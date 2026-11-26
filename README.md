# CashCue — Payment Tracking & Notifications Application (V1.0)

CashCue automatically detects bank and payment notifications on Android, extracts debit/credit transaction details, ignores non-transaction alerts (OTPs, offers, failed payments, collect requests), and synchronizes records across the React web application and Android mobile app using a shared Node.js + Express REST API and PostgreSQL (`payment_tracker`) database.

## Project Structure

```text
CashCue/
├── backend/       # Node.js + Express.js REST API + PostgreSQL schema & tests
├── frontend/      # React.js (Vite) web application
├── android/       # Kotlin + Jetpack Compose Android app with NotificationListenerService
└── .github/
    └── workflows/ # GitHub Actions CI/CD (Backend, Frontend, and Android APK)
```

## Branches

- `main` — Stable application code
- `dev` — Integrated development code
- `aniruddh-dev` — Individual development branch

## Running Locally (Web + API)

### 1. Backend (`backend/`)
Ensure PostgreSQL is running with database `payment_tracker`.
Configure `backend/.env` (see `backend/.env.example`):

```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npm run seed
npm test
npm start
```

The API runs on `http://localhost:5000`.

### 2. Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev
```

The web app runs on `http://localhost:5173` and proxies `/api` to `http://localhost:5000`.

## Building the Android APK Without Android Studio

You do **not** need Android Studio installed locally to build the Android APK:

1. Push your branch (`git push origin aniruddh-dev`) to GitHub.
2. Open the **Actions** tab in your GitHub repository.
3. Click the latest **CashCue Android APK Build** workflow run.
4. Download the **CashCue-Android-Debug-APK** artifact (`app-debug.apk`) and install it on your Android device.
5. In the app's Login or Settings screen, set the Backend API URL to your running Express server (for example `http://<your-pc-lan-ip>:5000/api/` on a physical phone on the same Wi-Fi, or `http://10.0.2.2:5000/api/` on an emulator) and grant **Notification Access** permission in Settings.
