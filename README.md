# AnnaSetu – Smart Food Donation and Redistribution Platform
### Focused on Karnataka State & Bagalkote District Cluster

![AnnaSetu Editorial Design](https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=1200&auto=format&fit=crop&q=80)

---

## 🌟 Executive Summary

**AnnaSetu** (ಅನ್ನಸೇತು – "Bridge of Food") is a modern, responsive full-stack SaaS platform designed to eliminate food waste and fight hunger by bridging the logistical gap between surplus food generators (restaurants, banquet halls, hotels, bakeries) and community relief organizations (verified NGOs, orphanages, destitute shelters) via dedicated, GPS-guided volunteers.

Unlike conventional green donation templates, AnnaSetu is crafted with a **premium editorial SaaS aesthetic** featuring:
- **Primary Navy Blue**: `#17243A`
- **Coral Orange Accent**: `#F47745`
- **Warm Ivory / Off-White Canvas**: `#F7F5F0`
- **Soft Yellow Accents**: `#F4C96B`
- **Emerald Green (Trust & Verification)**: `#329B78`
- **Charcoal Typography**: `#263247`

---

## 🚀 Key Functional Modules

### 1. Donor Portal (`/donor/dashboard`)
- **Profile Management**: Business details, FSSAI verification license, address, and coordinates in Karnataka.
- **Surplus Food Posting**: Food title, category (Cooked Meals, Bakery, Produce, Dairy, Packaged, Beverages), weight in kg, portion count, 100% veg vs non-veg badge, preparation timestamp, expiry deadline, pickup deadline, special instructions, and image upload.
- **AI Matching Recommendations**: View instant match scores (e.g. `96% Match`) with detailed explanations (proximity, storage availability, refrigeration suitability, delivery feasibility).
- **Find Nearby NGOs**: Interactive locator displaying distance in km to all registered relief centers.
- **Track Pickups & Deliveries**: Live lifecycle updates (`AVAILABLE` ➔ `MATCHED` ➔ `ACCEPTED` ➔ `IN_TRANSIT` ➔ `DELIVERED` ➔ `COMPLETED`).
- **Impact Metrics**: Total food rescued (kg) and lifetime meals donated.

### 2. NGO Portal (`/ngo/dashboard`)
- **Verification & Profile**: Registration number, GPS coordinates, service area, and dietary preferences.
- **Storage & Capacity Management**: Dynamic capacity utilization bar with real-time free kg tracking and cold storage indicator.
- **Incoming Requests Feed**: Review incoming surplus food batches with algorithmic match scores; 1-click **Accept** or **Decline**.
- **Automated Volunteer Dispatch**: Accepting a batch immediately provisions a pickup task for nearby active volunteers.
- **Delivery Confirmation Protocol**: Verify incoming delivery with digital verification OTP, inspect condition notes, and confirm receipt into inventory.

### 3. Volunteer Portal (`/volunteer/dashboard`)
- **Mobility & Status**: Toggle availability (`Active & Ready` vs `Offline`) and choose vehicle type (Bike, Scooter, Car, Van).
- **Device GPS Geolocation**: Sync device location with `navigator.geolocation` or select from Bagalkote taluk hubs.
- **Task Feed & Claiming**: View nearby available pickup requests with road distance from current volunteer coordinates.
- **Turn-by-Turn OSRM Route Navigation**: Interactive Leaflet map displaying pickup location, NGO delivery location, and calculated road transit polyline with travel duration.
- **Step-by-Step Task Pipeline**:
  1. `Start Navigation (Heading to Donor)`
  2. `Arrive at Donor & Confirm Pickup` (Food condition check)
  3. `Start Heading to NGO Delivery Center`
  4. `Arrive at NGO & Handover with Verification Code`
- **Ratings & Achievements**: Track volunteer performance rating and completed rescue runs.

### 4. Karnataka & Bagalkote Interactive Map (`/map`)
- Powered by **Leaflet.js** and **OpenStreetMap CartoDB Voyager**.
- Geographical focus on Karnataka state with highlighted **Bagalkote district** boundary.
- **Dedicated search & filter for all 10 Bagalkote areas**:
  1. Bagalkote (City & Navanagar)
  2. Jamkhandi
  3. Mudhol
  4. Rabkavi-Banhatti
  5. Mahalingpur
  6. Badami
  7. Guledagudda
  8. Bilagi
  9. Hungund
  10. Ilkal
  - Plus regional hubs: Hubballi-Dharwad, Belagavi, Bengaluru.
