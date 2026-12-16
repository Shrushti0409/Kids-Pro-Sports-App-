# Kids Pro Sports Academy - Project Context

This is the single, current orientation document for the existing Kids Pro Sports application. It describes the mobile client, canonical Laravel backend, shared database, authentication boundaries, major workflows, run configuration, verification status, and known gaps. It is intended to give a developer or AI assistant useful project context without exposing credentials.

> **Source of truth:** Mobile business requests use the canonical Laravel project at `C:\Users\coose\Desktop\Kids Pro Sports\Sport_project`, which connects to the academy's MySQL database. The Expo app never connects to MySQL directly. `backend/` in this repository is an unused compatibility/legacy backend and is not the mobile app's business API.

## Project at a glance

| Area | Current project |
|---|---|
| Mobile app | `C:\xampp\htdocs\Sport app\sport_app\mobile` |
| Mobile framework | React Native, JavaScript, Expo SDK 58, Expo Router |
| Canonical backend | `C:\Users\coose\Desktop\Kids Pro Sports\Sport_project` |
| Backend framework | Laravel 13, PHP `^8.3` (the current development machine has PHP 8.5) |
| Authentication | Laravel Sanctum bearer tokens for mobile |
| Canonical business database | MySQL, database `kids_pro_sports_academy`, host `127.0.0.1`, port `3307` |
| Mobile API origin in local development | Port `8000`, API prefix `/api/v1` |
| Expo / Metro | Port `8080`; serves the JavaScript bundle, not business data |
| Mobile application roles | **Coach and Parent only** |
| Mobile visual system | Light-first: navy `#092653`, blue `#1769D2`, ice `#EAF3FF`, gold `#FFC928`; persisted dark mode remains available |
| Administrative roles | Continue to use the website; do not enable them in mobile login |
| Student records | Existing academy records remain. Parent/Coach views may display them; a student is not a mobile login role. |

This guide is a project map, not a substitute for source code, environment-specific configuration, or tests. It deliberately omits passwords, API keys, Sanctum tokens, and other secrets.

## Repository map

```text
sport_app/
+-- mobile/                         Expo React Native app (JavaScript)
|   +-- src/app/                    Expo Router pages and layouts
|   |   +-- (tabs)/                 Coach/Parent tabs and dashboards
|   |   +-- diet-plans.js           Unified Diet Plans workspace
|   |   +-- module/[slug].js        Existing academy modules
|   |   +-- student/[id].js         Student record view reached by Coach/Parent
|   |   +-- login.js                Coach/Parent sign-in
|   +-- src/services/api.js         Shared API client and endpoint functions
|   +-- src/services/apiConfigResolver.js
|   +-- src/components/             Shared UI, notifications, feedback, documents
|   +-- src/theme/                  Theme context and palettes
|   +-- tests/apiConfigResolver.test.cjs
|   +-- .env.example                Public mobile API configuration template
+-- backend/                        Legacy/compatibility backend; not canonical
+-- docs/                           Supporting technical notes and historical audits
+-- start-mobile.ps1                Starts/checks the configured development services
+-- stop-mobile.ps1                 Stops only processes recorded by the helper
+-- check-mobile-health.ps1         Read-only local health checks
```

Canonical Laravel project:

```text
Sport_project/
+-- app/
|   +-- Http/Controllers/Api/V1/     Versioned API controllers
|   +-- Models/                      Eloquent models and relationships
|   +-- Services/                    Shared backend services, including notifications
+-- routes/api.php                   API route and role-middleware declarations
+-- database/migrations/             Canonical schema history
+-- tests/Feature/                   Laravel feature and authorization tests
+-- .env                             Private backend configuration; never upload/share
+-- composer.json                    PHP/Laravel dependency constraints
```

## System architecture

```text
Expo Go / Android / iOS / Web
        | HTTPS in production; local HTTP on trusted development network
        | Sanctum bearer token + JSON
        v
Canonical Laravel API (Sport_project, /api/v1, local development port 8000)
        | Laravel models, policies/role checks, validation, transactions
        v
Shared academy MySQL database (kids_pro_sports_academy, local port 3307)
```

- The website, mobile app, and academy users share the canonical backend and business records.
- `mobile/src/services/api.js` is the mobile app's central client. Do not add a competing API client or database connection.
- `mobile/src/services/apiConfigResolver.js` resolves the host for Android devices, Android emulator, web, and iOS simulator.
- Development defaults to `EXPO_PUBLIC_API_MODE=web`. An empty API URL is resolved from the Expo host for a physical device, `10.0.2.2` for Android emulator, and `localhost` for web/iOS simulator. A production app needs a stable HTTPS URL.
- Mobile `EXPO_PUBLIC_*` values are public. Never put MySQL credentials, backend secrets, or bearer tokens in them.
- `backend/` may have a SQLite development configuration and different routes. It is not a failover API for the mobile app. Do not run its migrations against the shared academy database.

