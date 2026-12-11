# Mobile Feature Gap Analysis

Audit date: 2026-12-09

This audit compares the current Expo application with the requirements available in the execution prompt and with routes/controllers in the canonical website project at `C:\Users\coose\Desktop\Kids Pro Sports\Sport_project`. It is based on source and route inspection; features are not called complete just because an API route or screen exists.

## Status definitions

- **Completed and verified**: exercised by a relevant automated test or safe API probe.
- **Partially implemented**: some UI/API workflow exists, but acceptance behavior is incomplete or not verified end to end.
- **UI only**: a screen or control exists without a verified complete backend workflow.
- **API connected, incomplete**: the app calls an existing website API, but the complete user workflow is missing or unverified.
- **Backend missing**: no suitable canonical API capability was found in the inspected route inventory.
- **Not implemented**: no corresponding mobile workflow exists.
- **Blocked by external configuration**: depends on real credentials, device/network, payment/mail provider, or other configuration unavailable to this source audit.

## Connectivity verification

| Requirement | Status | Evidence and remaining work |
|---|---|---|
| Canonical backend serves port 8000 | **Completed and verified (current environment)** | The listener process command points to the canonical website project's `vendor` tree. `php artisan route:list --path=api/v1/mobile` from that project lists mobile login, logout, and forgot-password routes. |
| Mobile login route responds | **Completed and verified (route/validation only)** | `POST /api/v1/mobile/login` with an empty JSON object returns 422; invalid credentials return 401. These probes used no real credentials and did not create a token. |
| Protected API rejects anonymous access | **Completed and verified** | `GET /api/v1/me` with `Accept: application/json` and no token returns 401. |
| Token creation, role scope, logout/revocation | **Completed and verified in automated tests** | `tests/Feature/MobileIntegrationTest.php`: 8 tests and 46 assertions passed, covering coach/parent login, rejection of other roles, protected access, logout/revocation, password recovery, and parent/coach record scoping. |
| Real website account login on Android | **Blocked by external configuration** | No authorized account was supplied, and no Android device interaction has been performed. Do not send passwords or bearer tokens in chat/logs. |

Use the canonical website backend, not `backend/`, as the API server. The legacy backend exposes a different API and is not a fallback. Mobile API configuration remains web mode and derives the current Expo host in development when its explicit base URL is empty.

## Feature completion matrix