- Custom styled SVG markers for NGOs (Emerald), Donors (Navy), Volunteers (Coral), and Active Surplus batches (Red-orange).
- Interactive popup cards with available capacity, contact numbers, and distance.
- Integrated **OSRM Route Planner**: Select any Donor and destination NGO to generate road polyline, distance (km), and estimated travel time.

### 5. Administrator Portal (`/admin/dashboard`)
- **System-Wide Analytics**: Food rescued (kg), meals provided, active deliveries, registered users.
- **Recharts Data Visualizations**: Monthly food rescue trends line chart, category distribution donut chart, and district-wise entity bar chart.
- **User & Entity Moderation**: Searchable user table with 1-click **Approve NGO Verification** and **Suspend / Reactivate User**.
- **Audit Logs Trail**: Real-time logging of user logins, NGO approvals, and state changes.
- **Demo Data Re-seeder**: 1-click reset button to refresh the database with realistic Karnataka test data.

---

## 🎯 Smart Matching Algorithm (Weighted Scoring)

When a donor creates a donation, the system ranks all verified NGOs in real time:

$$\text{Total Match Score} = S_{\text{distance}} + S_{\text{capacity}} + S_{\text{category}} + S_{\text{expiry}}$$

| Criterion | Weight | Scoring Mechanism |
|---|---|---|
| **Distance ($S_{\text{distance}}$)** | 40% | $\le 3\text{ km} \rightarrow 40\text{ pts}$, $\le 8\text{ km} \rightarrow 32\text{ pts}$, $\le 20\text{ km} \rightarrow 24\text{ pts}$, $\le 40\text{ km} \rightarrow 15\text{ pts}$ |
| **Capacity ($S_{\text{capacity}}$)** | 25% | Full capacity fit: $25\text{ pts}$; Partial ($\ge 70\%$): $14\text{ pts}$; Insufficient: $0\text{ pts}$ |
| **Category Compatibility ($S_{\text{category}}$)** | 20% | Accepted food category match: $15\text{ pts}$; Cold storage capability for dairy/chilled food: $+5\text{ pts}$ |
| **Expiry Urgency ($S_{\text{expiry}}$)** | 15% | Time remaining until deadline vs estimated transit time: $15\text{ pts}$ |

---

## 🔑 Demo Login Credentials

The application is pre-seeded with realistic Karnataka accounts so all 4 roles can be demonstrated immediately:

| Role | Email | Password | Features / Focus |
|---|---|---|---|
| **Donor** | `donor@foodrescue.in` | `Password123!` | Basaveshwara Grand Restaurant, Navanagar, Bagalkote |
| **NGO** | `ngo@foodrescue.in` | `Password123!` | Annapoorna Seva Trust, Vidyagiri, Bagalkote |
| **Volunteer** | `volunteer@foodrescue.in` | `Password123!` | Basavaraj Patil (Bike, Active in Navanagar) |
| **Administrator** | `admin@foodrescue.in` | `Admin123!` | Karnataka State Control Officer |

> **Note**: You can also use the **1-Click Quick Demo Login buttons** on the `/login` screen to sign in instantly without typing credentials, or register any fresh custom user on `/register`!

---

## 🛠️ Architecture & Tech Stack

```
d:\112\
├── frontend/                    # Standalone React 18 + Vite Frontend
│   ├── src/
│   │   ├── components/          # Leaflet map, badges, modals, navbar, footer, ThemeToggle
│   │   ├── contexts/            # Global AuthContext, LanguageContext, ThemeContext
│   │   ├── i18n/                # Multilingual translations (en, kn, hi)
│   │   ├── pages/               # Landing, Login, Register, Dashboards, Map, FreshCheck AI
│   │   ├── services/            # Fetch API client (VITE_API_URL configurable)
│   │   └── types/               # TypeScript interfaces & enums
│   ├── .env.example             # Frontend environment template (VITE_API_URL)
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js       # Editorial + dark mode palette configuration
│   └── vite.config.ts           # Vite proxy & bundler settings
│
└── backend/                     # Standalone Node.js + Express Backend API
    ├── src/
    │   ├── controllers/         # Auth, Donation, NGO, Volunteer, Map, Admin, FreshCheck
    │   ├── db/
    │   │   ├── database.ts      # Embedded JSON DB store (foodrescue_db.json)
    │   │   ├── schema.sql       # Full PostgreSQL / PostGIS DDL with spatial indexes
    │   │   └── seedData.ts      # Bagalkote & Karnataka pre-seeded data
    │   ├── middleware/          # JWT auth & Role-Based Access Control (RBAC)
    │   ├── services/            # MatchingEngine, RoutingService, FreshCheckVision, AI
    │   └── index.ts             # Express HTTP & Socket.IO server
    ├── .env.example             # Backend environment template
    ├── test_integration.js      # Backend API integration test suite
    └── package.json
```

