# AnnaSetu Database Migration Plan (JSON Runtime Store -> PostgreSQL / PostGIS)

## 1. Current Runtime State vs Schema Blueprint

Currently, AnnaSetu runs against an embedded atomic JSON store at `backend/data/foodrescue_db.json` managed by `backend/src/db/database.ts`. Meanwhile, `backend/src/db/schema.sql` already defines 15 PostgreSQL + PostGIS (`GEOMETRY(Point, 4326)` + `GIST`) tables, and `pg` (`^8.11.5`) is already listed in `backend/package.json`.

This plan preserves zero downtime on the active JSON file during development while defining a safe, verifiable cutover to PostgreSQL + PostGIS.

---

## 2. Entity & Schema Alignment Audit

Inspection of `backend/src/db/database.ts` (`DatabaseState`) vs `backend/src/db/schema.sql` shows **17 runtime collections** mapping into PostgreSQL as follows:

| Runtime JSON Collection | Target PostgreSQL Table | Schema Delta / Migration Action Required |
| :--- | :--- | :--- |
| `users` | `users` | Map `is_active` boolean <-> `status` enum (`'active' \| 'suspended'`). |
| `food_categories` | `food_categories` | Direct 1:1 mapping (`id`, `name`, `description`, `shelf_life_hours`, `requires_refrigeration`). |
| `donor_profiles` | `donor_profiles` | Compute `geom = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)` during ETL. |
| `ngo_profiles` | `ngo_profiles` | Add columns missing in baseline `schema.sql`: `is_available BOOLEAN DEFAULT TRUE`, `operating_hours VARCHAR(50)`, `dietary_preferences VARCHAR(20) DEFAULT 'all'`, `serving_capacity_people INT DEFAULT 100`. |
| `volunteer_profiles` | `volunteer_profiles` | Expand `vehicle_type` check constraint to include runtime values (`two_wheeler`, `three_wheeler`, `four_wheeler`, `bicycle`, `van`, etc.) and add `vehicle_number`, `service_area`, `verified_badge`. |
| `donations` | `donations` | Expand `status` CHECK constraint to include `'expired'`. Add `urgency_level VARCHAR(30)` (or compute dynamically in SQL view), `requires_refrigeration BOOLEAN DEFAULT FALSE`. |
| `donation_requests` | `donation_requests` | Direct mapping (`status` already supports `'expired'`). |
| `volunteer_tasks` | `volunteer_tasks` | Align timestamp columns (`assigned_at`, `pickup_time`, `delivered_time`, `estimated_distance_km`). |
| `pickup_records` | `pickup_records` | Direct mapping via foreign keys to `volunteer_tasks`, `donations`, `volunteer_profiles`, `donor_profiles`. |
| `delivery_records` | `delivery_records` | Add `UNIQUE (volunteer_task_id)` constraint to enforce database-level duplicate delivery protection. |
| `notifications` | `notifications` | Add `dedupe_key VARCHAR(255)` with `CREATE UNIQUE INDEX idx_notifications_dedupe ON notifications(user_id, dedupe_key) WHERE dedupe_key IS NOT NULL`. |
| `locations` | `locations` | Direct mapping (Karnataka & Bagalkote logistics hubs). |
| `reviews` | `reviews` | Direct mapping (`rating 1..5`). |
| `admin_logs` | `admin_logs` | Direct mapping (`admin_id`, `action`, `entity_type`, `entity_id`, `details`). |
| `food_quality_assessments` | `food_quality_assessments` | Direct mapping (all visual assessment enums and human inspection columns already exist in `schema.sql`). |
| `chatbot_logs` | **MISSING in `schema.sql`** | Create `chatbot_logs` table (migration DDL below). |
| `certificates` | **MISSING in `schema.sql`** | Create `certificates` table with unique index on `certificate_number` (migration DDL below). |

---

## 3. Pre-Cutover SQL Migration Script (`002_evolution_deltas.sql`)