| Feature | Status | Existing mobile implementation | Canonical website capability | Main gap |
|---|---|---|---|---|
| Public landing page | **Partially implemented** | Native landing and enquiry screens now load public sports, branches, and published CMS content; unauthenticated users are routed to the public landing page. | Public sports, branches, CMS, and enquiry routes exist. | Live CMS currently has no published coach, achievement, gallery, testimonial, or event entries. Real-device verification and additional original-prompt sections remain. |
| Authentication | **Partially implemented** | Coach/parent selector, SecureStore token, session verification, sign-out, reset request. | Mobile login and password recovery are restricted to existing coach and parent accounts; protected `/me` and logout exist. | Real-device account verification; reset delivery depends on mail setup. |
| Super Admin / Admin / Principal | **Not implemented in mobile scope** | No mobile login or panel; the app is restricted to coaches and parents. | Website roles and their web panels remain available. | These roles are intentionally excluded from the mobile app. |
| Sports In-charge | **Not implemented in mobile scope** | No mobile login or panel; the app is restricted to coaches and parents. | Website role and its web routes remain available. | This role is intentionally excluded from the mobile app. |
| Coach panel | **API connected, incomplete** | Dashboard, Batches-only top-level navigation, batch attendance/session/match entry points, roster, student details, and some assessment/diet/content/promotion/tournament/feedback forms. | Coach dashboard, attendance, progress, training, demo-session, diet, tournament, and feedback APIs exist. | Complete batch detail and match/session actions; module coverage, validation, and live verification. |
| Parent panel | **API connected, incomplete** | Linked students, student details, attendance/progress summaries, feedback, and promotion decision. | Parent dashboard/child routes plus fees, payment, notification, certificate, and shared-record APIs exist. | Child switching and profile editing; leave/payment/receipt and full records workflows; verify strict cross-parent isolation in app flows. |
| Student panel | **Not implemented as a standalone role** | Parents can view their linked students; standalone student accounts cannot sign in. | Student dashboard, reports, records, and notifications remain available through website APIs. | Standalone student access is intentionally excluded from this mobile app. |
| Enquiry Executive | **Not implemented in mobile scope** | No CRM screens or login; the app is restricted to coaches and parents. | CRM dashboard, enquiry list/details, follow-ups, counselling, interest, and conversion routes exist. | This role is intentionally excluded from the mobile app. |
| Student registration | **Not implemented in mobile** | No registration wizard. | Athlete registration draft, submit, document, and review routes exist. | Native multi-step forms, file handling, validation, and admission approval workflow. |
| Attendance | **API connected, incomplete** | Coach can load roster and submit statuses; family can view history. | Attendance list, roster, correction, and leave-request APIs exist. | Date selection/history controls, parent/student leave workflow, and end-to-end website/mobile sync tests. |
| Performance and fitness | **API connected, incomplete** | Coach assessment form and family summary/history. | Assessment, physical assessment, and promotion APIs exist. | Edit/history and physical progress workflows; validate all server-required parameters. |
| Diet and training | **API connected, incomplete** | Coach can submit text diet guidance and training content/schedules; family can view selected shared records. | Diet, schedules, communication feed, and progress APIs exist. | Complete assigned content, schedule interaction, and protected media strategy. |
| Promotion | **API connected, incomplete** | Coach review request; parent decision UI. | Coach recommendation, parent decision, admin decision, and history routes exist. | Admin/Sports In-charge review surfaces and complete state transition tests. |
| Tournaments and achievements | **API connected, incomplete** | Coach event creation/participant add; family lists. | Tournament participants/results and certificates APIs exist. | Result entry, achievements, full event views, and tested role scopes. |
| Fees and payments | **API connected, incomplete** | Family fee summary and coach-facing record list. | Fee records, payment intents, transaction, receipt, refund, and payment routes exist. | Payment initiation/status, receipt access, and provider configuration/testing. |
| Notifications | **API connected, incomplete** | Notification list only. | List, unread count, read, read-all, and delete routes exist. | Read-state controls, unread badge, and delivery/push strategy. |
| Reports | **Partially implemented** | Family profile includes limited progress/fee summary. | Report and report-card routes exist. | Report discovery, filters, secure viewing/download, and role-based tests. |
| Themes and visual design | **Partially implemented** | Persistent light/dark theme, requested navy/royal-blue/yellow palette, and reusable cards/buttons. | Not applicable. | Full visual redesign and consistent adoption across remaining screens are still outstanding. |
| Centralized notices | **Partially implemented** | Root-level deduplicating notice provider is wired to enquiry, attendance, student feedback, and module write outcomes/errors. | Not applicable. | Wire remaining forms and actions; retain inline client-side validation. Success notices are emitted only after awaited API writes. |
| Date/time formatting | **Partially implemented** | Shared date/time helpers are used in selected screens; date-only and local date-time inputs are parsed without unintended timezone shifts. Eight focused edge-case checks passed. | API date storage remains unchanged. | Replace remaining ad hoc formatting and add the helper checks to a maintained project test suite. |
| Synchronization | **Blocked / unverified** | Several mobile reads/writes call the website API. | Website and mobile use the canonical API/database. | No real-record cross-surface verification for the twelve requested workflows. |

## Incomplete-feature implementation register

