# FoodLoop — Smart Surplus Food Redistribution Platform

**Good Food. Better Futures.**

FoodLoop connects restaurants, hotels, college canteens, and event organisers with administrator-verified NGOs and volunteers to safely redistribute surplus food with traceable, single-use **QR handover verification**.

> **Prototype & Data Note:** This build includes a clearly labelled **synthetic demo dataset** (`isDemo: true`) alongside real MongoDB Atlas records. Synthetic metrics are never represented as real-world societal impact. FoodLoop is a coordination prototype, not a food-safety certification or payment platform.

---

## Architecture & Tech Stack

```text
foodloop/
  client/          # React 18 + Vite + TypeScript + Tailwind CSS v4 + TanStack Query
    public/images/ # Local editorial photography assets (zero broken external URLs)
    src/
      components/  # Logo, Modal, StatusBadge, WorkflowTimeline, NotificationBell, VoiceControls, FoodMap, QR modals
      contexts/    # AuthContext (HttpOnly cookie session), LanguageContext (en/kn/hi), ToastContext
      i18n/        # English, Kannada & Hindi translation dictionaries
      layouts/     # PublicLayout & DashboardLayout (mobile-first responsive sidebar)
      pages/       # Landing, Login, Register, Explore, Donor, NGO, Volunteer, Admin, Profile
      services/    # Fetch API wrapper with credentials: 'include'
      types/       # Shared TypeScript interfaces
      utils/       # Formatting, status metadata, image compression
  server/          # Node.js + Express + TypeScript + Mongoose
    src/
      config/      # Environment loader & MongoDB Atlas connection
      controllers/ # Auth, Donation, Request, Pickup, Handover (QR), Admin, Notification, Public
      middleware/  # JWT HttpOnly cookie auth, RBAC, Zod validation, Rate limiting, Error handler
      models/      # 8 MongoDB collections (Users, Organisations, Donations, Requests, Pickups, HandoverTokens, Notifications, AuditLogs)
      routes/      # Complete REST API router
      services/    # Atomic status recalculation, expiry sync, notifications, audit trail
      scripts/     # Seed script (idempotent + --reset) & E2E verification suite
      validators/  # Strict Zod request schemas
```

---

## Features Implemented

- **Public Landing Page:** Responsive editorial design with forest green / fresh lime / warm off-white palette, live MongoDB-backed impact statistics, Donate / Connect / Deliver workflow, role showcase, social impact highlights, and FAQ accordion.
- **Secure Authentication & RBAC:** Registration (`donor`, `ngo`, `volunteer` — public `admin` registration blocked), bcrypt password hashing, JWT in `HttpOnly` cookies, server-side role & verification guards.
- **Donor Dashboard:** Summary metrics, create/close surplus food donations with dietary tags, allergens, preparation/best-before/deadline validation, optional coordinates & compressed image upload, accept/reject NGO requests with atomic reservation, assign approved volunteers, generate QR handover pass.
- **NGO Dashboard & Discovery:** Admin verification gate (pending NGOs cannot request), search + category + dietary + quantity + deadline + optional geolocation radius filters, List/Map toggle, request submission & cancellation, live workflow timeline, QR handover pass display.
- **Volunteer Dashboard:** Access restricted to assigned pickup tasks only, pickup & NGO address details, OpenStreetMap route links, mark food collected, QR camera scanner (`html5-qrcode`) + manual code fallback.
- **Admin Dashboard:** Real-time metrics, Recharts analytics (7-day activity bar chart & category pie chart), NGO & volunteer verification queue (approve/reject with reason), user suspension/reinstatement, donation moderation (flag/unflag/remove), immutable audit logs.
- **Interactive Maps (Leaflet + OpenStreetMap):** Uses `https://tile.openstreetmap.org/{z}/{x}/{y}.png` with proper OpenStreetMap attribution. Gracefully handles missing coordinates and denied geolocation permission.
- **Single-Use QR Handover Engine:** Random token + 8-character fallback code (`FL-XXXX-XXXX`), stored strictly as SHA-256 hashes in MongoDB, configurable expiry (`QR_TOKEN_TTL_MINUTES`), zero PII inside QR payload, atomic single-use consumption preventing replay or duplicate verification.
- **Multilingual & Voice Accessibility:** English (`en`), Kannada (`kn`), and Hindi (`hi`) with persistent language preference, optional Web Speech API voice search & read-aloud with graceful browser/permission fallbacks.
- **In-App Notifications & Audit Trail:** Real-time unread notification bell for requests, decisions, assignments, pickups, handovers, and verification updates.

