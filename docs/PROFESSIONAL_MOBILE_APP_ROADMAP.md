# Professional Sports Academy App: Product Review and Roadmap

Review date: 2026-12-14

## Purpose and product decision

This roadmap consolidates the project’s documented implementation and gaps into a practical plan for a polished Android-first sports academy app. Keep the mobile product focused on **two sign-in roles only: Coach and Parent**. Do not add a student, admin, or general staff login to satisfy these workflows.

The app should make it easy for a coach to run assigned batches and for a parent to understand and support their linked child’s training. The website/backend remains authoritative for permissions, records, and any management approval that is not part of the parent/coach experience.

This is a product and workflow review, not a claim that every route or screen has passed a live device test. Existing route presence is not proof of a complete, secure end-to-end feature. Use the linked implementation notes for the current technical status and integration constraints:

- [Feature gap analysis](./FEATURE_GAP_ANALYSIS.md)
- [Website integration guide](./WEBSITE_INTEGRATION_GUIDE.md)
- [Architecture](./ARCHITECTURE.md)
- [Implementation checklist](./IMPLEMENTATION_CHECKLIST.md)

## Current state: foundations versus unfinished journeys

| Area | Already present or documented | What is still needed |
|---|---|---|
| Sign-in and roles | Coach/parent sign-in, server-side role restriction, secure token storage, session verification, and sign-out. | Polish expiry/re-authentication and device testing. Every request must continue to be authorized by the server, not just hidden in the UI. |
| Coach home | Dashboard and assigned-batch/student data; attendance and some assessment, promotion, schedule, diet, and communication entry points. | One coherent daily workflow, usable batch/session detail, and clear pending work. |
| Parent home | Linked-child views, attendance/progress summaries, family feedback, and some promotion, fee, and certificate information. | Reliable child switching and complete, easy-to-understand child-specific journeys and status updates. |
| Sessions and schedules | Batch/session entry points and website schedule capabilities exist. | A consistent distinction between a planned schedule and an actual delivered session, with a complete lifecycle. |
| Attendance | Coach attendance submission and family attendance views are present. | Parent leave request, coach review/action in the Attendance panel, date/history controls, corrections, and end-to-end state synchronization. |
| Promotions | Coach recommendation and parent decision capabilities are present; further approval may remain in the website. | Explainable criteria, evidence, full decision history, pending/final states, and tested transitions. Do not silently promote a child. |
| Training | Schedule/content capabilities and family-facing shared records are partially connected. | Reliable calendar/list details, changes/cancellations, role-specific visibility, and clear links to the affected session. |
| Diet | Basic coach diet guidance and family access are partially present. | A structured, dated, child-specific plan with safe review, acknowledgement, versioning, and clear nutrition boundaries. |
| UI and feedback | Light/dark theme, shared components, notices, and date helpers are documented. | Consistent visual hierarchy and interaction patterns across screens; complete loading, empty, offline, validation, and error states. |
| Notifications | Notification list and some centralized in-app notices are present. | Read/unread actions, useful badges, event coverage, and a tested delivery strategy. |
| Production readiness | API and automated test foundations are documented. | Real-device regression, privacy/access tests, supported build/release process, monitoring, and operational policies. |

Treat every “present” item above as a starting point until the acceptance checks in this document pass.

## Recommended app structure

### Coach navigation

Use a small, stable primary navigation:

1. **Home** — today’s sessions, pending attendance, leave requests, and urgent schedule changes.
2. **Batches** — assigned batches, roster, session calendar, and student profiles.
3. **Attendance** — session roster, attendance history, and a dedicated leave-review queue.
4. **Progress** — assessments and promotion requests/history.
5. **More** — training plans/schedules, diet plans, feedback, notifications, and account settings.

Avoid putting every operation on the home screen. A coach should reach the next action in one or two taps and see which batch and date they are editing.

### Parent navigation

Use a family-focused structure:

