# FoodLoop — Complete Features & Step-by-Step Access Guide

**Tagline:** Good Food. Better Futures.  
**Live Frontend:** http://localhost:5173  
**Live Backend API:** http://localhost:5001

> **Note:** All seeded demo accounts and sample listings are marked with a **`Demo Data`** badge (`isDemo: true`) so synthetic prototype records are clearly separated from real impact.

---

## Quick Demo Login Credentials

Password for every seeded demo account: **`Password@123`**

| Role | Name / Organisation | Email | Status | Dashboard URL |
| --- | --- | --- | --- | --- |
| **Admin** | Aarav Kulkarni (Admin) | `admin@foodloop.demo` | Active | `/admin` |
| **Donor** | Banyan Spice Kitchen | `donor@foodloop.demo` | Approved | `/donor` |
| **Donor** | Verdant Grand Hotel | `hotel@foodloop.demo` | Approved | `/donor` |
| **Donor** | BMSIT Campus Dining Hall | `canteen@foodloop.demo` | Approved | `/donor` |
| **NGO** | Asha Annadaan Trust | `ngo@foodloop.demo` | Approved | `/ngo` |
| **NGO** | Hope Harbour Community Kitchen | `shelter@foodloop.demo` | Approved | `/ngo` |
| **NGO (Pending)** | Seva Sathi Foundation | `pending.ngo@foodloop.demo` | Pending Review | `/ngo` |
| **Volunteer** | Karthik Gowda | `volunteer@foodloop.demo` | Approved | `/volunteer` |
| **Volunteer** | Ananya Verma | `volunteer2@foodloop.demo` | Approved | `/volunteer` |
| **Volunteer (Pending)** | Vikram Joshi | `pending.volunteer@foodloop.demo` | Pending Review | `/volunteer` |

---

## 1. Public Landing Page

**URL:** `http://localhost:5173/`

**Features included:**
- Branded responsive navigation bar with Language Switcher and role-aware Dashboard/Sign In buttons.
- Hero section (*"Turning Surplus Food Into Someone's Next Meal."*) with editorial photography and primary/secondary CTAs.
- **Live Platform Activity** counters pulled directly from MongoDB (`Active Listings`, `Completed Handovers`, `Units Redistributed`, `Verified NGOs`, `Approved Volunteers`).
- **How FoodLoop Works** 3-step breakdown (`Donate → Connect → Deliver`).
- **Role Showcase** (`Donors`, `NGOs & Shelters`, `Volunteers`) with direct registration links.
- **Social Impact & Safety Highlights**.
- **Interactive FAQ Accordion**.
- Footer with navigation, safety notice, and OpenStreetMap attribution.

**Steps to access:**
1. Open **http://localhost:5173/** in your browser.
2. Click top navbar links (`How It Works`, `Impact`, `Explore Food`, `FAQ`) to jump to sections or navigate.
3. Click any FAQ question to expand/collapse its answer.
4. Click **Donate Food** to jump to `/register?role=donor`, or **Find Food** to jump to `/explore`.

---

## 2. Authentication & Role-Based Access Control

**URLs:** `http://localhost:5173/login` and `http://localhost:5173/register`

**Features included:**
- Secure registration for **Donor**, **NGO / Shelter**, and **Volunteer** roles (public **Admin** registration is blocked on the backend).
- Password hashing with `bcryptjs` and session persistence using **HttpOnly JWT cookies** (no auth tokens stored in `localStorage`).
- **Quick-fill Demo Accounts** sidebar on the Login page for fast evaluation.
- Pending verification gate: newly registered NGOs and Volunteers remain `pending` until an Admin approves them.
- Protected routes that redirect unauthenticated users to `/login` and keep users inside their permitted role dashboard.

**Steps to access:**
1. Click **Sign In** (`/login`) or **Get Started** (`/register`).
2. **To register a new account:**
   - Select **Donor**, **NGO / Shelter**, or **Volunteer** at the top of `/register`.
   - Fill in Name, Email, Password (min 8 characters), and role-specific organisation or vehicle fields.
   - Click **Create Account**. You are logged in and redirected to your role dashboard.
3. **To log in with a demo account:**
   - Go to `/login`.
   - Click any card under **Demo Accounts** (`Donor`, `NGO (Verified)`, `Volunteer`, or `Admin`) to auto-fill credentials, then click **Sign In**.
   - To test a pending NGO, type `pending.ngo@foodloop.demo` and `Password@123`.
4. **To sign out:** Click **Sign Out** in the sidebar (or the logout icon in the top navbar on public pages).

---

## 3. Multilingual Support & Voice Accessibility