## Authentication, roles, and authorization

### Mobile sign-in policy

Only these account types may sign in to the mobile application:

1. **Coach** - sees their authorized batches, students, attendance, and permitted academy tools.
2. **Parent** - sees only the student or students linked to their parent account.

There is no standalone Athlete/Student mobile login or student dashboard route. Student data is not deleted or disabled: it remains in the shared database, and linked student information is presented through an authorized Parent or Coach view.

Website-only roles such as Super Admin, Admin, Sports In-charge, and Enquiry Executive retain their website access. Hiding or showing a mobile screen is never the authorization boundary: Laravel routes and controllers must enforce the role, branch, batch, and parent-child relationship for every protected request.

Mobile authentication uses the existing website accounts and Sanctum:

- `POST /api/v1/mobile/login`
- `POST /api/v1/mobile/logout`
- `POST /api/v1/mobile/forgot-password`
- `GET /api/v1/me`
- `PUT /api/v1/me/password`

Tokens are stored using Expo SecureStore on native devices. Do not log passwords or tokens. A `401` clears the expired mobile session; a temporary connectivity error should not be treated as a failed password or used to disable authentication.

### Parent/Coach student access

- Parent dashboard: `GET /api/v1/portal/parent/dashboard`
- Parent-specific child: `GET /api/v1/portal/parent/children/{student}`
- Coach dashboard: `GET /api/v1/portal/coach/dashboard`
- Coach-specific student profile: `GET /api/v1/portal/coach/students/{student}`
- Student report card (Parent/website-authorized student role as permitted by the API): `GET /api/v1/students/{student}/report-card`

Parents can select among the children returned by their own parent dashboard. The specific child endpoint and related history APIs must scope the requested student through that parent's existing `parent_students` relationship; never trust a client-supplied student ID by itself. Coaches are restricted to their existing assigned batches and roster.

## Data model and ownership

The canonical website schema is authoritative. Reuse its relationships; do not create duplicate Users, Students, Parents, Coaches, Batches, or Attendance tables.

| Information | Main existing source |
|---|---|
| Accounts and roles | `users` |
| Parent-to-child relationship | `parent_students` / `User::children()` |
| Student profile | `students` (`students.user_id` remains an existing student-account association, not a mobile login permission) |
| Sports, branches, courses | `sports`, `branches`, `courses` |
| Batch membership / coach assignment | `batches`, `batch_students`, `batch_coaches` |
| Attendance | `attendances`, attendance leave/session records |
| Performance and promotions | `student_assessments`, physical measurement history, `promotion_requests`, `promotion_rules` |
| Training schedules and occurrences | `training_schedules`, `training_session_occurrences`, occurrence history |
| Diet plans and revisions | `diet_plans`, `diet_plan_revisions` |
| Persistent Parent/Coach messages | `parent_feedback`, `parent_feedback_messages` |
| Tournaments and participation | `tournaments`, `tournament_participants` |
| Fees/payments/receipts | Existing fee, payment, installment, transaction, and receipt records |
| In-app notifications | Laravel `notifications`; recipient ownership is enforced by the authenticated user relationship |
| Structured plan extensions | `academy_food_items`, `academy_exercises`, `plan_assignments`, `diet_plan_logs`, `training_plan_logs`, plus plan metadata on existing plan tables |

The additive migration `2026_12_16_000003_add_structured_plan_workflows` was applied to the canonical MySQL database. It extends existing diet/training tables and adds structured plan, library, assignment, and completion-log storage; it does not create duplicate student, coach, parent, batch, or attendance sources. The migration does not seed food composition data. Incomplete or unverified food records must remain visibly incomplete rather than being used to invent totals.

The real student schema does not guarantee every field requested by product concepts. Height and weight come from recorded physical measurements where present; position/category, allergy/preferences, photo, and other profile information may be absent from specific real records. The UI should show an unavailable/blank value rather than infer one.

Tests use the backend's isolated test configuration (typically in-memory SQLite). Those temporary test records are not production data and do not appear in phpMyAdmin. The app itself uses the canonical Laravel backend configured for MySQL, not test SQLite.

## Current mobile capabilities and status

"Implemented" below means code/UI and an API connection exist; it does not claim that every academy policy, record type, device, or live user journey has been accepted.

