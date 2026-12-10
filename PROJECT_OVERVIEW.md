# ShareLocal — Project Overview & Technical Guide

> **Tagline:** *Own less. Share more. Live better.*  
> **Tagline Idea / Core Philosophy:** *Something one neighbour rarely uses could be exactly what someone nearby needs right now.*

---

## 1. What Is ShareLocal?

**ShareLocal** is a full-stack, hyperlocal community resource-sharing and local services platform built with the **MERN stack (MongoDB, Express.js, React 18, Node.js)** and **Socket.IO**.

Instead of splitting neighbourhood activity across separate apps for giveaways, classifieds, rentals, campus groups, and local services, ShareLocal unifies **five exchange modes** inside one trust-first platform designed for neighbourhoods, residential societies, colleges/universities, and workplaces:

| Mode | Purpose | Pricing & Terms | Completion Flow |
|---|---|---|---|
| **Give Away (`give`)** | Free items you no longer need | Always free (`₹0`) | 4-digit Handover PIN + dual confirmation |
| **Lend (`lend`)** | Free temporary item loans | Free (`₹0`), optional refundable deposit + min/max duration | Handover PIN → Return Initiation → Return PIN inspection |
| **Rent (`rent`)** | Paid short-term equipment rental | Rate per hour / day / week + optional deposit | Handover PIN → Return Initiation → Return PIN inspection |
| **Buy & Sell (`sell`)** | Affordable local second-hand goods | Fixed or negotiable price (`UPI` / `Cash`) | Handover PIN + condition verification + dual confirmation |
| **Local Services (`service`)** | Tutoring, repairs, photography, coding, etc. | Free or paid (`flat`, `per_hour`, `per_session`, `negotiable`); in-person or online | Dual completion confirmation (PIN required for in-person services) |

---

## 2. Key Implemented Features

### A. Real Authentication, Email OTP & Role-Based Security
- **Email Verification:** New accounts require a **6-digit SHA-256-hashed OTP** (`15-minute` expiry) sent via **Brevo SMTP (Nodemailer)** before users can publish listings, create circles, post needs, send requests, or start chats.
- **Real Email Enforcement:** Registration validates email syntax and checks DNS MX records while blocking known disposable/dummy domains (`example.com`, `mailinator.com`, etc.).
- **Dual-Token Sessions:** Short-lived JWT access tokens (`15m`, held in client memory) paired with `7d` refresh tokens stored in `HttpOnly` cookies (`SameSite=None; Secure` in production, `SameSite=Lax` in development) with automatic Axios `401` token refresh.
- **Password Recovery & Account Controls:** OTP-based password reset (`/forgot-password`), password change, account deactivation, and permanent deletion.

### B. Hyperlocal Location Discovery (Zero Hardcoded Cities)
- **Live Location Resolution:** Supports browser **GPS (`navigator.geolocation`) + OpenStreetMap Nominatim reverse geocoding**, **multi-provider IP geolocation** (`GET /api/v1/location/ip`), manual city forward-geocoding, and saved user profile location.
- **MongoDB Geospatial Queries:** Uses `2dsphere` indexes and Haversine calculations to filter listings and need requests within configurable radii (`2 km`, `5 km`, `10 km`, `25 km`, etc.) and sort nearest-first.
- **Coordinate Privacy Protection:** Exact `[longitude, latitude]` residential coordinates are stripped from public API responses (`location: { type: 'Point' }`) for non-owners while still exposing rounded `distanceKm`.

### C. Listings Marketplace & Cloudinary Media
- **Mode-Strict Validation:** Zod schemas enforce alignment between `listingType` (`item` vs `service`), `exchangeMode`, and pricing (`amount`, `unit`, `depositRequired`).
- **Image Uploads:** Multer memory upload streams listing photos (up to 6 files) and user avatars directly to **Cloudinary** (auto-cropped and WebP/format-optimized), with local `/uploads` fallback when Cloudinary credentials are absent.
- **Visibility Scoping:** Listings can be `public` or `community_only`.

### D. Institutions & Community Circles (`/communities`)
- Users can create or join **`college`**, **`university`**, **`neighbourhood`**, **`workplace`**, or **`interest`** circles.
- **Four Verification Policies:**
  1. `open` — instant join
  2. `invite_code` — private invite code required
  3. `domain_email` — institutional email domain check + 6-digit OTP verification (e.g., `@college.edu`), automatically verifying institutional affiliation
  4. `admin_approval` — circle admins/moderators approve or decline pending member requests