1. **Home** — selected child’s next session, recent attendance, pending leave/promotion decisions, and important updates.
2. **My Child** — linked-child switcher, profile, sport, branch, batch, and progress.
3. **Schedule** — upcoming sessions and schedule changes for the selected child.
4. **Attendance** — history and leave requests/status.
5. **More** — training and diet plans, assessments/promotions, fees/receipts, certificates, feedback, notifications, and settings.

Show the selected child’s name in the page header whenever a parent can switch children. Keep child context when navigating to a detail screen and verify the child is linked on the server for every request.

## Target workflows

### 1. Training schedule and delivered session

Keep three concepts distinct:

- **Schedule**: a planned time, location, coach, and batch.
- **Session occurrence**: one actual instance of a recurring schedule, which can be moved or cancelled without rewriting history.
- **Session record**: what happened, including attendance and coach notes.

Recommended flow:

1. Coach opens an assigned batch and creates or views a schedule with sport, batch, date/time, venue, duration, coach, and any equipment or preparation notes.
2. The system shows conflicts and clearly labels timezone/local time. A change creates a visible update, not a silent edit.
3. Parent sees only sessions for their linked child and receives a clear changed/cancelled status.
4. On the session day, the coach opens that occurrence, confirms the roster, and takes attendance.
5. Coach marks the occurrence **Completed**, **Cancelled**, or **Rescheduled** and can add a short training summary, focus area, and follow-up.
6. Parent can see the final session status and appropriate summary; private coach notes remain coach-only.

Useful states: `scheduled`, `rescheduled`, `cancelled`, `in_progress`, `completed`. Do not count a cancelled occurrence as an absence.

### 2. Attendance and child leave

Make Attendance the single place to mark a session roster and review requests. Keep leave separate from the final attendance mark until a coach acts.

**Parent flow**

1. Select the linked child and a date or scheduled session.
2. Submit a leave request with date(s), a short reason/category, and optional parent note. Avoid asking for unnecessary medical detail.
3. See a confirmation and a status timeline: `submitted`, `needs_information`, `approved`, or `declined`.
4. Edit or withdraw only while the request is still in a policy-allowed state.
5. Receive the coach’s decision and any parent-visible note.

**Coach flow inside Attendance**

1. Open **Leave requests**; see pending requests grouped by session/date and assigned batch.
2. Check request details and roster context.
3. Choose **Approve**, **Decline**, or **Ask for information**; provide a concise reason where appropriate.
4. The parent sees the actor, decision time, status, and response. The coach can see the full audit history.
5. When the session is marked, an approved leave can suggest `excused`; the coach confirms the actual attendance record. Do not silently overwrite an already submitted attendance mark.

Attendance statuses should be consistent and explicit, for example `present`, `late`, `absent`, and `excused`. Keep the leave decision and attendance record as related but distinct records. Prevent duplicate marking for the same student/session; provide a correction path with actor, timestamp, and reason.

If “coach leave” means staff leave rather than a parent requesting leave for a child, keep that as a separate staff/HR workflow. Do not mix staff absence with student attendance or expose staff-private reasons to parents.

### 3. Assessments and promotions

**Coach**

1. Open a student from an assigned batch.
2. Record an assessment against the correct sport/course rubric: assessment date, skill/fitness areas, scores or levels, evidence/notes, and next training focus.
3. Review the server-calculated eligibility and submit a recommendation with a clear rationale. A score threshold is guidance; it must not automatically change the student’s level.
4. Track `draft`, `submitted`, `parent_action_required`, `management_review`, `approved`, `declined`, and `completed` states as applicable to academy policy.

**Parent**

1. See the current level, proposed level, assessment date, coach explanation, and any parent action required.
2. Ask a question or accept/decline only where policy allows; show the consequence before confirmation.
3. See the final outcome and promotion history after the authorized decision is made.

Keep any admin/management final approval in the existing authorized management surface if it is not part of the two-role mobile scope. Enforce coach assignment, parent-child linkage, transition validity, and immutable decision history on the server.

### 4. Training plans and schedule changes

Use a calendar plus a compact agenda list with filters for child/batch, date range, coach, and status. Each item should show date, local time, venue, coach, sport, and status before the user opens it.

