# RetailMind AI — Mobile App

> **Status:** Step 2 (Mobile App Base and UI System) implemented with Expo SDK 58, Expo Router, Redux Toolkit, Axios, React Hook Form, Zod, Reanimated, and Expo SecureStore.

## Prerequisites

- **Node.js** `>= 22.13.0`
- **Expo Go** installed on your physical Android phone (SDK 58 compatible)
- **RetailMind API Gateway** running on port `4000` (`api-gateway/`)

## Setup (Windows PowerShell)

1. **Install dependencies:**
   ```powershell
   cd mobile-app
   npm install
   ```

2. **Create `.env` from `.env.example`:**
   ```powershell
   Copy-Item .env.example .env
   ```

3. **Set `EXPO_PUBLIC_API_URL` in `mobile-app/.env`:**
   Find your laptop's Wi-Fi IPv4 address:
   ```powershell
   Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -match 'Wi-Fi' -and $_.PrefixOrigin -ne 'WellKnown' } | Select-Object InterfaceAlias, IPAddress
   ```
   Update `mobile-app/.env` (never use `localhost` for a physical phone):
   ```env
   EXPO_PUBLIC_API_URL=http://<YOUR-LAPTOP-IP>:4000
   ```

4. **Run Expo:**
   ```powershell
   npx expo start
   ```
   Scan the QR code with **Expo Go** on your Android phone.

## Scripts

```powershell
npm start          # Start Expo dev server
npm run android    # Start Expo for Android
npm run typecheck  # TypeScript strict check
npm run lint       # ESLint check
npm test           # Jest + React Native Testing Library
```