- **Strict Access Control:** `community_only` listings are excluded from public discovery and return `403 Forbidden` to non-members on direct detail lookups.

### E. Request → Atomic Reservation → PIN-Verified Exchange Lifecycle
- **Atomic Locking:** Accepting a request for a physical item atomically sets the listing status to `reserved` and automatically declines competing pending requests.
- **4-Digit Handover & Return PINs:** Every in-person exchange generates a private `handoverPin` (and `returnPin` for `lend`/`rent`) shown to the requester/borrower and entered by the provider at meetup to verify physical handover and return inspection.
- **Meetup Planner & Timeline:** Built-in meetup location/time coordination, full audit `timeline`, cancellation with automatic listing restoration, and dispute flagging.

### F. Earned Reputation, Reviews & Trust Score (`0–100%`)
- Every new account starts at **`0%` Trust Score** (zero fake prefilled scores) and earns points purely through verified actions:
  - Verification & Profile (`+15` verified email, `+5` phone, `+5` bio, `+5` institutional verification — max `30 pts`)
  - Completed Exchanges (`+8` per completed exchange, capped at `5` exchanges — max `40 pts`)
  - Peer Reviews (confidence-weighted star rating `1–5` only allowed after an exchange reaches `completed` — max `30 pts`)
  - Reliability Penalties (`-10` per post-accept cancellation, `-15` per damaged return)

### G. Real-Time Chat, In-App Notifications & Need Requests Board
- **Socket.IO Messaging (`/messages`):** JWT-authenticated Socket.IO connections (`io.use`) that verify conversation membership before joining `conversation_<id>` rooms and push `new_message` events in real time.
- **Persistent Notifications + Live Bell:** MongoDB `Notification` records paired with real-time `new_notification` pushes into `user_<userId>` rooms and a Navbar bell dropdown (`unread` badge, mark-read, mark-all-read, delete) triggered on requests, PIN handovers/returns, reviews, community approvals, and need responses.
- **Public "Looking For" / Needs Board (`/needs`):** Neighbours publish items or services they could not find nearby (with mode, urgency, budget cap, and geospatial distance); other members reply with offers or linked listings, and seekers mark requests `fulfilled` or `closed`.

### H. Admin & Moderation Panel (`/admin`)
- Protected by `protect` + `restrictTo('admin', 'moderator')` middleware on backend and `AdminRoute` on frontend.
- Admin accounts are promoted strictly server-side via `ADMIN_EMAILS` in `.env` (for verified users) or by an existing `admin`.
- Supports live platform metrics, user management (ban/unban, verify institution, promote/demote roles), safety reports queue (`pending` → `resolved` / `dismissed`), active exchange dispute mediation, and listing moderation/takedown.

---

## 3. Architecture & Technology Stack

