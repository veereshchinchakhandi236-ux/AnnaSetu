# AnnaSetu – Complete Project Audit (`ANNASETU_PROJECT_AUDIT.md`)

**Platform:** AnnaSetu – Smart Food Donation & Redistribution Platform (Karnataka / Bagalkote Focus)  
**Audit Method:** Direct code inspection of all modules in `frontend/` and `backend/`

---

## 1. Existing Architecture

AnnaSetu uses a strictly separated two-package workspace (`frontend/` and `backend/`, with no root `package.json`):

| Layer | Directory | Technology Stack | Port / Runtime |
|---|---|---|---|
| **Frontend** | `frontend/` | React 18, TypeScript, Vite 5, Tailwind CSS, React Router v6, Leaflet + React-Leaflet v4, Recharts, lucide-react, socket.io-client, i18next | `3000` (with `autoLocalBackendPlugin` in `vite.config.ts`) |
| **Backend** | `backend/` | Node.js, Express 4, TypeScript (`tsx`), Socket.IO 4, JWT (`jsonwebtoken`), `bcryptjs`, `multer`, `pdfkit`, `pg` | `5000` |
| **Active Database** | `backend/data/foodrescue_db.json` | Embedded synchronous JSON state persisted by `backend/src/db/database.ts` | Runtime active |
| **Relational Blueprint** | `backend/src/db/schema.sql` | PostgreSQL + PostGIS DDL (15 tables, GIST geometry indexes) | Blueprint only (not connected at runtime) |

---

## 2. Existing Features Status

### Working Features
- **Authentication & Role Portals**: JWT registration/login (`donor`, `ngo`, `volunteer`, `admin`), bcrypt password hashing, `<ProtectedRoute>` gating.
- **Donation Creation & Tracking**: Surplus food posting with photo upload (`multer`), linking to FreshCheck AI assessments, donor stats, and donation request dispatch.
- **Smart NGO Matching Engine** (`backend/src/services/matchingEngine.ts`): Scores verified NGOs on Distance (40), Capacity (25), Food Category & Cold Storage (20), and Expiry Urgency (15).
- **Volunteer Dispatch & Routing** (`backend/src/services/routingService.ts`): OSRM API driving route calculation with Haversine × 1.28 polyline fallback; step-by-step pickup/delivery pipeline with verification codes.
- **Karnataka 31-District Satellite Map** (`frontend/src/components/map/`): Esri World Imagery satellite default + OpenStreetMap Street View toggle, authentic LGD 31-district GeoJSON boundaries (`karnataka-districts.geojson`, `karnataka-state.geojson`), district info card, 6 category markers, and client-side Haversine geolocation.
- **FreshCheck AI** (`backend/src/services/freshCheckVisionService.ts`): Image upload/base64 capture, optional Gemini Vision + heuristic fallback classifying 3 visual labels (`No Obvious Visible Warning Signs`, `Possible Visible Spoilage Signs`, `Uncertain – Manual Inspection Required`) + mandatory inspection disclaimer and NGO inspection logging.
- **Digital Certificates & PDF Generation** (`backend/src/controllers/certificateController.ts`): Auto-issued on NGO delivery confirmation, A4 landscape PDF streaming (`pdfkit`), public verification by certificate number/token, admin revocation.
- **Multilingual UI & Theme**: English (`en`), Kannada (`kn`), Hindi (`hi`) via i18next + Light/Dark/System themes (`ThemeContext`).
- **RescueAI Chatbot** (`backend/src/services/aiService.ts`): Multilingual DB-connected intent handler + optional Gemini API fallback + chat analytics.

### Partially Implemented / Disconnected Features
- **Socket.IO Real-Time Notifications**: `io` is initialized in `backend/src/index.ts`, with only an unauthenticated `join_room` handler; **no controllers emit Socket.IO events**, and **`socket.io-client` is unused in `frontend/`**.
- **PostgreSQL (`schema.sql` / `pg`)**: `pg` is installed and `schema.sql` defines 15 tables, but runtime uses `foodrescue_db.json` exclusively (and `schema.sql` omits `chatbot_logs` and `certificates`).
- **NGO Capacity & Profile Management**: NGOs cannot update operating hours, availability status, dietary preferences, or storage capacity from `NGODashboard.tsx`.

---

## 3. Frontend Route Inventory (`frontend/src/App.tsx`)

