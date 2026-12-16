# Mobile API Integration

## Source of business data

The Expo app uses the canonical Laravel website backend at `C:\Users\coose\Desktop\Kids Pro Sports\Sport_project`. Its API base is the selected host on port 8000; the mobile service layer prefixes business requests with `/api/v1`. Laravel uses the website's configured MySQL database at `127.0.0.1:3307`, database `kids_pro_sports_academy`.

The app does not connect to MySQL, SQLite is not the production data source, and the optional `backend/` API is not a fallback. Avoid creating parallel endpoints or records. Use the existing website routes and server-side authorization.

## Configuration and request handling

- `mobile/src/services/apiConfigResolver.js` resolves the API origin for physical Android, Android emulator, web, and iOS simulator development.
- `EXPO_PUBLIC_API_BASE_URL` is an explicit override. For local development, HTTP overrides must use port 8000; physical Android rejects loopback addresses. Production requires an explicit HTTPS URL.
- API paths are normalized so a base URL ending in `/api/v1` does not produce a duplicate prefix.
- `mobile/src/services/api.js` is the centralized client. It applies the configured request timeout, JSON parsing and user-facing network errors.
- Automatic retry is limited to safe GET/HEAD requests on transient failures. Write requests are not retried automatically.
- Identical in-flight safe reads and identical non-authentication POST requests are coalesced. Login and password-reset requests are excluded.
- HTTP 401 clears the saved session token. Credentials and bearer tokens must not be logged.
- The app uses Expo SecureStore for the Sanctum token; never store database credentials in the client.

## Existing authenticated functionality

The mobile login flow supports existing **coach and parent** accounts and active **student** accounts linked through `students.user_id`. Student access uses the existing `/api/v1/portal/student/dashboard` endpoint and is refused when the account has no linked student profile. Login, logout, password recovery, `/api/v1/me`, dashboards, and role-scoped portal data use the canonical API. Existing API integrations include student/parent/coach data, attendance, assessments/performance, training, diet, tournaments, fees summaries, notifications, and public academy information. Individual screens/features still have product gaps; seeing a route or screen does not prove a complete end-to-end workflow.

Current scope limitations:

- Administrator and other management roles remain website-only. Student mobile login requires an active `student` account linked to the existing student profile; no separate athlete identity or table is created.
- The mobile app does not implement a payment-writing flow. Coach fee totals are taken from the authorized coach dashboard summary; the admin-only global payments endpoint is not used by coaches.
- Not every profile field is editable from mobile. The app preserves existing server authorization and does not invent API routes or payloads.
- Real-account login, cross-platform writes, payment behavior, and live role checks have not been tested with production credentials or business records.

For live endpoint changes, inspect `routes/api.php` and the relevant controller in the canonical backend first. Keep validation, role checks, and business rules on the server. Do not test by creating unnecessary production records.

## Verification performed

The API URL resolver tests cover physical Android host derivation, emulator mapping, web/iOS simulator mapping, prefix normalization, invalid overrides, and missing host information. The Expo lint command is `npm run lint`; API resolver tests are `npm run test:api-config`. Root health checks also probe the public sports endpoint, anonymous `/api/v1/me` authorization, Metro, Expo config, and Laravel's configured MySQL connection without printing credentials.

These static and safe local checks do not replace testing with authorized accounts, a real Android device, or reversible test records in an approved test environment.