| Layer | Technologies Used |
|---|---|
| **Backend Runtime & API** | Node.js (`>=20`, ES Modules), Express `4.19.2`, Mongoose `8.4.4`, Zod `3.23.8` |
| **Database** | MongoDB Atlas with `2dsphere` geospatial indexes & weighted text search indexes |
| **Authentication & Security** | `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `express-mongo-sanitize`, `cookie-parser`, `validator` |
| **Real-Time Engine** | Socket.IO `4.7.5` (JWT handshake authentication + isolated user/conversation rooms) |
| **Media & Email** | Cloudinary `v2`, Multer `1.4`, Nodemailer `6.9` (Brevo SMTP relay) |
| **Frontend Application** | React `18.3.1`, Vite `5.3.4`, Tailwind CSS `3.4.6`, React Router `6.24.1`, TanStack Query `5.50.1`, Axios `1.7.2`, React Hook Form + Zod, Lucide Icons, React Hot Toast |
| **Automated Testing** | Jest `29.7.0` + Supertest `7.0.0` |

---

## 4. Application Routes & API Structure

### Frontend Pages (`sharelocal/client/src/App.jsx`)
| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Landing page showcasing live categories, modes, and local sharing overview |
| `/explore` | Public | Marketplace discovery with text search, mode/condition/price filters, and distance radius |
| `/listings/:id` | Public (scoped if `community_only`) | Listing details, distance, owner trust profile, request modal, chat link, report modal |
| `/communities` | Public | Discover, search, create, and join campus/neighbourhood circles |
| `/communities/:id` | Public / Member | Circle feed, private community-only listings, member roster, admin approvals |
| `/needs` | Public (post requires verified account) | "Looking For" neighbourhood need requests board & offer replies |
| `/safety` | Public | Meetup safety guidelines and Handover/Return PIN instructions |
| `/create` & `/edit/:id` | Verified User | Multi-mode listing/service creation and editing with Cloudinary photo upload |
| `/requests` | Authenticated | Incoming/outgoing requests, active deals, meetup planner, PIN entry, reviews, disputes |
| `/messages` | Authenticated | Real-time Socket.IO chat threads |
| `/profile` | Authenticated | Profile settings, location setup, avatar upload, trust breakdown, posted listings, reviews |
| `/admin` | Admin / Moderator | Moderation & platform administration dashboard |
| `/login`, `/register`, `/verify-email`, `/forgot-password` | Auth | Account onboarding, OTP verification, and recovery flows |

### Backend REST Modules (`/api/v1/*`)
Registered in `sharelocal/server/src/routes/index.js`:
- `/api/v1/status` & `/health` — API health and module readiness status
- `/api/v1/auth` & `/api/v1/users` — Registration, login, JWT refresh, OTP verification, password reset, profile/avatar/location
- `/api/v1/categories` — Seeded marketplace categories
- `/api/v1/listings` — Listing CRUD, geospatial filtering, image uploads, community visibility enforcement
- `/api/v1/requests` — Create, list, accept (atomic reservation + exchange creation), reject, cancel
- `/api/v1/exchanges` — Meetup planning, 4-digit Handover/Return PIN confirmation, dual completion, cancel, dispute
- `/api/v1/conversations` & `/api/v1/messages` — Conversation creation and message threads
- `/api/v1/reviews` — Post-completion peer reviews and reputation recalculation
- `/api/v1/location` — IP geolocation, forward geocoding, reverse geocoding
- `/api/v1/communities` & `/api/v1/institutions` — Community circles, domain email OTP, invite codes, member approvals
- `/api/v1/notifications` — Paginated alerts, unread counter, mark-read, mark-all-read, delete
- `/api/v1/needs` — Need requests CRUD, neighbour offers, fulfillment status
- `/api/v1/reports` — Safety reports submission
- `/api/v1/admin` — Stats, reports, disputes, user ban/role/institution verification, listing takedowns

---

## 5. Verification, Testing & Known Remaining Scope

### Automated Verification
- **Backend Syntax & Startup Check:** `node --check src/server.js` and `import('./src/app.js')` pass with exit code `0`.
- **Backend Test Suite (`sharelocal/server/tests/`):** `3` test suites / `12` tests pass via Jest (`status-and-reputation.test.js`, `auth-and-listings-validation.test.js`, `communities-needs-exchanges.test.js`), verifying API module status, `calculateTrustScore`, `escapeRegex`, auth & email-verification guards, admin RBAC, listing mode validation, 4-digit PIN checks, `community_only` isolation, Socket.IO notifications, and need-response rules (with Mongoose queries mocked via Jest spies so live Atlas data is untouched).
- **Frontend Production Build:** `vite build` succeeds cleanly (`1692` modules transformed into `dist/`).

### Intentionally Deferred / Optional Future Scope
- **Gemini AI Assist (`ai: 'pending'` in `/api/v1/status`):** AI listing auto-fill, natural-language search, translation, and smart matching are planned as the next add-on once a `GEMINI_API_KEY` is added.
- **Secondary Future Enhancements:** Interactive Leaflet map view toggle, automated overdue-lend reminder scheduler (`node-cron`), direct user blocking in chat, typing indicators, and frontend Playwright E2E tests.

---

## 6. Deployment Summary (Production Setup)
- **Client Hosting (Vercel / Netlify):** Build `sharelocal/client` (`npm run build` → `dist/`) with `vercel.json` / `public/_redirects` SPA rewrites already included, and set `VITE_API_URL` and `VITE_SOCKET_URL` in the host dashboard.
- **Server Hosting (Render / Railway / VPS):** Run `sharelocal/server` (`npm start`) with `NODE_ENV=production`, `MONGODB_URI`, fresh production `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`, `CLIENT_URL` (live frontend URL), Cloudinary keys, Brevo SMTP keys, and `ADMIN_EMAILS`.
- **Database Security (MongoDB Atlas):** Replace `0.0.0.0/0` in Atlas Network Access with your backend host's static outbound IPs (where supported) and use a dedicated least-privilege database user.

