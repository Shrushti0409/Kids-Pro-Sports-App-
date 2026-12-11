# Android Network Guide

## API server is not the Expo server

- **Laravel API, TCP 8000:** business data, authentication, and all `/api/v1` requests.
- **Expo / Metro, TCP 8080:** delivers the JavaScript bundle to Expo Go during development.
- **MySQL, TCP 3307:** backend-only connection on the computer; Android must never connect to it.

Expo being reachable does not prove the API is reachable, and vice versa.

## Physical Android phone

1. Connect the phone and development computer to the same trusted Wi-Fi/LAN; avoid guest Wi-Fi or client-isolated networks.
2. Start the canonical website backend from its project directory with `php artisan serve --host 0.0.0.0 --port 8000`.
3. Start Expo in LAN mode on port 8080 with `npm run start` from `mobile\` (or use the root `start-mobile.ps1`).
4. Scan the current Expo QR code in Expo Go. The mobile app resolves the API host from Expo's development host information; do not hardcode a DHCP address in source code.
5. If required, permit inbound TCP 8000 and 8080 on the private profile/local subnet only.
6. Confirm the API independently with `.\check-mobile-health.ps1` on the computer. A phone test additionally requires opening/reloading the app on that phone.

If automatic API host resolution is unavailable, set `EXPO_PUBLIC_API_BASE_URL` in `mobile\.env` to `http://<CURRENT-COMPUTER-LAN-IP>:8000`, then restart Expo. Obtain the current address from Windows network settings or `Get-NetIPAddress`; do not reuse an old IP from an error message. A physical phone must not use `localhost`, since that refers to the phone itself.

## Android emulator

The emulator reaches the development computer through Android's host mapping:

```dotenv
EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:8000
EXPO_PUBLIC_API_MODE=web
```

Metro is a separate connection. Use Expo's LAN/development tooling for the JS bundle, and verify API access to `10.0.2.2:8000` independently. Do not substitute `10.0.2.2` as the backend bind address; Laravel still binds on the computer to `0.0.0.0:8000`.

## Web and local simulator

Web running on the development computer and the iOS simulator use `http://localhost:8000` in development. CORS applies to web requests; Android native requests are not governed by browser CORS. Keep the existing canonical backend CORS configuration intact and investigate its actual response headers before changing it.

## Data path

```text
Android app -> Laravel website API :8000 -> MySQL 127.0.0.1:3307
Android app -> Expo/Metro :8080 (development bundle only)
```

There is no direct phone-to-MySQL connection and no mobile-owned canonical database.