### Coach

- Coach dashboard consumes the canonical assigned-batch API, including assigned students, today's attendance counts, scheduled/completed classes, pending attendance, diet/training counts, recent attendance, and next session when data exists.
- Batches screen shows assigned batches and roster previews and provides attendance/session/profile entry points.
- Coach can use existing attendance, assessment, promotion, training, diet, tournament, feedback, and notification API workflows subject to server authorization.
- A unified **Diet Plans** main module contains overview, diet builder, diet plan list, training builder, training plan list, and a read-only food/exercise library view.
- The diet builder supports categories, batch/athlete selection, saved draft/edit, multiple meal and food rows, a live nutrition preview, preferences and guidance fields. It sums entered nutrient fields; those figures are user/catalog inputs, not verified against an external food-composition source.
- Training plan data supports category, schedule, multiple sessions, exercise instructions, sets, repetitions, duration, rest, and RPE fields. Existing schedule/occurrence records remain the schedule source.
- Server endpoints support submit/review/approve/reject/publish/assign actions for structured plans. Coach/admin authorization is enforced in Laravel. Diet plan edits preserve existing revision history.
- Shared food and exercise records are currently read in the app. Library CRUD/verification workflows and complete reusable template/recommendation/review screens remain incomplete.

### Parent

- Parent dashboard obtains only linked children from the existing parent dashboard endpoint and supports choosing among multiple linked children.
- Student details display available personal/sports/branch/batch/course-level/diet fields, physical measurements, attendance/performance/promotion summaries, diet/training records, fees, certificates, tournaments, and feedback when the backend returns them.
- Parent can view training schedules, diet guidance, notifications, attendance, and communication through existing authorized APIs.
- Parent feedback threads persist in the canonical database. Parent promotion consent remains limited to the linked child and applicable workflow status.
- Not every requested field is present on every student record, and not every finance, tournament, plan, or history action has a fully developed dedicated mobile screen.

### Student records

- Students are academy records, not mobile identities.
- Coaches and linked parents may open a student record through authorized screens.
- No student login selector, student dashboard, or standalone student navigation is part of the current mobile app.
- Existing website student records and website/API capabilities are retained; removing mobile student login does not remove or deactivate those records.

### Mobile navigation and More

- The Parent and Coach tab bar uses a dedicated **More** directory; communication and feedback remain supporting modules inside it rather than primary tabs.
- More links to existing module routes only. Parent-only student records are loaded from the authenticated parent's linked-child dashboard, and student-scoped module links pass the selected linked student's ID to the existing module screen.
- The Parent More directory offers a linked-student selector when multiple children are returned. The existing Parent student-profile tab and Coach workflow tabs remain in place.

### Notifications

- The mobile app can show notification history, open notification details/links, mark one notification read, and mark all read.
- **Notifications cannot be deleted from the mobile UI or mobile API route.** The delete route and delete action were removed. No notification records were purged.
- Notification history is scoped to the authenticated recipient. In-app read-state is supported; push delivery depends on device/EAS/provider configuration and still needs real-device validation.

## API route groups (orientation)

The exact routes and middleware live in `Sport_project/routes/api.php`; controllers and validation are authoritative. Common groups include:

| Use | Route examples |
|---|---|
| Login/session | `/api/v1/mobile/login`, `/mobile/logout`, `/mobile/forgot-password`, `/me` |
| Coach and parent portals | `/api/v1/portal/coach/*`, `/api/v1/portal/parent/*` |
| Attendance | `/api/v1/portal/coach/attendance*`, `/api/v1/attendance/leave-requests*` |
| Student profile/history | `/api/v1/portal/coach/students/{student}`, `/api/v1/portal/parent/children/{student}`, `/api/v1/students/{student}/report-card` |
| Assessments / promotions | `/api/v1/assessments`, `/api/v1/students/{student}/promotions`, `/api/v1/promotion-requests/*` |
| Diet / training | `/api/v1/diet-plans*`, `/api/v1/training-schedules*`, `/api/v1/training-session-occurrences/*` |
| Plan libraries and completion logs | `/api/v1/plan-library/foods`, `/plan-library/exercises`, plan-specific log endpoints |
| Parent communication | `/api/v1/parent-feedback*`, `/api/v1/students/{student}/parent-feedback` |
| Tournaments / fees / certificates | `/api/v1/tournaments*`, `/api/v1/fees*`, `/api/v1/certificates*` |
| Notifications | `GET /api/v1/notifications`, `POST /notifications/{id}/read`, `POST /notifications/read-all`; no delete endpoint |

