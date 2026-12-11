# Architecture

## Mobile client

The app uses React Native with JavaScript and Expo Router. Shared UI, theme, and API code live under `mobile/src/components/`, `mobile/src/theme/`, and `mobile/src/services/`. The API root and mode are configured by `EXPO_PUBLIC_API_BASE_URL` and `EXPO_PUBLIC_API_MODE`; Sanctum bearer tokens are stored with Expo SecureStore.

## Primary data source

The configured mobile mode is `web`. Requests go to the existing website Laravel API in `C:\Users\coose\Desktop\Kids Pro Sports\Sport_project`, which connects to the primary MySQL database `kids_pro_sports_academy`. The Expo app never connects to MySQL directly. The separate SQLite-backed Laravel API under `backend/` is retained for compatibility but is not the mobile app's configured source.

Mobile API routes reuse the website's coach dashboard, attendance, assessments, training schedules, diet plans, feedback, tournaments, and notification routes. Website-native student primary keys and batch relationships are authoritative. Additional coach-scoped student-profile and promotion-history routes and Sanctum token login/logout/recovery were added to the website backend. Details and field limitations are in `WEBSITE_INTEGRATION_GUIDE.md`.

## Capability limits

The mobile app currently reads most business modules; attendance is the primary mobile write workflow. Website-owned management and approval workflows remain in the website UI/API where the mobile app has no corresponding form. No SQLite records were copied or migrated.

## Data and privacy boundary

Authentication and record scope must be enforced by the website API, not only hidden in navigation. Student, parent, credential, and health data must not be stored in public app configuration or logged.