---

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js 20+ and npm 10+
- MongoDB Atlas cluster URI

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Configure Environment Variables
Copy `.env.example` values into `server/.env` (and optionally `client/.env`):

**`server/.env`**
```env
NODE_ENV=development
PORT=5001
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/
MONGODB_DB_NAME=foodloop
JWT_SECRET=<strong-random-secret>
JWT_EXPIRES_IN=7d
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax
CLIENT_ORIGIN=http://localhost:5173
QR_TOKEN_TTL_MINUTES=60

# Optional integrations (working dev fallbacks active when empty)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
GEOCODING_API_URL=
GEOCODING_API_KEY=
```

> **macOS Note:** Port `5001` is used by default because macOS AirPlay Receiver occupies port `5000`.
> **Security Note:** Never commit `.env` files and never expose `MONGODB_URI` or `JWT_SECRET` in frontend code.

### 4. Seed Synthetic Demo Data
```bash
npm run seed
# To reset and re-seed demo records:
npm --prefix server run seed -- --reset
```

### 5. Run Backend & Frontend
In two terminals:
```bash
# Terminal 1 — API Server (http://localhost:5001)
npm run dev:server

# Terminal 2 — React Frontend (http://localhost:5173)
npm run dev:client
```

### 6. Run Production Builds & Automated E2E Tests
```bash
npm run build
npm run test:e2e
```

---

## Demo Accounts (Synthetic Data)

Password for all seeded demo accounts: **`Password@123`**

| Role | Name / Organisation | Email | Status |
| --- | --- | --- | --- |
| **Admin** | Platform Administrator | `admin@foodloop.demo` | Active |
| **Donor** | Banyan Spice Kitchen | `donor@foodloop.demo` | Approved |
| **Donor** | Verdant Grand Hotel | `hotel@foodloop.demo` | Approved |
| **Donor** | BMSIT Campus Dining Hall | `canteen@foodloop.demo` | Approved |
| **NGO** | Asha Annadaan Trust | `ngo@foodloop.demo` | Approved |
| **NGO** | Hope Harbour Community Kitchen | `shelter@foodloop.demo` | Approved |
| **NGO** | Seva Sathi Foundation | `pending.ngo@foodloop.demo` | **Pending** (blocked from requesting) |
| **Volunteer** | Karthik Gowda | `volunteer@foodloop.demo` | Approved |
| **Volunteer** | Ananya Verma | `volunteer2@foodloop.demo` | Approved |
| **Volunteer** | Vikram Joshi | `pending.volunteer@foodloop.demo` | **Pending** |

---

