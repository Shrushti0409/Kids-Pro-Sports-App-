# Kids Pro Sports Academy Mobile App

> **Project reference:** See [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for the current consolidated architecture, roles, database, API, mobile/backend layout, run instructions, tested workflows, and remaining gaps. This is the recommended single file to share for project context.

Cross-platform coach and parent app for Android and iOS. The interface is built with **JavaScript**, React Native, Expo, and Expo Router. Mobile business data is served by the existing **PHP 8.3+ / Laravel 13** website backend and its **MySQL** database. A separate SQLite-backed Laravel API remains in `backend/` but is not selected by the current mobile configuration.

## What is implemented

- Shared Android/iOS mobile app with persistent dark and light themes, using the requested deep-navy, royal-blue, athletic-yellow, and white palette.
- Native public landing page and enquiry form loaded from the canonical website's public sports, branch, CMS, and enquiry APIs.
- Dashboard, student search/list, student profile, attendance entry/history, module index, login, and password-reset screens.
- SecureStore-based token/theme persistence and an API client configured through `EXPO_PUBLIC_API_BASE_URL`.
- Shared timezone-safe date/time helpers and a deduplicating notification provider, currently wired to enquiry, attendance, student feedback, and module writes.
- Coach dashboard, assigned-student search, attendance entry, assessment entry, promotion review requests, batch diet guidance, text-based batch training content, tournament creation/participant assignment, and parent-feedback responses.
- Parent dashboard with linked-child selection, attendance and progress summaries, fee/certificate views, family feedback submission, and parent promotion decisions where required by academy rules.
- Laravel API foundation with Sanctum authentication, role checks, coach/parent data scoping and parent-linked student views, development-only seed data, and feature tests.
- Data tables for performance assessments, promotion history, training content, diet plans, feedback/meetings/visits, tournaments/achievements, and notifications.

## Website integration status

The mobile app is configured to use the existing website Laravel API at `EXPO_PUBLIC_API_BASE_URL`, with `EXPO_PUBLIC_API_MODE=web`. The website MySQL database remains authoritative; the separate SQLite-backed mobile API is retained but is no longer the configured source for mobile requests. Mobile login is restricted to existing coach and parent accounts; Laravel enforces this policy and continues to authorize each API request.

The integration has not been verified on a physical phone against live user actions, and several requested workflows still need completion. In particular, the current student schema lacks the requested physical/diet profile fields and private document storage. See the [feature gap analysis](docs/FEATURE_GAP_ANALYSIS.md) and [integration guide](docs/WEBSITE_INTEGRATION_GUIDE.md) for status, mappings, limitations, and run commands.

## Project layout

```text
Kids_Pro_Sports_Mobile_App/
  mobile/    Expo React Native client (JavaScript)
  backend/   Laravel 13 API and database migrations
  docs/      Architecture, website integration, and implementation checklist
```

## Requirements

- Node.js and npm
- PHP 8.3 or newer and Composer for the backend
- MySQL 8 (recommended) or a compatible MariaDB for development
- Expo Go for a quick phone preview
- Android Studio/JDK for local Android emulator/native builds
- macOS/Xcode for local iOS simulator/native builds; cloud build can be used from other operating systems

The website's existing Laravel 13 backend was inspected with its current PHP 8.5 runtime. The optional legacy mobile backend requires PHP 8.3+; no PHP or Laravel version was changed for this integration.

## Start the mobile client

In PowerShell:

```powershell
Set-Location .\mobile
npm install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm run start
```

Install Expo Go on the phone, put the phone and computer on the same network, then scan the QR code. For a local simulator/emulator, install the platform's native development tools and run `npm run android` or `npm run ios`.

## Connect the API

The mobile app calls the canonical website Laravel API on **port 8000** under `/api/v1/` and sends Sanctum bearer tokens. In Expo development, leave `EXPO_PUBLIC_API_BASE_URL` empty: physical devices derive the current LAN host from Expo, Android emulators use `10.0.2.2`, and web/iOS simulators use `localhost`. To override, set `EXPO_PUBLIC_API_BASE_URL` in `mobile/.env`; either the origin or origin plus `/api/v1` is accepted. For production builds, configure a stable HTTPS API URL.

```text
Physical Android:       http://<COMPUTER-LAN-IP>:8000/api/v1 (Expo LAN host is detected)
Android emulator:       http://10.0.2.2:8000/api/v1
Web on this computer:   http://localhost:8000/api/v1
Expo / Metro:           port 8080 (JavaScript bundle only)
Custom API host:        http://YOUR_API_HOST:8000
Production:             https://api.example.com
```

Never put server secrets, passwords, or tokens in this public mobile configuration.

The canonical website backend connects locally to MySQL at `127.0.0.1:3307`. Mobile devices call Laravel only; never expose or connect a phone to MySQL. The optional legacy backend in `backend/` also defaults to port 8000, so it must not occupy the canonical API port when using the mobile app.

```powershell
# From the project root (starts/health-checks the canonical Laravel API and Expo)
.\start-mobile.ps1

# Stop only processes started by the project script
.\stop-mobile.ps1

# Read-only local health checks
.\check-mobile-health.ps1
```

For manual startup, run `php artisan serve --host 0.0.0.0 --port 8000` from `C:\Users\coose\Desktop\Kids Pro Sports\Sport_project`, then run `npm run start` from `mobile\`. Keep both running. Allow TCP 8000 and 8080 through Windows Firewall only on the trusted private network/local subnet. Do not disable the firewall or open MySQL ports 3306/3307 to phones.

See [server configuration](docs/MOBILE_SERVER_CONFIGURATION.md), [API integration](docs/MOBILE_API_INTEGRATION.md), [Android networking](docs/ANDROID_NETWORK_GUIDE.md), and [troubleshooting](docs/MOBILE_TROUBLESHOOTING.md).

## Optional legacy mobile backend

The app is currently in website API mode. Do not start the separate backend or use its development seed accounts for website sign-in. It is retained for compatibility and local development only. If intentionally testing that backend separately, use PHP 8.3+ and Composer from `backend/`:

```powershell
Copy-Item .env.example .env
php artisan key:generate
```

Configure its own development database in `backend/.env`, and then run:

```powershell
php artisan migrate --seed
php artisan serve --host 0.0.0.0
```

The development seeder creates `coach@kidspro.test` and `incharge@kidspro.test`, both with password `ChangeMe123!`. These accounts belong only to the separate backend and cannot authenticate against the website database. Password reset delivery requires a configured mail transport.

Never point development migrations at production or shared data. Do not run destructive migration commands on a real academy database.

## Checks completed

- Website Laravel tests: 74 tests, 1,548 assertions passed; legacy mobile backend tests: 6 tests, 16 assertions passed.
- Expo lint passed, Expo Doctor previously passed 20/20 checks, and Android bundle export passed.
- Added PHP authentication/migration code passes the targeted Pint formatting check.
- Website API and Metro respond locally; LAN requests currently time out because Windows Firewall has no phone-specific inbound rule.
- Android/iOS JavaScript bundle exports are not equivalent to installable APK/IPA builds or on-device verification.

See [the architecture](docs/ARCHITECTURE.md), [website integration guide](docs/WEBSITE_INTEGRATION_GUIDE.md), and [implementation checklist](docs/IMPLEMENTATION_CHECKLIST.md) for details and remaining work.
