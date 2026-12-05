# AnnaSetu Backend API Documentation

**Base URL (Development):** `http://localhost:5000` (proxied automatically via Vite `/api`, `/uploads`, `/socket.io` on `http://localhost:3000`)  
**Content Type:** `application/json` (except image uploads using `multipart/form-data` and exports returning `text/csv` or `application/pdf`)  
**Authentication:** Bearer JWT (`Authorization: Bearer <token>`), verified by `authenticate` and role-checked via `requireRole([...])`.

---

## 1. Platform Health, Stats & Impact Intelligence

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns service health status, version, region, and ISO timestamp. |
| `GET` | `/api/stats` | Public | Runs server-side expiry sweep and returns platform metrics (`total_food_rescued_kg` measured from `completed`/`delivered` donations only, `meals_delivered`, `active_donors`, `partner_ngos`, `active_volunteers`, `delivery_success_rate_pct`). |
| `GET` | `/api/impact` | Public | Query params: `startDate`, `endDate`, `district`. Returns separated `measured` vs `estimated` totals, `district_activity`, `monthly_trends`, and `category_distribution`. |
| `GET` | `/api/impact/export` | Public | Query params: `startDate`, `endDate`, `district`. Downloads structured CSV impact report (`annasetu-impact-report.csv`). |

---

## 2. Authentication & Profile (`/api/auth`)

| Method | Path | Auth | Notes & Security Guards |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Public registration allowlists `role` to `'donor' \| 'ngo' \| 'volunteer'` only (`400` if `'admin'`). Enforces password length `>= 6`. Hashes passwords with `bcryptjs` (`10` salt rounds). |
| `POST` | `/api/auth/login` | Public | Validates active account (`is_active`) and password hash; returns `{ token, user, profile }` with `password_hash` omitted. |
| `GET` | `/api/auth/me` | Authenticated | Returns current user (without `password_hash`) and role-specific profile. |
| `PUT` | `/api/auth/profile` | Authenticated | Strict field allowlist per role (`donor`, `ngo`, `volunteer`). Blocks self-tampering of `role`, `verification_status`, totals, `rating`, and `verified_badge`. |
| `PUT` | `/api/auth/language` | Authenticated | Updates `preferred_language` (`'en' \| 'kn' \| 'hi'`). |

---

## 3. Food Donations & Matching (`/api/donations`)

| Method | Path | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/donations` | Public | Runs expiry sweep; lists donations hydrated with server-computed `urgency_level` (`normal \| attention_required \| urgent \| expired`) and `remaining_minutes`. |
| `GET` | `/api/donations/user/dashboard` | `donor` | Returns donor profile, measured delivered vs created stats, and hydrated donor donations. |
| `GET` | `/api/donations/:id/matches` | `donor` (owner) or `admin` | Returns ranked verified & available NGO matches (`{ donation, matches }`) using distance, capacity, category/cold-storage/dietary compatibility, expiry feasibility, operating hours, and workload. Returns `401` unauthenticated, `403` for non-owners. |
| `GET` | `/api/donations/:id` | Public | Returns hydrated single donation, donor profile summary, donation requests, and assigned volunteer task. |
| `POST` | `/api/donations` | `donor` | `multipart/form-data` (`image` field optional, max 5MB). Parses string `'false'` boolean correctly for `is_vegetarian`; runs auto-matching notifications. |
| `POST` | `/api/donations/:id/request-ngo` | `donor` | Sends targeted dispatch request to a specific verified NGO. |

---

## 4. NGO Operations (`/api/ngo`)

| Method | Path | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/ngo/dashboard` | `ngo` | Returns NGO profile, incoming matching requests, accepted donations (`used_capacity_kg`), active tasks, `completed_deliveries_count`, and `pending_inspections_count`. |
| `PUT` | `/api/ngo/availability` | `ngo` | Updates `is_available`, `operating_hours`, `service_area`, `storage_capacity_kg`, `available_capacity_kg`, `max_meals_capacity`, `serving_capacity_people`, `has_cold_storage`, `accepted_categories`, and `dietary_preferences`. |
| `POST` | `/api/ngo/accept` | `ngo` | Body: `{ donationId, requestId? }`. Requires `verification_status === 'verified'` (`403` otherwise); rejects expired batches (`400`); validates remaining storage capacity; creates `VolunteerTask` and notifies eligible volunteers. |
| `POST` | `/api/ngo/reject` | `ngo` | Body: `{ requestId?, donationId? }`. Enforces ownership of request/donation (`403` cross-NGO block). |
| `POST` | `/api/ngo/confirm-received` | `ngo` | Body: `{ donationId, verificationCode? }`. Enforces `accepted_by_ngo_id` ownership, validates verification code when provided, prevents duplicate `DeliveryRecord` creation by `volunteer_task_id`, completes donation, and issues donor certificate. |

---

## 5. Volunteer Logistics & Dispatch (`/api/volunteer`)

| Method | Path | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/volunteer/dashboard` | `volunteer` | Returns profile, computed `achievements` (from verified deliveries), available unassigned tasks scored with `suitability_score`, `distance_km`, `vehicle_fit`, and `area_match`, plus assigned active/completed tasks. |
| `POST` | `/api/volunteer/accept-task` | `volunteer` | Body: `{ taskId }`. Assigns volunteer to unassigned `pending` task and updates donation status. |
| `POST` | `/api/volunteer/update-task-status` | `volunteer` | Body: `{ taskId, status }`. Enforces forward-only state machine (`accepted -> heading_to_pickup -> picked_up -> heading_to_delivery -> delivered`), prevents duplicate `DeliveryRecord` writes, and creates pickup/delivery logs + notifications. |
| `POST` | `/api/volunteer/location` | `volunteer` | Body: `{ latitude, longitude }`. Updates volunteer coordinates explicitly when submitted by authenticated volunteer. |

---

## 6. Interactive Map & Routing (`/api/map`)

| Method | Path | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/map/data` | Public | Runs expiry sweep; returns sanitized location markers (`donor`, `ngo`, `volunteer`, `donation`, `collection_centre`) without exposing private volunteer/donor credentials, hydrated with `urgency_level`, `remaining_minutes`, and Bagalkote hub coordinates. |
| `GET` | `/api/map/route` | Public | Query params: `fromLat`, `fromLng`, `toLat`, `toLng`, `mode?`. Returns Haversine corridor geometry, distance (km), and estimated travel duration. |