| Priority / feature | Existing mobile files | Website API / data dependency | Missing work and security/test requirements |
|---|---|---|---|
| P0: Real Android authentication | `mobile/src/services/api.js`, `mobile/src/app/_layout.js`, `mobile/src/app/login.js` | `POST /api/v1/mobile/login`, `GET /api/v1/me`, `POST /api/v1/mobile/logout`; users and Sanctum tokens | Exercise authorized coach and family accounts on a device without exposing credentials. Verify rejection paths, persisted session restoration, expiry, logout, and token invalidation. |
| P1: Public landing page | `mobile/src/app/landing.js`, `mobile/src/app/enquiry.js`, `mobile/src/app/_layout.js`, `mobile/src/services/api.js` | `/api/v1/public/sports`, `/public/branches`, `/public/cms/*`, `/public/enquiries` | Core native page and enquiry CTA are implemented. Verify on device; CMS sections remain absent until published website content is available. Test empty/loading/error states and ensure unpublished CMS content is never exposed. |
| P1: Coach and parent navigation | `mobile/src/app/_layout.js`, `mobile/src/app/(tabs)/_layout.js`, `mobile/src/app/(tabs)/batches.js`, `mobile/src/app/(tabs)/index.js`, `mobile/src/app/(tabs)/more.js`, `mobile/src/app/login.js`, `mobile/src/services/api.js`, `mobile/src/app/module/[slug].js` | Existing coach and parent-scoped APIs | Login is restricted to coach and parent; complete remaining workflows and verify server-side scope. Standalone student and staff roles are not mobile app users. |
| P1: Coach batches, sessions, and reports | `mobile/src/app/(tabs)/index.js`, `students.js`, `attendance.js`, `more.js`, `mobile/src/app/module/[slug].js` | `/portal/coach/dashboard`, attendance, training schedules, assessments, promotion, tournament and report routes | Add batch detail and sessions; move attendance inside Batches; cover coach scope, form validation, and persisted record reload. |
| P1: Parent/student workflows | `mobile/src/app/(tabs)/index.js`, `students.js`, `attendance.js`, `student/[id].js`, `module/[slug].js` | Parent/student dashboards, reports, fees, payment intents, notifications, certificates, feedback, leave requests | Child switching, profile/leave/payment/receipt flows, full record views. Test unlinked student IDs and attempts to access another family's data. |
| P1: Registration | New registration routes/components; shared form components | Athlete registration drafts, submit, document upload/download, admission workflow; existing registration tables | Implement the backend's staged workflow and server validation. Protect child documents, restrict downloads, test draft/submit/approval transitions. No schema change without a separate impact review and approval. |
| P2: Admin, sports, CRM | New role-specific mobile routes/screens and service methods | Admin resources; sports-in-charge dashboard/approvals; CRM and enquiry routes | Build cards/search/detail workflows and enforce canonical role/branch/sport visibility. Cover enquiry visibility and cross-branch denial tests. |
| P2: Shared UX utilities | `mobile/src/components/UI.js`, `mobile/src/theme/themes.js`, `mobile/src/theme/ThemeContext.js`, `mobile/src/components/NotificationProvider.js`, `mobile/src/utils/dateFormat.js` | Not applicable | Palette, notice provider, and date/time helpers are in place; finish adopting them across remaining screens and add the standalone helper checks to a maintained test suite. |
| P2: Sync verification | Mobile API/service and affected screens | Existing website APIs and MySQL records | Integration tests must prove website-to-mobile and mobile-to-website changes for attendance, profile, fees, performance, diet, tournaments, notifications, and batch allocation using authorized test records. |

## Constraints and acceptance gates

- The canonical website defines additional roles, but this mobile app is intentionally restricted to coach and parent accounts. The mobile API enforces the same allow-list; parent-linked student views remain available without standalone student login.
- No live database migration or business-data write was performed for this audit.
- API route presence is not proof of working synchronization, correct mobile permissions, or a complete workflow.
- Automated auth integration tests passed, but real website credentials, a connected Android device, and payment/mail provider configuration are not available to this audit.
- The original referenced Master Development Prompt is not present in full in the current conversation; this matrix covers the detailed requirements available in the execution prompt and should be reconciled against any missing original requirements before claiming full completion.