| Route | Component | Access | Notes |
|---|---|---|---|
| `/` | `LandingPage` | Public | Fetches `/api/stats`; contains static Bagalkote NGO counts in callout card |
| `/login` | `LoginPage` | Public | Email/password + quick demo login helpers |
| `/register` | `RegisterPage` | Public | Role-specific fields for Donor, NGO, Volunteer |
| `/map` | `KarnatakaMapPage` | Public | Interactive 31-district Esri satellite map & route planner |
| `/explore-ngos` | `ExploreNGOsPage` | Public | Verified NGO directory filtered by Bagalkote towns |
| `/live-donations` | `LiveDonationsPage` | Public | Public feed of donations with category/veg filters |
| `/how-it-works` | `HowItWorksPage` | Public | Platform workflow explainer |
| `/freshcheck` | `FreshCheckAIPage` | Public UI / Auth submit | Redirects to `/login` when scanning while signed out |
| `/verify-certificate` (`/:certNumber`) | `CertificateVerificationPage` | Public | Registry check for certificate validity/revocation |
| `/donor/dashboard` | `DonorDashboard` | Protected (`donor`, `admin`) | Surplus posting, FreshCheck screening, matches, certificates |
| `/ngo/dashboard` | `NGODashboard` | Protected (`ngo`, `admin`) | Requests, FreshCheck inspection, active tasks, delivery confirmation |
| `/volunteer/dashboard` | `VolunteerDashboard` | Protected (`volunteer`, `admin`) | Task feed, active task map, GPS sync, pickup/delivery pipeline |
| `/admin/dashboard` | `AdminDashboard` | Protected (`admin`) | Overview charts, user moderation, certificate revocation, FreshCheck/chat analytics |

---

## 4. Backend API Inventory (`backend/src/index.ts`)

- **Core / Public**: `GET /api/health`, `GET /api/stats`, `GET /api/notifications`, `PUT /api/notifications/:id/read`
- **Auth (`/api/auth`)**: `POST /login`, `POST /register`, `GET /me`, `PUT /profile`, `PUT /language`
- **Donations (`/api/donations`)**: `GET /`, `GET /:id`, `GET /:id/matches`, `POST /`, `POST /:id/request-ngo`, `GET /user/dashboard`
- **NGO (`/api/ngo`)**: `GET /dashboard`, `POST /accept`, `POST /reject`, `POST /confirm-received`
- **Volunteer (`/api/volunteer`)**: `GET /dashboard`, `POST /accept-task`, `POST /update-task-status`, `POST /location`
- **Map (`/api/map`)**: `GET /data`, `GET /route`
- **FreshCheck AI (`/api/food-quality`)**: `POST /analyze`, `POST /inspect/:id`, `POST /:id/link-donation`, `GET /analytics`, `GET /my-assessments`, `GET /donation/:donationId`, `GET /:id`
- **Certificates (`/api/certificates`)**: `GET /verify/:certNumber`, `GET /:id/pdf`, `GET /my-certificates`, `GET /:id`, `GET /admin/all`, `POST /admin/:id/revoke`, `POST /admin/:donationId/generate`
- **Chat (`/api/chat`)**: `POST /message`, `POST /feedback`, `GET /analytics`
- **Admin (`/api/admin`)**: `GET /overview`, `GET /users`, `POST /ngos/:ngoId/verify`, `POST /users/:userId/toggle-status`, `POST /reset-demo-data`

---

## 5. Database Inventory (`backend/data/foodrescue_db.json`)

Active JSON collections:
`users`, `donor_profiles`, `ngo_profiles`, `volunteer_profiles`, `donations`, `donation_requests`, `volunteer_tasks`, `pickup_records`, `delivery_records`, `notifications`, `locations`, `food_categories`, `reviews`, `admin_logs`, `chatbot_logs`, `certificates`, `food_quality_assessments`.

---

## 6. Security Observations & Critical Bugs Found

1. **[HIGH] Mass Assignment in Profile Updates (`authController.ts:249-264`)**:  
   `updateProfile` passes arbitrary `...profileUpdates` from `req.body` directly into `updateNGOProfile` / `updateDonorProfile` / `updateVolunteerProfile`, letting an authenticated user overwrite `verification_status`, `rating`, `total_deliveries_completed`, or `total_food_received_kg`. It also returns `updatedUser` without stripping `password_hash`.
