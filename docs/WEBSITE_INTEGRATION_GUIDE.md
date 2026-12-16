# Website integration guide

The canonical website backend is `C:\Users\coose\Desktop\Kids Pro Sports\Sport_project` (Laravel 13, PHP 8.5). Its configured primary database is MySQL `kids_pro_sports_academy` at `127.0.0.1:3307`. Mobile requests go through that backend; the Expo app must never connect to MySQL directly.

## Verified architecture and schema findings

- Website `users` and roles are authoritative. The mobile app permits coach and parent accounts plus active student accounts linked through `students.user_id`, using existing website email/mobile-number credentials and a Sanctum bearer token. Tokens expire after 30 days and can be revoked on logout. Unlinked student accounts and other staff roles cannot sign in to the mobile app; website session login remains unchanged.
- Website `batches`, `students`, `batch_students`, `batch_coaches`, and `attendances` are used for roster and attendance. Website student IDs are primary keys; the website has no `students.student_id` business-code column, so the app displays the ID as the fallback identifier.
- Website assessments use `student_assessments`; promotion history uses `promotion_requests`; training uses `training_schedules`; diet plans, parent feedback, tournaments, and notifications use the website's existing endpoints and tables.
- Coach dashboard data is reused to derive assigned batches and a deduplicated student roster. A coach-scoped student profile and promotion-history endpoint were added because no equivalent coach routes existed.
- The mobile SQLite schema is not compatible as a database replacement. Examples include its standalone `student_id`/`branch_name`/`course_name` fields versus website foreign keys and normalized `batch_students` relationships. No SQLite data was copied.
- Before integration, the live MySQL schema had 54 application tables created by website migrations and 17 additional application tables without matching source migrations. The integration adds a guarded source migration for the existing `mobile_personal_access_tokens` table, leaving 16 additional application tables without checked-in migrations. Those 16 were empty; the existing token table contained one row. The app does not read or revoke that existing token.
- The database reported the original 17 website migrations applied before integration. The new token migration has not been run against live MySQL; no live migration or business-data write was run. Website baseline tests before integration were 68 tests, 1,518 assertions.
- The remaining application tables without checked-in migration definitions are `assessment_results`, `assessment_scores`, `coach_visit_records`, `diet_plan_assignments`, `diet_plan_meals`, `mobile_activity_logs`, `mobile_attendance_details`, `mobile_notifications`, `mobile_tournaments`, `parent_meetings`, `performance_assessments`, `performance_criteria`, `promotion_levels`, `student_mobile_profiles`, `student_promotions`, and `training_contents`. They were not used as business sources.

## Website-to-mobile entity mapping

| Mobile SQLite entity | Website source of truth | Compatibility notes |
|---|---|---|
| `users` / account sign-in | `users` | Mobile authenticates website `coach`, `parent`, and linked `student` accounts by email or `mobile_number`. Parent accounts can view linked children; student accounts require the existing `students.user_id` relationship. Other roles remain website-only. |
| `sports` | `sports` | The website's IDs and records are authoritative. |
| `branches` / `branch_name` | `branches` and `branch_id` | Mobile stores branch names on local records; website records use foreign keys and branch authorization. |
| `students` | `students` | Mobile has a unique `student_id`, `branch_name`, `course_name`, and `course_level`. Website uses numeric primary keys, `branch_id`, `sport_id`, parent/contact fields, and status; there is no business-code `student_id`. The app shows the website ID as its fallback. |
| `batches` | `batches` | Website requires `branch_id`, `sport_id`, and `course_id`, and uses `batch_students` and `batch_coaches`. Mobile stores branch/course labels instead of these website relationships. |
| `attendances` | `attendances` | Both use student/batch/date/status, but mobile includes arrival/absence/coach detail fields; website uses `marked_by` and `remarks`, and supports `late`. The mobile screen currently submits only status. |
| `performance_assessments` / `performance_marks` | `student_assessments` | Mobile stores separate marks and a simple overall score; website stores weighted JSON `scores`, totals, course/batch, and coach. These are not interchangeable. The live `performance_assessments` table is an empty untracked table and is not used. |
| `student_promotions` / `promotion_criteria` | `promotion_requests` / `promotion_rules` | Mobile stores level strings; website links from/to courses and tracks coach/parent/admin decisions. Mobile displays website promotion history only. |
| `training_contents` | `training_schedules` for the current screen | Mobile's media/content entity has no matching checked-in website API. The mobile UI was aligned to schedules. An empty live `training_contents` table exists without a source migration and is not used. |
| `diet_plans` / `diet_meals` / `diet_assignments` | Website `diet_plans` and its existing API | Both have a table named `diet_plans`, but the column and assignment models differ: mobile uses separate meal/assignment tables; website associates plans with a batch/student and uses website validation/history. |
| `parent_feedback` | Website `parent_feedback` | Mobile fields such as `category`, `rating`, and `coach_response` differ from website `user_id`, `message`, `response`, and `feedback_at`. Mobile currently reads the website response only. |
| `parent_meeting_notes` | No verified website API/table mapping | The live `parent_meetings` table is empty and has no matching checked-in migration. No integration was made against it. |
| `tournaments` / participants / achievements | Website `tournaments`, `tournament_participants`, and `certificates` | Mobile uses different date/level/result fields and separate achievement tables. The current mobile tournament page reads website events only; it does not manage participants or achievements. |
| `coach_notifications` | Website Laravel `notifications` | Website notifications are recipient-scoped framework notifications. The live `mobile_notifications` table is empty and not used. |

## Mobile configuration and run commands