---

## 7. Real-Time Notifications & Socket.IO

### REST Endpoints
| Method | Path | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications` | Authenticated | Returns notifications scoped to `req.user.id`. |
| `PUT` | `/api/notifications/read-all` | Authenticated | Marks all unread notifications belonging to `req.user.id` as read. |
| `PUT` | `/api/notifications/:id/read` | Authenticated | Marks single notification read (`user_id` checked). |

### Socket.IO Events
- Connection authenticates via JWT (`socket.handshake.auth.token` or `Authorization` header) inside `notificationHub.ts` and joins rooms `user:<userId>` and `role:<role>`.
- Server emits `'notification:new'` whenever `db.createNotification` persists a notification (deduplicated via optional `dedupe_key`).
- Client components (`NotificationContext.tsx`, dashboards) listen cleanly with fallback polling / refresh support.

---

## 8. RescueAI Chatbot (`/api/chat`)

| Method | Path | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/chat/message` | Optional Auth | Supports `en`, `kn`, `hi` intent handling (`find_ngo`, `track_donation`, `certificate_check`, `matching_score`, `donate_guidance`, `food_safety`). Unauthenticated requests receive sanitized `matched_ngos` without private NGO emails/phones. |
| `POST` | `/api/chat/feedback` | Optional Auth | Records helpful/unhelpful rating feedback on bot messages. |
| `GET` | `/api/chat/analytics` | `admin` | Returns intent volume, helpful rate, and `en` / `kn` / `hi` language breakdown. |

---

## 9. Digital Certificates (`/api/certificates`)

| Method | Path | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/certificates/verify/:certNumber` | Public | Public verification lookup by certificate serial number (handles revoked/valid status). |
| `GET` | `/api/certificates/my-certificates` | Authenticated | Lists certificates earned by authenticated donor. |
| `GET` | `/api/certificates/admin/all` | `admin` | Lists all issued and revoked certificates. |
| `POST` | `/api/certificates/admin/:id/revoke` | `admin` | Revokes a certificate with audit reason. |
| `POST` | `/api/certificates/admin/:donationId/generate` | `admin` | Issues certificate manually for completed donation. |
| `GET` | `/api/certificates/:id/pdf` | Public link | Streams PDFKit certificate download for printable / public verification view. |
| `GET` | `/api/certificates/:id` | Authenticated | Ownership-checked detail lookup (issuer/donor owner or admin). |

---

## 10. FreshCheck AI Food Quality (`/api/food-quality`)

> [!IMPORTANT]
> FreshCheck AI assessments are preliminary visual inspections only (`requires_human_inspection: true`). Final acceptance always requires human inspection by the NGO/volunteer.

| Method | Path | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/food-quality/analyze` | Authenticated | `multipart/form-data` (`image`, max 10MB, JPG/JPEG/PNG/WEBP). Uses `GEMINI_API_KEY` if configured, or deterministic fallback classifier. |
| `POST` | `/api/food-quality/inspect/:id` | `ngo` or `admin` | Records `inspected_accepted` / `inspected_rejected` + inspector notes. |
| `GET` | `/api/food-quality/analytics` | `admin` | Returns counts by visual label and inspection outcomes. |
| `GET` | `/api/food-quality/my-assessments` | Authenticated | Lists user's own uploaded assessments. |
| `GET` | `/api/food-quality/donation/:donationId` | Authenticated | Ownership/assigned-party checked assessment lookup for a donation. |
| `POST` | `/api/food-quality/:id/link-donation` | Authenticated | Links assessment to a donation (owner/admin checked). |
| `GET` | `/api/food-quality/:id` | Authenticated | Ownership/assigned-party/admin checked single assessment detail. |

---

## 11. Admin Control Centre (`/api/admin`)

All routes under `/api/admin` require `authenticate` + `requireRole(['admin'])`.

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/overview` | Returns platform stats, category/district breakdowns, monthly trends, full `impact_analytics`, `db_health`, and recent audit logs. Supports `startDate`, `endDate`, `district` query params. |
| `GET` | `/api/admin/users` | Lists users (`password_hash` omitted) with attached role profile details. |
| `GET` | `/api/admin/donations` | Lists all donations (hydrated with urgency/expiry clock), filterable by `status` and `urgency`. |
| `POST` | `/api/admin/donations/:donationId/expire` | Manually transitions an unclaimed/stale donation and pending requests to `expired` with admin audit logging. |
| `GET` | `/api/admin/health` | Returns `db_health`, server uptime, scheduler status, and AI configuration status (`gemini_configured`, `openai_configured`). |
| `POST` | `/api/admin/ngos/:ngoId/verify` | Validates `{ status: 'verified' \| 'rejected' \| 'pending' }` and records admin audit log + NGO notification. |
| `POST` | `/api/admin/users/:userId/toggle-status` | Activates or suspends user account (`is_active`). |
| `POST` | `/api/admin/reset-demo-data` | Resets DB state to Bagalkote/Karnataka demo seed dataset (for staging/demo use only). |