## REST API Reference

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API health check |
| `GET` | `/api/public/stats` | Public | Live DB-backed landing statistics |
| `POST` | `/api/auth/register` | Public | Register `donor`, `ngo`, or `volunteer` |
| `POST` | `/api/auth/login` | Public | Authenticate & issue HttpOnly JWT cookie |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/auth/me` | Auth | Current user profile & org |
| `PATCH` | `/api/profile` | Auth | Update profile, org, or language |
| `GET` | `/api/donations` | Optional Auth | Discover/filter active donations (or `?mine=true`) |
| `POST` | `/api/donations` | Donor | Create donation listing |
| `GET` | `/api/donations/:id` | Optional Auth | Donation details (contact gated by auth) |
| `PATCH` | `/api/donations/:id` | Donor / Admin | Update or close listing |
| `GET` | `/api/donations/donor/summary` | Donor / Admin | Donor KPI metrics |
| `POST` | `/api/donations/:id/requests` | Approved NGO | Submit quantity request |
| `GET` | `/api/requests/my` | Auth | Requests scoped to current user role |
| `PATCH` | `/api/requests/:id/decision` | Donor / Admin | Atomic accept/reject |
| `PATCH` | `/api/requests/:id/cancel` | NGO / Admin | Cancel request (restores reserved qty if accepted) |
| `GET` | `/api/volunteers/approved` | Donor / Admin | List active approved volunteers |
| `POST` | `/api/requests/:id/assign-volunteer` | Donor / Admin | Assign volunteer to accepted request |
| `GET` | `/api/pickups/my` | Auth | Assigned pickups scoped by role |
| `PATCH` | `/api/pickups/:id/status` | Volunteer / Donor / Admin | Mark `picked_up` or `cancelled` |
| `POST` | `/api/handovers/:requestId/token` | Participant | Generate single-use QR + manual fallback code |
| `GET` | `/api/handovers/:requestId/status` | Participant | Handover verification status |
| `POST` | `/api/handovers/verify` | Participant | Atomically verify QR or manual code (rate-limited) |
| `GET` | `/api/notifications` | Auth | Fetch user notifications & unread count |
| `PATCH` | `/api/notifications/:id/read` | Auth | Mark notification read |
| `PATCH` | `/api/notifications/read-all` | Auth | Mark all notifications read |
| `GET` | `/api/admin/metrics` | Admin | KPI summary & chart datasets |
| `GET` | `/api/admin/verifications` | Admin | NGO & volunteer verification queue |
| `PATCH` | `/api/admin/verifications/:id` | Admin | Approve/reject application |
| `GET` | `/api/admin/users` | Admin | List all users |
| `PATCH` | `/api/admin/users/:id/status` | Admin | Suspend or reinstate user |
| `PATCH` | `/api/admin/donations/:id/moderate` | Admin | Flag, unflag, or remove listing |
| `GET` | `/api/admin/audit-logs` | Admin | Immutable audit trail |

---

## Missing External Credentials / Fallbacks

| Optional Integration | Current Status | Development Fallback |
| --- | --- | --- |
| Cloudinary Image Uploads | **Configured (`POST /api/uploads/image`)** | Signed SHA-1 server-side upload to `foodloop/donations` (auto-falls back to compressed Data URL when env vars are blank) |
| External Geocoding API | Not configured | Manual address entry + optional lat/lng fields + browser Geolocation button |
| Email / SMS (SMTP/Twilio) | Not configured | Full in-app notification centre persisted in MongoDB |

---

## Deployment Guide

### 1. MongoDB Atlas
1. Create a free M0 cluster on MongoDB Atlas.
2. Add a database user and configure Network Access allowlist for your Render host IPs (or `0.0.0.0/0` for demo prototyping).
3. Copy the SRV URI into `MONGODB_URI` on Render and set `MONGODB_DB_NAME=foodloop`.

### 2. Backend on Render
1. Create a **Web Service** pointing to the `server/` root directory.
2. **Build command:** `npm install && npm run build`
3. **Start command:** `npm run start`
4. Set environment variables: `NODE_ENV=production`, `PORT=5001`, `MONGODB_URI`, `MONGODB_DB_NAME=foodloop`, `JWT_SECRET`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`, `CLIENT_ORIGIN=https://<your-vercel-app>.vercel.app`.

### 3. Frontend on Vercel
1. Import the repo and set **Root Directory** to `client`.
2. **Build command:** `npm run build` | **Output directory:** `dist`
3. Add environment variable: `VITE_API_URL=https://<your-render-api>.onrender.com/api`
4. Optional SPA rewrite in `vercel.json`: route all non-file paths to `/index.html`.