- Provide a useful detail page for cancellations, reschedules, and changed locations.
- Show who changed a schedule and when; retain the prior occurrence for audit.
- Notify only the relevant parents/coaches. A parent must never see another family’s schedule or student details.
- Distinguish a schedule entry from optional training content or a post-session report. Do not imply that a schedule was completed merely because it was published.

### 5. Diet and nutrition plan

Use a structured, versioned plan rather than one long free-text box. A practical plan can include:

- Student, sport, author, optional qualified reviewer, effective dates, and review date.
- Meal/snack slots with time, food/menu guidance, and portion guidance appropriate to the academy’s approved policy.
- Hydration reminders, safe substitutions, and parent-visible notes.
- Allergies or restrictions only when the academy has an approved, private way to collect, protect, and maintain that data.
- Version history, update reason, and parent acknowledgement/questions.

Do not present a coach-entered plan as medical treatment or promise health outcomes. Do not prescribe disease-specific diets or collect sensitive health details in an unprotected note. Have a qualified nutrition professional and the parent review safety-sensitive plans. Parents need a clear “current plan” and “changed since last review” indicator.

### 6. Feedback, notifications, and child context

- Keep all messages attached to the correct child, session, or decision.
- Show unread count, read state, timestamp, and a direct link to the related detail.
- Notify on actionable events: schedule changes, leave decisions, attendance corrections, assessment/promotion decisions, and diet-plan updates.
- Do not claim a push notification was delivered unless a configured provider confirms it. In-app inbox state must remain authoritative.
- Ensure app switching, child switching, session expiry, and sign-out clear or reload user-specific data correctly.

## UI and interaction design recommendations

### Visual system

- Retain the academy’s navy/blue/yellow identity, but use yellow sparingly for emphasis and calls to action rather than large, high-glare surfaces.
- Establish consistent typography, spacing, card elevation, icon style, border radii, and status-chip semantics. Use one primary action per screen.
- Prefer short, scannable cards: title, child/batch, date, status, and next action. Put long explanations on detail screens.
- Use a clear app bar with screen title and the relevant child or batch context; avoid nested back paths that lose context.
- Keep forms grouped into short sections with visible required fields, inline validation, and a review/confirm step for consequential actions.

### States every screen needs

- Initial loading skeleton or progress indicator.
- Helpful empty state with a role-appropriate next step (for example, no assigned sessions).
- Retryable network/error state that identifies whether data was saved.
- Offline/read-only state where cached data is safe to show; never pretend an unsent write succeeded.
- Disabled/in-progress submit state to prevent double taps and duplicate requests.
- Success confirmation only after the server confirms the write.
- Clear stale-data indication and pull-to-refresh where appropriate.

### Accessibility and usability

- Support Android font scaling and screen readers; give controls descriptive labels and logical focus order.
- Ensure text/background contrast, touch targets, and status labels remain understandable without color alone.
- Use plain language (“Leave request approved”) rather than unexplained system codes.
- Format date/time consistently in the user’s local timezone and avoid shifting date-only values.
- Test small phones, large text, light/dark themes, slow networks, and one-handed use.
- Minimize unnecessary taps, typing, and repeated child/batch selection.

## Security, privacy, and reliability requirements

1. Keep only Coach and Parent sign-in in mobile. Keep role and record authorization on the canonical API.
2. Test that parents cannot query or mutate another family’s child and coaches cannot access unassigned batches.
3. Do not place child data, credentials, API tokens, health details, or private documents in public app configuration, logs, or analytics.
4. Use private authenticated storage for student photos, medical documents, and other restricted media; public URLs are not suitable for these records.
5. Audit attendance changes, leave decisions, promotion decisions, schedule edits, and diet-plan versions with actor/time/reason.
6. Use idempotent writes or duplicate-submission protection. Retry safe reads; do not blindly retry a write after a timeout.
7. Handle expired/revoked sessions consistently and return users to sign-in without displaying another user’s cached data.
8. Define retention, parent consent, access/correction requests, backup, incident response, and deletion policies before real child data is broadly used.
9. Keep production behind HTTPS and a managed backend. A local development server is not a production hosting plan.

