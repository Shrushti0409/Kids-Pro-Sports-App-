# Mobile Server Configuration

## Canonical services and ports

| Service | Address / port | Purpose |
|---|---|---|
| Canonical Laravel website backend | `0.0.0.0:8000` on the development computer | All mobile business API requests; URL prefix `/api/v1` |
| Expo / Metro | `0.0.0.0:8080` on the development computer | JavaScript bundle and development tooling only |
| Canonical MySQL | `127.0.0.1:3307` on the backend computer | Laravel's private database connection; never accessed by the mobile app |
| Website Vite | `5173` | Website development frontend only |

Port `8001` is not a mobile API port. The optional `backend/` directory is retained for compatibility, but it is not the mobile app's source of business data and must not occupy port 8000 while the canonical website backend is in use.

## Backend and database

The canonical backend is `C:\Users\coose\Desktop\Kids Pro Sports\Sport_project`. Its existing `.env` owns the MySQL configuration:

```dotenv
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3307
DB_DATABASE=kids_pro_sports_academy
```

Use the credentials already configured there; do not copy credentials into the mobile app, change the database, or run migrations to make mobile connectivity work. Laravel connects locally to MySQL. A phone connects only to Laravel on port 8000.

Manual startup in separate PowerShell terminals:

```powershell
Set-Location 'C:\Users\coose\Desktop\Kids Pro Sports\Sport_project'
php artisan serve --host 0.0.0.0 --port 8000
```

```powershell
Set-Location 'C:\xampp\htdocs\Sport app\sport_app\mobile'
npm install
npm run start
```

The root `start-mobile.ps1` validates the Expo configuration, canonical route, MySQL connectivity and port ownership before starting services. It refuses to kill an unverified process or silently choose another port. `-ClearCache` is available only when there is a diagnosed Metro cache problem:

```powershell
Set-Location 'C:\xampp\htdocs\Sport app\sport_app'
.\start-mobile.ps1
# Only when troubleshooting a diagnosed cache issue:
.\start-mobile.ps1 -ClearCache
```

Use `.\check-mobile-health.ps1` for read-only checks and `.\stop-mobile.ps1` to stop only verified processes recorded by the start script.

## API host selection

`mobile/.env.example` keeps `EXPO_PUBLIC_API_MODE=web` and leaves `EXPO_PUBLIC_API_BASE_URL` empty for development auto-resolution:

| Runtime | API origin |
|---|---|
| Physical Android device | Current Expo LAN host on port 8000 |
| Android emulator | `http://10.0.2.2:8000` |
| Web on the development computer | `http://localhost:8000` |
| iOS simulator | `http://localhost:8000` |

All API paths are under `/api/v1`. The resolver normalizes an optional `/api/v1` suffix on an override and rejects unsupported paths, invalid development ports, missing hosts, and loopback on a physical Android device.

For a physical-device override, use the computer's current LAN IPv4 address, not a remembered sample:

```dotenv
EXPO_PUBLIC_API_BASE_URL=http://<CURRENT-COMPUTER-LAN-IP>:8000
EXPO_PUBLIC_API_MODE=web
```

The port is fixed at 8000 for development. Do not place passwords, API tokens, database credentials, or other secrets in `EXPO_PUBLIC_*` values. Production builds must use the organization's stable HTTPS API origin; no production URL is configured here.

## Safe network exposure

The Laravel development server must bind to `0.0.0.0:8000` for phone access. Allow inbound TCP 8000 and 8080 only on the trusted private network/local subnet if Windows Firewall requires it. Do not disable the firewall, expose these development services to public networks, or open MySQL ports 3306/3307 to the phone.
