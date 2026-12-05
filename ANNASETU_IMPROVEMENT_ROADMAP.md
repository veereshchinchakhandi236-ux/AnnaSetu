# AnnaSetu – Phased Improvement Roadmap (`ANNASETU_IMPROVEMENT_ROADMAP.md`)

**Objective:** Evolve AnnaSetu incrementally while preserving existing working features, separated `frontend/` + `backend/` structure, Vite `autoLocalBackendPlugin`, active `foodrescue_db.json` runtime storage, and strict food safety & privacy constraints.

---

## Phase 1 – Audit & Stabilization (Completed / Foundation)
- Complete code audit across frontend, backend, DB, auth, GIS, AI, and i18n.
- Deliver `ANNASETU_PROJECT_AUDIT.md` and `ANNASETU_IMPROVEMENT_ROADMAP.md`.
- Add atomic temp-file writes to `backend/src/db/database.ts` and global Express error handler (`MulterError` / invalid JSON).
- Patch identified security issues (`updateProfile` allowlist + `password_hash` stripping, NGO `verification_status` enforcement, ownership guards on requests/tasks/certificates/assessments, rate limiting/input validation).

## Phase 2 – Core Platform Improvements
- **Smart Food Expiry Engine (`backend/src/services/expiryService.ts`)**:
  - Classify every active donation into `Normal`, `Attention Required`, `Urgent`, or `Expired` using server-side UTC timestamps.
  - Idempotent background sweep + query-time guard preventing `Expired` donations from remaining `available` or being accepted.
  - Notify donors on unclaimed approaching-expiry batches and NGOs on urgent items.
- **Smart NGO Matching Engine Upgrade (`backend/src/services/matchingEngine.ts`)**:
  - Preserve existing API contract (`{ ngo, distance_km, match_score, reasons, is_eligible }`).
  - Factor in `is_available`, `operating_hours`, active pending/in-flight task workload, historical acceptance/completion reliability, strict category + cold-storage filtering, and missing-coordinate safety.
- **NGO Capacity & Availability Console**:
  - Allow verified NGOs to manage operating hours, service areas, max/available capacity, accepted categories, cold storage, dietary scope, serving capacity, and live availability toggle (`PUT /api/ngo/availability` & `NGODashboard`).
  - Show Used vs Remaining capacity, pending inspections, accepted donations, and completed deliveries.
- **Volunteer Smart Dispatch & Pipeline Guard**:
  - Fix duplicate `delivery_records` / delivery counter bug between volunteer and NGO confirmation.
  - Enforce valid transition graph (`accepted` → `heading_to_pickup` → `picked_up` → `heading_to_delivery` → `delivered`) and prevent duplicate task acceptance.
  - Recommend/score tasks by volunteer availability, distance, active workload, vehicle capacity compatibility (`bike`/`scooter`/`car`/`van`), and district corridor without automatic browser GPS uploads.

## Phase 3 – Intelligence, Real-Time & Impact Analytics
- **Authenticated Socket.IO Notification Hub**:
  - Authenticate Socket.IO handshakes via JWT; restrict user rooms (`user:<id>`) and role channels.
  - Emit real-time events for all 12 lifecycle triggers (match, accept, reject, volunteer assigned, pickup/delivery updates, expiry warning, NGO verification, certificate ready, admin alerts).
  - Add reusable `NotificationBell` / Socket.IO listener in `frontend` `Navbar` with reconnection handling, unread badge, and mark-read persistence.
- **Advanced Impact Intelligence (`/impact` + Role Impact Sections)**:
  - Compute real DB metrics clearly separating **Measured (Delivered/Completed)** vs **Estimated** figures without counting cancelled/expired/undelivered donations as rescued food.
  - Provide date range & district filters, Recharts trend/category/district visualizations, and CSV report export across Donor, NGO, Volunteer, Admin, and Public `/impact` dashboards.
- **RescueAI & FreshCheck AI Enhancements**:
  - Strict role-scoped DB context in `aiService.ts` (never expose passwords/JWTs/private contacts to guests or other users) + richer contextual action buttons (`View My Donations`, `View Available Tasks`, `View My Certificates`, etc.).
  - Enforce safe wording (`No Obvious Visible Warning Signs`, `Possible Visible Spoilage Signs`, `Uncertain – Manual Inspection Required`), validate image dimensions/types cleanly, and never allow AI auto-approval.

## Phase 4 – GIS Logistics & Admin Control Centre
- **Karnataka Satellite Map Enhancements**:
  - Preserve authentic `karnataka-districts.geojson` and `karnataka-state.geojson` boundaries.
  - Add donation urgency filter chips, Bagalkote 10-taluk quick filters, district donation/NGO live counters in `DistrictInfo`, and improved loading/empty states.
- **Admin Control Centre**:
  - Pending NGO verification queue, user moderation, donation monitoring & manual expiry/status oversight, inspection audit feed, certificate revocation with reason, system storage/API health indicators, and full audit log viewer.

## Phase 5 – Community Features & UI/UX Polish
- Volunteer milestones & achievements (First Rescue, 10 Deliveries, 50 Deliveries, Consistency, District Recognition) computed strictly from verified completed tasks.
- Donor recognition milestones + NGO operational performance cards.
- Consistent `t(...)` translations across `en.json`, `kn.json`, `hi.json` and dark/light theme accessibility polish.

## Phase 6 – Verification & Production Readiness Deliverables
- Run backend unit/integration tests + frontend TypeScript/Vite build + live headless browser verification (desktop & mobile).
- Deliver final documentation set:
  - `ANNASETU_API_DOCUMENTATION.md`
  - `ANNASETU_DATABASE_MIGRATION_PLAN.md`
  - `ANNASETU_TEST_REPORT.md`
  - `ANNASETU_DEPLOYMENT_GUIDE.md`