---

## 🏃 Quick Start Instructions

### Prerequisites
- Node.js (v18+)
- npm (v9+)

### 1. Backend Setup & Run (`backend/`)
```bash
cd backend
npm install
cp .env.example .env   # Configure PORT, JWT_SECRET, optional GEMINI_API_KEY
npm run build
npm run dev            # Development with hot-reload (or `npm start` for production)
```
- Backend API runs on **`http://localhost:5000`**

### 2. Frontend Setup & Run (`frontend/`)
```bash
cd frontend
npm install
cp .env.example .env   # Optional: set VITE_API_URL for separate production hosting
npm run build
npm run dev            # Vite dev server on http://localhost:3000
```
- Frontend UI runs on **`http://localhost:3000`**
- In local development (`VITE_API_URL` empty), Vite proxies `/api`, `/uploads`, and `/socket.io` to `VITE_API_PROXY_TARGET` (default `http://localhost:5000`).
- When deploying frontend and backend separately (e.g., Vercel + Render), set `VITE_API_URL` in `frontend/.env` to your deployed backend URL.

---

## 🌐 Complete REST API Reference

| Endpoint | Method | Role | Description |
|---|---|---|---|
| `/api/auth/login` | `POST` | Public | Authenticate user & issue JWT |
| `/api/auth/register` | `POST` | Public | Register new Donor, NGO, or Volunteer |
| `/api/auth/me` | `GET` | Authenticated | Get current authenticated profile |
| `/api/donations` | `GET` | Public | List surplus food batches with filters |
| `/api/donations` | `POST` | Donor | Create donation with food photo & expiry |
| `/api/donations/:id/matches`| `GET` | Donor | Get ranked matching NGOs with scores |
| `/api/donations/user/dashboard` | `GET` | Donor | Donor impact metrics and active donations |
| `/api/ngo/dashboard` | `GET` | NGO | NGO dashboard, pending requests, and capacity |
| `/api/ngo/accept` | `POST` | NGO | Accept donation & auto-assign volunteer task |
| `/api/ngo/confirm-received` | `POST` | NGO | Verify OTP delivery & log received inventory |
| `/api/volunteer/dashboard` | `GET` | Volunteer | Volunteer tasks, active route, and stats |
| `/api/volunteer/accept-task` | `POST` | Volunteer | Claim delivery task |
| `/api/volunteer/update-task-status` | `POST` | Volunteer | Update status (`picked_up`, `delivered`) |
| `/api/map/data` | `GET` | Public | Fetch all Karnataka & Bagalkote map markers |
| `/api/map/route` | `GET` | Public | Calculate OSRM road route geometry & time |
| `/api/admin/overview` | `GET` | Admin | Comprehensive analytics & Recharts data |
| `/api/admin/ngos/:id/verify` | `POST` | Admin | Approve or reject NGO registration |
| `/api/admin/reset-demo-data` | `POST` | Admin | Reset to clean Karnataka seed state |

---

## 🛡️ Security & Reliability Features
- **Stateless JWT Authorization**: Tokens signed with 256-bit secret and verified via middleware.
- **Bcrypt Password Encryption**: Industry-standard salt hashing prevents credential exposure.
- **Role-Based Protection**: Endpoint and UI route gating ensures users only access sanctioned features.
- **Zero-Friction Fallback Routing**: Robust geometry generator handles OSRM rate limits seamlessly.
- **FSSAI Compliance Architecture**: Digital verification code confirms authentic receipt before donation is marked complete.