```sql
-- Align existing schema.sql tables with runtime features added in Master Evolution
ALTER TABLE donations DROP CONSTRAINT IF EXISTS donations_status_check;
ALTER TABLE donations ADD CONSTRAINT donations_status_check
  CHECK (status IN ('available', 'matched', 'accepted', 'in_transit', 'delivered', 'completed', 'cancelled', 'expired'));

ALTER TABLE ngo_profiles
  ADD COLUMN IF NOT EXISTS is_available BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS operating_hours VARCHAR(50),
  ADD COLUMN IF NOT EXISTS dietary_preferences VARCHAR(20) NOT NULL DEFAULT 'all',
  ADD COLUMN IF NOT EXISTS serving_capacity_people INT NOT NULL DEFAULT 100;

ALTER TABLE delivery_records
  ADD CONSTRAINT uq_delivery_task UNIQUE (task_id);

ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS dedupe_key VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_user_dedupe
  ON notifications(user_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS chatbot_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  role VARCHAR(30) DEFAULT 'guest',
  language VARCHAR(10) NOT NULL DEFAULT 'en',
  intent VARCHAR(80) NOT NULL,
  query_text TEXT NOT NULL,
  response_text TEXT NOT NULL,
  rating INT CHECK (rating IN (-1, 1)),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS certificates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  certificate_number VARCHAR(100) UNIQUE NOT NULL,
  donation_id UUID REFERENCES donations(id) ON DELETE SET NULL,
  donor_id UUID NOT NULL REFERENCES donor_profiles(id) ON DELETE CASCADE,
  donor_name VARCHAR(255) NOT NULL,
  ngo_id UUID REFERENCES ngo_profiles(id) ON DELETE SET NULL,
  ngo_name VARCHAR(255),
  food_title VARCHAR(255) NOT NULL,
  quantity_kg DOUBLE PRECISION NOT NULL,
  meals_estimated INT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  revoked_reason TEXT,
  issued_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_certificates_number ON certificates(certificate_number);
CREATE INDEX IF NOT EXISTS idx_certificates_donor ON certificates(donor_id);
```

---

## 4. Phased Migration Strategy

### Phase A: Dual-Adapter Preparation (`DatabaseRepository` Interface)
1. Extract a promise-based (or repository-backed) interface mirroring `Database` methods in `backend/src/db/database.ts`.
2. Keep the JSON adapter (`JsonDatabaseStore`) as default when `STORAGE_DRIVER=json` (or when `DATABASE_URL` is unset).
3. Implement `PostgresDatabaseStore` using `pg.Pool` (`config.databaseUrl`) with PostGIS spatial queries:
   - `ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint($lng, $lat), 4326)::geography) / 1000.0` replacing JS Haversine loops in `MatchingEngine`.
   - `SELECT ... FOR UPDATE` transactions inside `acceptDonation` and `acceptTask` to guarantee zero race conditions under concurrent requests.

### Phase B: Backup & Idempotent ETL Seed Import
1. Snapshot production JSON file: copy `backend/data/foodrescue_db.json` with SHA-256 checksum to offline backup storage before touching PostgreSQL.
2. Provision PostgreSQL 15+ with `postgis` and `uuid-ossp`.
3. Run `schema.sql` + `002_evolution_deltas.sql`.
4. Run an idempotent ETL import script (`ON CONFLICT (id) DO NOTHING`) preserving original UUIDs, timestamps, bcrypt hashes, coordinates, and `geom` points.

### Phase C: Shadow Verification & Validation Checks
Before switching traffic to PostgreSQL, verify automated parity assertions between JSON and PostgreSQL:
- Row counts match across all 17 collections/tables.
- Sum of `quantity_kg` where `status IN ('completed', 'delivered')` matches identically.
- All `donor_profiles`, `ngo_profiles`, `volunteer_profiles`, and `donations` have valid `ST_IsValid(geom) = true` when coordinates exist.
- Login works for sample bcrypt hashes across `donor`, `ngo`, `volunteer`, and `admin`.

### Phase D: Rollback Plan
1. Keep the pre-cutover `foodrescue_db.json` snapshot immutable for at least 14 days.
2. During cutover window, if `STORAGE_DRIVER=postgres` fails health checks, revert env `STORAGE_DRIVER=json` and restart the backend container/process immediately, or export a compensating JSON snapshot via reverse ETL if post-cutover writes occurred.