2. **[HIGH] Unchecked NGO Verification & Cross-NGO Authorization (`ngoController.ts`)**:  
   - `acceptDonation` never checks `req.ngoProfile.verification_status === 'verified'`.
   - `rejectDonation` never verifies `request.ngo_id === req.ngoProfile.id`.
   - `confirmReceived` never checks `task.ngo_id === req.ngoProfile.id` or validates `verificationCode`.
3. **[HIGH] Unauthenticated / Unscoped Endpoints (`certificateRoutes.ts`, `donationRoutes.ts`, `foodQualityController.ts`)**:  
   - `GET /api/certificates/:id/pdf` has no authentication or ownership check.
   - `GET /api/donations/:id/matches` exposes NGO match scoring without authentication.
   - `GET /api/food-quality/:id` and `POST /api/food-quality/:id/link-donation` lack donor/NGO/admin ownership verification.
   - `chatController.ts` returns raw `err.message` in `details` and public `handleNGOFinder` returns full `NGOProfile` objects (`email`, `user_id`) in JSON.
4. **[HIGH] Socket.IO Room Auth Missing (`backend/src/index.ts`)**:  
   Any client can join any `roomId` via `join_room` without JWT verification.
5. **[HIGH] Duplicate Delivery Record & Counter Bug (`ngoController.ts` vs `volunteerController.ts`)**:  
   Both `volunteerController.updateTaskStatus` (`status === 'delivered'`) AND `ngoController.confirmReceived` create a `delivery_records` row and increment `volunteer.total_deliveries_completed` (already evidenced by duplicate `delivery_records` in `foodrescue_db.json`).
6. **[MEDIUM] NGO Capacity Never Restored & Missing Task State Machine**:  
   - `acceptDonation` decrements `available_capacity_kg`, but capacity is never released cleanly or adjustable via an NGO Capacity console.
   - `updateTaskStatus` does not enforce valid state transitions (`accepted` -> `heading_to_pickup` -> `picked_up` -> `heading_to_delivery` -> `delivered`).
7. **[MEDIUM] No Expiry Enforcement**:  
   Donations past `expiry_time` or `pickup_deadline` remain `available`, stay matchable/acceptable, and display no urgency classification (`Normal`, `Attention Required`, `Urgent`, `Expired`).
8. **[MEDIUM] Hardcoded / Non-Measured Analytics (`adminController.ts`, `backend/src/index.ts`, `LandingPage.tsx`)**:  
   - `adminController.ts` uses hardcoded `monthlyTrends` fallback values (`Jun–Oct: 1200–3950 kg`) and includes uncompleted/cancelled donations in `totalFoodRescuedKg`.
   - `/api/stats` counts all created donations regardless of delivery completion.
   - `LandingPage.tsx` displays static hardcoded counts (`2 Active NGOs`, `1 Active NGO`) in the Bagalkote Focus Zone card.
9. **[LOW] Missing Global Error Handler & DB Write Safety**:  
   - Multer errors and malformed JSON bodies lack a clean JSON Express error handler in `index.ts`.
   - `database.ts` writes `foodrescue_db.json` directly without temp-file atomic rename.

---

## 7. Prioritized Improvements

1. **Priority 1 – Stabilization, Security & Data Integrity**: Fix mass-assignment & `password_hash` leak, enforce NGO verification/ownership checks, fix duplicate delivery counting, lock down private routes/PDF/Socket.IO auth, add global JSON error middleware, and atomic JSON writes.
2. **Priority 2 – Core Logistics Intelligence**: Add server-side food expiry lifecycle & urgency engine (`Normal`, `Attention Required`, `Urgent`, `Expired`), upgrade `MatchingEngine` (operating hours, availability, active load, historical reliability, cold-chain rules), NGO Capacity/Availability management, and Volunteer Smart Dispatch suitability scoring.
3. **Priority 3 – Real-Time, AI & Impact Analytics**: Wire authenticated Socket.IO notifications into `NotificationContext` / UI, upgrade Role-aware RescueAI (strictly scoped private queries) and FreshCheck validation, and build database-derived Impact Intelligence (recharts, filters, CSV export, public `/impact` page).
4. **Priority 4 – GIS, Admin Control Centre, Community & Documentation**: Enhance Karnataka Map filters (urgency, Bagalkote taluks, district stats), add Admin verification/revocation/health console, Volunteer achievements & Donor recognition, and deliver the 6 architecture/migration/test/deployment docs.