Route existence alone does not mean a mobile workflow is complete. Confirm role middleware, resource-level checks, request validation, transaction/history behavior, and relevant feature tests before extending an endpoint.

## Local development

Run the canonical backend and Expo app in separate PowerShell terminals:

```powershell
Set-Location 'C:\Users\coose\Desktop\Kids Pro Sports\Sport_project'
php artisan serve --host 0.0.0.0 --port 8000
```

```powershell
Set-Location 'C:\xampp\htdocs\Sport app\sport_app\mobile'
npm install
npm run start
```

From the repository root, helper scripts are available:

```powershell
.\start-mobile.ps1
.\check-mobile-health.ps1
.\stop-mobile.ps1
```

The backend's private `.env` already owns its MySQL credentials. Do not copy or upload that file. For local phpMyAdmin, select `kids_pro_sports_academy` on the MySQL server at port `3307`; credentials should come from the local trusted environment, never this guide. A phone talks to Laravel on port `8000`, never directly to MySQL port `3307`.

For Android device testing, put the phone and development computer on the same trusted Wi-Fi. Laravel must listen on `0.0.0.0:8000`; allow local/private inbound TCP only as required. Do not disable the firewall, expose a development server publicly, or open MySQL to phones.

## Validation commands

From the mobile folder:

```powershell
npm run lint
npm run test:api-config
npx expo export --platform web
```

From the canonical backend:

```powershell
php artisan route:list --path=api/v1/mobile
php artisan route:list --path=notifications
php artisan migrate:status
php artisan test tests/Feature/MobileIntegrationTest.php
php vendor/bin/pint --test
```

Feature tests should use the configured isolated test database. Never point PHPUnit at live academy data. Never use `migrate:fresh`, `migrate:refresh`, `db:wipe`, or destructive database operations on the canonical/shared database.

### Recently verified baseline

The latest role/notification implementation check recorded:

- Laravel `MobileIntegrationTest.php`: **13 tests passed, 78 assertions**.
- Mobile API URL resolver: **6 tests passed**.
- Expo lint: passed.
- Expo web export: passed.
- Notification API route listing: read/list/read-all/read only; delete route absent.
- Student portal dashboard route: absent from canonical API route list.
- A physical Android device login and real-world Coach/Parent records were not available for verification.

Re-run tests after source changes; these numbers are a recorded baseline, not a guarantee about future edits.

## Known gaps and limits

- A real physical Android login and full real-data Coach/Parent flow have not been verified in this environment.
- Parent/Coach dashboards are backed by existing records, but some requested athlete profile attributes may not exist in current records/schema. Do not fabricate values or silently introduce duplicate profile storage.
- The current Diet Plans workspace and plan persistence are an incremental foundation, not a finished production nutrition ERP. The verified food catalog may be empty; calorie/macro totals must not imply verified food composition if a source record is missing.
- Dedicated dynamic position/category administration, food/exercise library management, reusable templates, safe recommendation engine, qualified nutrition review, complete plan version approval UX, and reports are not fully complete.
- Athlete completion log APIs/storage exist from the structured-plan migration, but the complete athlete tracking UI is not part of this Coach/Parent-only app scope.
- Parent attendance/monthly reporting, all fee receipt/payment actions, every tournament consent document, and full communications history need end-to-end UI/device acceptance.
- Push notifications, physical Android document viewing, production HTTPS deployment, and website/mobile synchronization against approved real test records require environment-specific validation.
- Do not describe the whole requested Sports Academy Management System as complete based only on passing smoke tests or the existence of screens/routes.

## Safe extension rules

1. Work in `mobile/` and the canonical `Sport_project`; never implement business features in the unused SQLite compatibility backend.
2. Preserve existing source changes and shared records. Do not reset projects, erase student records, or destructively recreate databases.
3. Keep mobile roles to Coach/Parent; keep website administrative access intact.
4. Enforce authentication and resource scope in Laravel, not just Expo Router/UI conditions.
5. Reuse existing tables, models, routes, authentication, API client, components, and theme where they fit.
6. Add only genuinely missing schema, with reversible/guarded migrations, foreign keys, indexes, and focused tests.
7. Never invent production nutrition, profile, performance, payment, or communication data.
8. Never add notification deletion or automatic cleanup.
9. Report actual tests and device limitations; do not claim a live workflow passed unless it was exercised.

## Supporting documentation

This file is the current upload-ready project summary. Additional docs under `docs/` contain deeper or historical detail, and some may describe older implementation snapshots. When statements conflict, prefer current source, tests, and this guide's explicit current role policy; update this file when architecture or verified behavior changes.