The current `mobile/.env` selects web mode. In Expo development, leave `EXPO_PUBLIC_API_BASE_URL` empty; the app derives the current Expo LAN host and connects to the canonical API on port 8000, so a DHCP address change does not require editing the file. Android emulators use `10.0.2.2:8000`; same-computer web and iOS simulators use `localhost:8000`. The website integration requires the canonical website backend at `C:\Users\coose\Desktop\Kids Pro Sports\Sport_project`. Do not use the optional legacy backend in this workspace: it has different `/api/v1/auth/*` routes and does not provide the website's mobile and portal APIs.

```powershell
# Website backend
Set-Location 'C:\Users\coose\Desktop\Kids Pro Sports\Sport_project'
php artisan serve --host 0.0.0.0 --port 8000

# Expo app, in a second terminal
Set-Location 'C:\xampp\htdocs\Sport app\sport_app\mobile'
npm run start
```

Port 8000 must serve this canonical backend, not `backend\` in this workspace. Check the owning process before resolving a port conflict; do not kill processes by name. Confirm the canonical routes with `php artisan route:list --path=api/v1/mobile`; it must list `POST api/v1/mobile/login`. Both devices must be on the same Wi-Fi. Restrict inbound Windows Firewall access for TCP ports 8000 (website API) and 8080 (Metro) to the private profile/local subnet. Do not change the website database configuration or run migrations to enable mobile connectivity.

For `NoRouteToHostException` or “Host unreachable”, do not hardcode an old IP: the development app derives the host from Expo's LAN address. Restart Expo with `npm run start`, reload the app, and verify the address is the computer's current LAN IPv4 address. A refused connection means Laravel is not listening on port 8000; a timeout usually means the Windows Firewall or Wi-Fi client isolation is blocking the phone. If needed, create a one-time firewall rule from elevated PowerShell, restricted to the private profile and local subnet:

```powershell
New-NetFirewallRule -DisplayName 'Kids Pro Academy API (TCP 8000)' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8000 -Profile Private -RemoteAddress LocalSubnet
```

Do not disable Windows Firewall or expose the development server to public networks.

`php artisan serve` is a development server, not a production service. It stops when its owning terminal/process is stopped, including Ctrl+C, Windows restart, or a temporary development process ending. Keep the website backend running while testing the app; starting Expo alone does not start Laravel. For persistent shared or production use, deploy the canonical website project behind its configured web server (for example, Apache/Nginx with PHP-FPM or the project's managed Windows hosting service) using HTTPS; do not make a local development server internet-facing. If Laravel was started after the app already launched, reload the app so startup session verification runs again.

## Existing and added APIs

| Mobile function | Website API |
|---|---|
| Sign in / sign out / recovery | `POST /api/v1/mobile/login`, `/mobile/logout`, `/mobile/forgot-password` |
| Dashboard / assigned batches / roster | `GET /api/v1/portal/coach/dashboard` |
| Student profile | `GET /api/v1/portal/coach/students/{student}` |
| Attendance roster / save | Existing `GET` and `POST /api/v1/portal/coach/attendance...` |
| Performance / promotions | Existing `GET /api/v1/assessments`; added `GET /api/v1/portal/coach/promotions` |
| Training, diet, feedback, tournaments, notifications | Existing `/api/v1/training-schedules`, `/diet-plans`, `/parent-feedback`, `/tournaments`, `/notifications` |

Authorization is enforced by Sanctum and the website's coach role/batch scoping. The newly added token-table migration creates the table only when absent and intentionally does not drop it on rollback, to protect tokens in the already-provisioned live table.

## Expanded mobile panels

- Coach, parent, and linked-student login use existing website user accounts. The mobile login endpoint verifies the student profile relationship; the client’s role-based navigation is not an authorization boundary.
- The parent dashboard and linked-child views reuse `/portal/parent/dashboard` and `/portal/parent/children/{student}`. Student access reuses `/portal/student/dashboard`; these existing APIs enforce linked parent-child and student-profile access.
- Parent views display linked students' attendance, assessments, promotion history, training schedules, diet plans, fee summaries, and certificates. Parents can submit feedback; only a linked parent can make the parent-approval decision on a pending promotion.
- Coaches can enter assessments and submit promotion review requests using existing endpoints. The server calculates the configured criteria and approval status; mobile does not auto-promote a student. Existing coach APIs are also used for diet guidance, text-only training content, tournament creation/participant assignment, feedback responses, and attendance.
- No migration or live data write was run as part of this enhancement. The current website `students` schema does not contain all requested height/weight, dietary, sports-history, photo, emergency-contact, and document fields. The app does not collect unsupported fields into unstructured notes or create a parallel student record.
- The existing communication media API stores files on the public disk and returns public URLs. Mobile media upload is therefore intentionally not enabled for child photos, medical documents, or private training media. A private, authenticated media design is needed first.
- The existing `parent_feedback` schema supports a message and response but not the requested rating/category workflow. The current mobile form submits a message only.
- Online payment initiation/receipt downloads, report generation, notifications read-state actions, and several tournament result/achievement workflows are not complete in the mobile UI.
- Data refresh currently occurs when screens load or users refresh the dashboard; push notifications or continuous realtime synchronization have not been implemented.

## Remaining verification and feature limits

- Website feature suite passed: 74 tests, 1,548 assertions. Legacy mobile backend suite passed: 6 tests, 16 assertions. Expo lint and Android bundle export passed.
- Verify phone connectivity and login with an authorized real coach account; that cannot be established from a code-only test.
- Existing live `mobile_*` and other unmigrated tables need a separate provenance review before any migration, cleanup, or data use.
- Configure mail delivery before relying on password reset; recovery accepts an account email or mobile number mapped to a registered email.