## Prioritized implementation plan

### P0 — Correctness and child-data safety

- Verify parent-child and coach-batch isolation for every read and write.
- Add server-enforced state transitions and audit history for attendance/leave, schedules, assessments, promotions, and diet-plan updates.
- Ensure expired sessions, retries, double taps, and offline writes cannot create duplicate or cross-user records.
- Decide the leave policy and promotion authority with the academy before coding the final transitions.
- Keep private student/health media disabled until private storage and authorization are in place.

**Exit gate:** automated positive and negative authorization tests pass; no state transition can be made by an unauthorized role; no success UI appears before a successful server response.

### P1 — Complete the core parent/coach journeys

- Build a coach batch/session detail flow from schedule through attendance to completed-session summary.
- Add parent child leave submission and a coach review/action queue inside Attendance.
- Add attendance history, correction audit, approved-leave handling, and parent-visible status.
- Complete assessment and promotion timeline, including the parent action and any website management decision.
- Complete schedule calendar/detail/change states for both roles.
- Replace basic diet text with the safe, structured plan and review flow.

**Exit gate:** a test coach and parent can complete a full session, leave decision, assessment/promotion, schedule change, and diet-plan review from Android and see the same authoritative records on the website.

### P2 — Professional UX and retention

- Apply one navigation and design system consistently across all screens.
- Add complete loading/empty/error/offline/validation states and accessible layouts.
- Finish notification read/unread states, contextual links, and configured event delivery.
- Add useful refresh behavior and safe caching for non-sensitive read-only data.
- Add parent-friendly summaries and coach “today / needs action” views.

**Exit gate:** usability tests with real coaches/parents find core tasks quickly, and accessibility checks pass on representative Android sizes and font scales.

### P3 — Release readiness

- Test installed Android builds on supported OS versions and devices, not just Expo bundle export.
- Test slow/disconnected networks, expired sessions, backend downtime, duplicate taps, timezone boundaries, and app restart.
- Configure HTTPS, production API origin, secure secrets, backups, monitoring, crash reporting, and support/contact paths.
- Verify account recovery delivery and notification provider behavior in the target environment.
- Publish privacy/consent notices and data-retention policies suitable for a youth sports academy.

**Exit gate:** release checklist, privacy review, security tests, crash-free pilot, support process, and rollback plan are approved.

## Minimum acceptance checklist

- [ ] Only coach and parent roles can sign in to the mobile app; invalid/other roles are rejected by the server.
- [ ] Parent can switch only among their linked children; coach can see only assigned batches/students.
- [ ] Coach can create/view a scheduled session, take attendance once, correct it with an audit trail, and complete/cancel/reschedule the occurrence.
- [ ] Parent can submit a leave request and see status; coach can approve, decline, or request information from the Attendance panel; the action and final attendance remain correctly linked.
- [ ] A cancelled session is not counted as an absence; an approved leave does not silently overwrite a previously submitted attendance mark.
- [ ] Assessment and promotion decisions show criteria, actor, date, rationale, current/final state, and history; no role can bypass the authorized transition.
- [ ] Parent sees relevant schedule changes and a current structured diet plan without seeing coach-only notes or another child’s data.
- [ ] Slow network, offline state, timeout, empty data, server error, and expired token are handled without fake success or duplicate writes.
- [ ] Screen reader, large text, contrast, light/dark themes, and small Android screens are tested.
- [ ] Login, data visibility, and a core workflow are verified with authorized test accounts on a physical Android device.

## Explicitly out of scope unless the academy asks for it

- Student self-service login.
- Admin, sports-in-charge, or CRM mobile panels; continue using authorized existing management surfaces.
- Automated promotion or medical/nutrition diagnosis.
- Public storage of child photos, health files, or private training media.
- Payment-provider integration without an approved provider, refund policy, and receipt workflow.
- Unreviewed schema changes or migration/cleanup of existing live tables.