**Available on:** All public pages and all dashboards

**Features included:**
- Three built-in languages: **English (`en`)**, **Kannada (`ಕನ್ನಡ` / `kn`)**, and **Hindi (`हिन्दी` / `hi`)**.
- Language preference persists across reloads and syncs to the user's MongoDB profile when signed in.
- **Voice Search** (Web Speech API) on food discovery search bars with microphone permission handling and text fallback.
- **Read Aloud** (Speech Synthesis API) on food listing cards, donation detail modals, and volunteer pickup tasks.

**Steps to access:**
1. Click the **globe language dropdown** in the top navigation bar (or dashboard header).
2. Choose **English**, **ಕನ್ನಡ**, or **हिन्दी** — interface labels update immediately.
3. On `/explore` or `/ngo`, click the **microphone icon** beside the search bar to speak a food name or area (allow microphone permission if prompted; text search always works as fallback).
4. Click **Read aloud** on any food card, detail modal, or volunteer pickup task to hear the summary spoken in your selected language. Click **Stop** to cancel playback.

---

## 4. Public & NGO Food Discovery + Interactive Map

**URL:** `http://localhost:5173/explore` (also embedded inside `/ngo` → **Browse Food** tab)

**Features included:**
- Real-time list of active, non-expired surplus food listings with remaining quantity.
- **Search** by food name, description, area, or city (with Voice Search).
- **Filters:** Food Category, Dietary Preference (`Vegetarian`, `Vegan`, `Gluten-Free`, `Halal`), Collection Deadline (`Within 3/6/12/24 hours`), Minimum Quantity, and optional **Near Me** radius filter (`5 / 15 / 30 km`).
- **List View / Map View toggle** powered by **Leaflet + React Leaflet** using OpenStreetMap tiles (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`) with attribution.
- Graceful handling of missing coordinates (banner shows count of listings without pins while keeping them visible in List View).
- **Privacy protection:** Approximate neighbourhood shown publicly; exact pickup gates and phone numbers unlock only after an NGO request is accepted.
- **Food Detail Modal** showing prepared time, best-before time, collection deadline, allergens, dietary tags, and NGO request form.

**Steps to access:**
1. Open **http://localhost:5173/explore** (or sign in as NGO and use the **Browse Food** tab).
2. Type in the search bar or use the **microphone icon** to filter.
3. Adjust **Category**, **Dietary**, **Deadline**, or **Min Qty** dropdowns/inputs.
4. Click **Near Me** to optionally grant browser location permission and enable the distance radius filter.
5. Click **Map View** to inspect pins on the OpenStreetMap map. Click any pin to open its popup, click **View Details** for full info, or click **Route** to open OpenStreetMap directions.
6. Switch back to **List View** to view all listings including those without GPS coordinates (such as the demo `Sealed Milk Cartons & Yogurt Cups` listing).

---

## 5. Donor Dashboard

**URL:** `http://localhost:5173/donor`  
**Demo login:** `donor@foodloop.demo` / `Password@123` (or `hotel@foodloop.demo` / `canteen@foodloop.demo`)

**Features included:**
- Live KPI cards: **Total Donations**, **Active Listings**, **Pending Requests**, **Completed Handovers**.
- **Create Donation** modal with Zod validation: Food Name, Description, Category, Quantity, Unit, Prepared At, Safe Collection Deadline, Best-Before Time, Pickup Address, Area/City, optional Latitude/Longitude (+ **Use current location** button), Dietary Tags, Allergens, client-side compressed Image Upload, Pickup Instructions, and mandatory **Food-Safety Declaration** checkbox.
- **NGO Requests tab:** View incoming requests, **Accept** (atomically reserves quantity and prevents concurrent over-allocation) or **Reject**, **Assign / Reassign Approved Volunteer**, view live **Workflow Timeline**, and open **QR Handover Pass**.
- **My Listings tab:** Monitor all published donations, remaining vs. total quantities, deadlines, and **Close Listing** for eligible active listings.

**Steps to access:**
1. Sign in with `donor@foodloop.demo` / `Password@123` — lands on `/donor`.
2. Click **Create Donation** (top-right forest green button).
   - Fill all required fields (ensure Safe Collection Deadline is in the future and Best-Before is not earlier than Prepared At).
   - Optionally attach a food photo (auto-compressed) and coordinates.
   - Tick the **food-safety declaration** checkbox and click **Publish Donation**.
3. Open **My Listings** to confirm the new donation appears with status `Available`.
4. Open **NGO Requests** (sign in as `canteen@foodloop.demo` to immediately see a pending request from Hope Harbour Community Kitchen).
   - Click **Accept** to atomically reserve the requested quantity (or **Reject** to decline).
   - Click **Assign Volunteer**, pick an approved volunteer (e.g., `Karthik Gowda`), add optional pickup notes, and click **Confirm Assignment**.
   - Click **QR Handover** to display the single-use handover QR pass and manual code.

---

## 6. NGO Dashboard

**URL:** `http://localhost:5173/ngo`  
**Demo logins:**
- Verified NGO: `ngo@foodloop.demo` / `Password@123` (or `shelter@foodloop.demo`)
- Pending NGO (to test verification lock): `pending.ngo@foodloop.demo` / `Password@123`

**Features included:**
- KPI cards: **Pending Approval**, **Active Pickups**, **Completed Receipts**.
- **Pending Verification Banner:** Unverified NGOs see an alert and are blocked by the backend from submitting food requests.
- **Browse Food tab:** Full discovery & map interface with inline **Request Food** flow.
- **My Requests tab:** Track request status with visual **Workflow Timeline**, view donor contact/address (unlocked once accepted), see assigned volunteer info, **Cancel** pending/accepted requests (returns reserved quantity to the donation), and click **Show QR Handover Pass**.

**Steps to access:**
1. Sign in with `ngo@foodloop.demo` / `Password@123` — lands on `/ngo`.
2. In **Browse Food**, click **Request Food** on any available listing.
3. Enter a quantity (`≤ remainingQuantity`) and an optional message to the donor, then click **Submit Food Request**.
4. Switch to **My Requests** to track the request (`Requested → Accepted → Pickup Assigned → Picked Up → Handed Over`).
5. For any accepted/assigned/picked-up request, click **Show QR Handover Pass** to display the QR code and 8-character manual code for the volunteer.
6. *(Optional verification test)* Sign in as `pending.ngo@foodloop.demo`, open any listing, and confirm the UI and API block requesting until an Admin approves the organisation.

---

## 7. Volunteer Dashboard

**URL:** `http://localhost:5173/volunteer`  
**Demo login:** `volunteer@foodloop.demo` / `Password@123` (has an active assigned pickup task)

**Features included:**
- KPI cards: **Assigned Pickups**, **In Transit**, **Completed Deliveries**.
- Strictly scoped: volunteers only see pickup tasks assigned specifically to them.
- Split pickup & drop-off cards showing **Donor** address/contact/instructions and **Recipient NGO** address/contact, each with an **Open Map Route** link to OpenStreetMap directions.
- **Read Aloud** button for hands-free pickup summaries.
- **Mark Collected** button transitioning `pickup_assigned → picked_up`.
- **Verify Handover** modal supporting both **Scan Camera QR** (`html5-qrcode`) and **Manual Code** fallback (`FL-XXXX-XXXX`).

**Steps to access:**
1. Sign in with `volunteer@foodloop.demo` / `Password@123` — lands on `/volunteer`.
2. Inspect the assigned pickup (`Conference Paneer Curry & Jeera Rice`), pickup/delivery cards, and **Open Map Route** links.
3. Click **Mark Collected** once food is picked up — status updates to `Picked Up` and notifies both donor and NGO.
4. Click **Verify Handover** to open the verification modal:
   - Choose **Scan Camera QR** to scan the QR pass shown by the NGO/Donor, **OR**
   - Choose **Manual Code**, type the `FL-XXXX-XXXX` fallback code from the QR Handover Pass, and click **Verify & Complete Handover**.
5. Confirm the success confirmation screen appears and the task moves to `Handed Over`. Attempting to reuse the same code or enter an invalid code is rejected by the server.

---

## 8. QR-Based Handover System

**Available from:** Donor (`/donor`), NGO (`/ngo`), and Volunteer (`/volunteer`) dashboards for requests in `accepted`, `pickup_assigned`, or `picked_up` status.

**Security features:**
- Unique random cryptographic token + 8-character manual fallback code (`FL-XXXX-XXXX`).
- Stored in MongoDB **only as SHA-256 hashes** (`tokenHash`, `shortCodeHash`).
- **Zero personal information** encoded inside the QR code (payload is strictly `{ "v": 1, "t": "<random-token>" }`).
- Live expiry countdown (default `60 minutes`, configurable via `QR_TOKEN_TTL_MINUTES`).
- Regenerating a fresh code automatically revokes all prior unused codes for that request.
- Atomic single-use consumption blocks replay, duplicate verification, expired tokens, revoked tokens, and mismatched request IDs.

**Steps to test end-to-end:**
1. Sign in as Donor (`hotel@foodloop.demo`) or NGO (`ngo@foodloop.demo`), open the active assigned request, and click **QR Handover** / **Show QR Handover Pass**.
2. Note the live QR code, countdown timer, and copyable **Manual Fallback Code** (`FL-XXXX-XXXX`).
3. Sign in as Volunteer (`volunteer@foodloop.demo`), click **Verify Handover**, and scan the QR or paste the manual code.
4. Re-submit the same code a second time to verify the server rejects reuse (`409 Conflict`).

---

## 9. Admin Dashboard & Analytics

**URL:** `http://localhost:5173/admin`  
**Demo login:** `admin@foodloop.demo` / `Password@123`

**Features included:**
- KPI cards: **Total Users** (breakdown by role), **Pending Verifications**, **Active Donations**, **Completed Handovers** (with units redistributed).
- **Analytics tab:** Interactive Recharts visualizations — 7-Day Donation & Handover Activity bar chart and Surplus Listings by Food Category pie chart.
- **Verifications tab:** Review pending NGO & Volunteer applications with registration references and approve or reject them (sends in-app notification + logs audit entry).
- **Users tab:** View all accounts with role, verification status, and account status; **Suspend** or **Reinstate** non-admin accounts.
- **Donations tab:** Monitor all listings across statuses; **Flag**, **Unflag**, or **Remove** inappropriate listings.
- **Audit Logs tab:** Immutable chronological table of registrations, donations, requests, atomic acceptances, volunteer assignments, QR generations/verifications, approvals, and moderations.

**Steps to access:**
1. Sign in with `admin@foodloop.demo` / `Password@123` — lands on `/admin`.
2. View the charts under **Analytics**.
3. Click **Verifications** to see pending applications (`Seva Sathi Foundation` NGO and `Vikram Joshi` Volunteer). Click **Approve** or **Reject**.
4. Click **Users** to suspend/reinstate test accounts.
5. Click **Donations** to flag, unflag, or remove listings.
6. Click **Audit Logs** to inspect every recorded platform action with actor, role, entity, timestamp, and metadata note.

---

## 10. In-App Notifications

**Available on:** All authenticated dashboards (bell icon in top-right header)

**Triggers:**
- New NGO donation request (notifies donor)
- Request accepted / rejected (notifies NGO)
- Request or donation cancelled (notifies affected party)
- Volunteer assigned (notifies volunteer & NGO)
- Pickup marked collected (notifies donor & NGO)
- Handover verified & completed (notifies donor, NGO & volunteer)
- Verification approved / rejected & account status changes (notifies user)
- Donation moderated (notifies donor)

**Steps to access:**
1. Sign in to any dashboard and look at the **bell icon** in the top-right header (green badge shows unread count).
2. Click the bell to open the notification dropdown.
3. Click an individual notification to mark it read, or click **Mark all read**.

---

## 11. Profile & Account Settings

**URL:** `http://localhost:5173/profile` (accessible from the sidebar or top-right avatar badge)

**Features included:**
- Edit Full Name, Private Phone, and Preferred Language (`en`, `kn`, `hi`).
- For **Donors / NGOs:** Edit Organisation Name, Area, City, and Full Address.
- For **Volunteers:** Edit Service Area, Vehicle / Transport info, and Availability window.
- Displays current Role, Verification badge, and Demo badge.

**Steps to access:**
1. Sign in and click **Profile & Settings** in the left sidebar (or your name badge in the top-right header).
2. Update any field and click **Save Changes**.

---

## 12. Automated Testing & CLI Commands

Run from `/Users/pohorrid/Desktop/foodloop`:

| Action | Command |
| --- | --- |
| Start backend dev server | `npm run dev:server` |
| Start frontend dev server | `npm run dev:client` |
| Build backend & frontend | `npm run build` |
| Seed demo data (first time) | `npm run seed` |
| Reset & re-seed demo data | `npm --prefix server run seed -- --reset` |
| Run full E2E API & security suite | `npm run test:e2e` |

**What `npm run test:e2e` verifies automatically:**
- Health & public stats endpoints
- Invalid login & unauthenticated access rejected (`401`)
- Public admin registration blocked (`400`)
- Expired donation creation rejected (`400`)
- Pending NGO blocked from requesting (`403`)
- Admin approval of NGOs & volunteers
- Duplicate & over-quantity request prevention (`400` / `409`)
- **Concurrent acceptance race condition** (`[200, 409]` atomic reservation check)
- Volunteer assignment & `picked_up` status transition
- Invalid QR rejection (`400`), zero-PII QR generation, single-use verification, and duplicate QR / manual code reuse blocking (`409`)
- Immutable audit log recording
