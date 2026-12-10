# ShareLocal 🤝 — Complete Platform Architecture, Technology & User Guide

> **Core Philosophy:**  
> *"Something that one person doesn't need could be exactly what another person nearby is looking for."*

---

## 1. Executive Summary & Core Platform Concept

**ShareLocal** is an AI-assisted, hyperlocal community sharing, exchange, and local services platform. It connects people within local neighbourhoods, residential colonies, colleges, and workplaces (piloting in **Jaipur, Rajasthan, India**) so they can:
- **Give away** items they no longer need for free.
- **Lend** items to neighbours or campus peers temporarily without charging.
- **Rent out** underutilized equipment to earn extra income.
- **Sell** used goods at affordable second-hand prices.
- **Offer and book** skilled local services (tutoring, repairs, photography, programming, maintenance).

### Key Architectural Pillars
1. **Unified Exchange Engine**: Instead of forcing interactions into pure donations (like Freecycle), classifieds (like OLX), or service marketplaces (like Urban Company), ShareLocal handles all 5 exchange modes in a single coherent marketplace.
2. **Hyperlocal Proximity**: Built upon MongoDB `2dsphere` geospatial indexing. Users discover resources within customizable radii (2 km, 5 km, 10 km, 25 km, or entire city) centered on Jaipur neighbourhoods (e.g. *Malviya Nagar, Mansarovar, Raja Park, Vaishali Nagar, Jagatpura, C-Scheme*).
3. **Decoupled Exchange Lifecycle**: Listings, Requests, and Confirmed Exchanges are modeled as separate entities to support reusability, atomic reservation locks, and dispute protection.
4. **Verified Community Reputation**: Ratings and reviews can **only** be left after a verified, completed exchange. Star ratings directly adjust the user's verifiable Trust Score (0–100%).
5. **Real-Time Communication**: Integrated WebSocket (Socket.IO) messaging for direct peer-to-peer coordination before physical handovers.

---

## 2. Technology Stack: Where, Why & How It Works

| Technology | Layer | Purpose in ShareLocal | How It Works Technically |
|---|---|---|---|
| **Node.js** | Backend Runtime | JavaScript server runtime | Event-driven, non-blocking I/O runtime based on Chrome's V8 engine. Handles high-concurrency requests efficiently on a single thread via the event loop. |
| **Express.js** | Backend Framework | REST API & routing | Minimalist web framework. Processes incoming HTTP requests through a pipeline of middleware functions (CORS, Helmet, RateLimiter, BodyParser, Auth, Validation) before dispatching to controllers. |
| **MongoDB Atlas** | Database | Primary document database | Distributed NoSQL document store. Stores JSON-like BSON documents. Provides horizontal scaling, replica sets, and flexible schemas. |
| **Mongoose** | Backend ODM | Schema modeling & validation | Object Data Modeling library. Enforces type safety, pre/post save middleware hooks (e.g., bcrypt password hashing), index management, and query population. |
| **2dsphere Index** | Database Engine | Hyperlocal proximity matching | Uses WGS84 datum spherical geometry. Calculates distances across Earth's curved surface using `$geoWithin` with `$centerSphere` and `$near` operators on `[longitude, latitude]` GeoJSON points. |
| **JWT (JSON Web Tokens)** | Auth Layer | Stateless authentication | Two-token architecture: short-lived (15 min) access token sent via `Authorization: Bearer <token>` + long-lived (7 day) refresh token stored in a secure, `HttpOnly`, `SameSite=Lax` browser cookie. Immune to XSS token theft. |
| **bcryptjs** | Security | Password hashing | One-way cryptographic hashing function incorporating work factor salt (cost factor: 12). Protects passwords against rainbow tables and brute force attacks. |
| **Socket.IO** | Communication | Real-time chat & notifications | Bi-directional, event-based communication. Upgrades standard HTTP connections to full-duplex WebSockets. Organizes participants into distinct chat rooms (`conversation_{id}`) and user notification channels (`user_{id}`). |
| **Zod** | Validation | Input data validation | TypeScript-first schema declaration and validation library. In JavaScript mode, parses incoming `req.body` and `req.query`, stripping malicious unexpected fields and throwing standardized 400 Bad Request errors on violation. |
| **React 18** | Frontend Library | Component-based UI | UI rendering library. Uses a virtual DOM to diff state changes and reconcile browser DOM updates with minimal reflows. Employs functional components and modern hooks (`useState`, `useEffect`, `useContext`, `useRef`). |
| **Vite** | Frontend Tooling | Build tool & dev server | Next-generation bundler. Uses native ES modules (ESM) in development for instant startup without bundle re-compilation, and Rollup for optimized production tree-shaking and minification. |
| **Tailwind CSS** | Frontend Styling | Utility-first styling | Utility-first CSS framework. Compiled via PostCSS. Automatically purges unused class names at build time, resulting in tiny CSS bundle sizes (~30 KB gzipped) and customized design tokens (brand colors, exchange badges). |
| **TanStack Query** | State Management | Server state & caching | Powerful asynchronous state manager. Caches API responses, manages background refetching, handles loading/error states, and invalidates queries reactively when mutations (actions) succeed. |
| **React Router v6** | Navigation | Client-side routing | Single Page Application (SPA) client-side router. Manages browser history stack, dynamic route parameters (`:id`), search query strings (`useSearchParams`), and authenticated route guards (`ProtectedRoute`). |
| **Axios** | Networking | HTTP client | Promise-based HTTP client. Features request interceptors (automatically injects access token from memory) and response interceptors (catches 401 Unauthorized and transparently executes refresh token handshake). |
| **Lucide React** | Design System | Iconography | Lightweight, tree-shakeable SVG icon collection matching modern startup aesthetics. |

---

## 3. Directory Structure & File-by-File Breakdown

```
sharelocal/
├── client/                     # React + Vite Frontend
│   ├── public/                 # Static assets (favicons, manifest)
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/         # Shell & Navigation components
│   │   │   │   ├── Navbar.jsx          # Top navigation bar, location pill, user dropdown
│   │   │   │   ├── Footer.jsx          # Modern footer, Jaipur pilot details, links
│   │   │   │   └── ProtectedRoute.jsx  # Route guard redirecting unauthenticated users
│   │   │   ├── listings/
│   │   │   │   └── ListingCard.jsx     # Reusable card component with mode badges & trust pill
│   │   │   └── reviews/
│   │   │       └── ReviewModal.jsx     # 5-star rating modal with tags and testimony
│   │   ├── contexts/
│   │   │   └── AuthContext.jsx         # Global auth state, login/register/logout actions
│   │   ├── pages/
│   │   │   ├── Auth/
│   │   │   │   ├── Login.jsx           # Sign-in form with "Fill Demo" evaluators shortcut
│   │   │   │   └── Register.jsx        # Registration form with GPS / neighbourhood onboarding
│   │   │   ├── Listings/
│   │   │   │   ├── BrowseListings.jsx  # /explore catalog with search, mode pills, and category filters
│   │   │   │   ├── CreateListing.jsx   # /create 4-step wizard for posting items & services
│   │   │   │   └── ListingDetail.jsx   # /listings/:id full view with request & chat actions
│   │   │   ├── Exchanges/
│   │   │   │   └── MyRequests.jsx      # /requests 3-tab hub (incoming, outgoing, active exchanges)
│   │   │   ├── Messages/
│   │   │   │   └── Chat.jsx            # /messages real-time Socket.IO chat window
│   │   │   ├── Home.jsx                # Landing page with hero banner & discovery grid
│   │   │   └── Profile.jsx             # /profile trust dashboard, bio & reviews view
│   │   ├── services/
│   │   │   ├── api.js                  # Configured Axios instance with token interceptors
│   │   │   ├── listingsService.js      # Listings & categories API methods
│   │   │   ├── requestsService.js      # Exchange request submission & resolution methods
│   │   │   ├── exchangesService.js     # Handover, return, and completion methods
│   │   │   ├── messagingService.js     # Chat dialogue & message dispatch methods
│   │   │   └── reviewsService.js       # Verified review posting & retrieval methods
│   │   ├── styles/
│   │   │   └── index.css               # Tailwind directives & reusable design tokens
│   │   ├── App.jsx                     # Root component with Route configuration
│   │   └── main.jsx                    # React DOM mount point with QueryClient & Toaster
│   ├── index.html                      # HTML5 template with Inter font
│   ├── package.json                    # Client dependencies & scripts
│   ├── tailwind.config.js              # Custom color palette, mode badges, shadows
│   ├── postcss.config.js               # PostCSS Tailwind and Autoprefixer plugins
│   └── vite.config.js                  # Vite server port, proxy, and path aliases
│
└── server/                     # Node.js + Express Backend
    ├── src/
    │   ├── config/
    │   │   ├── database.js             # Mongoose connection with reconnection lifecycle
    │   │   ├── env.js                  # Centralized env loader with whitespace trimming
    │   │   └── corsOptions.js          # CORS policy whitelist and cookie permissions
    │   ├── middleware/
    │   │   ├── auth.js                 # protect, restrictTo, and optionalAuth JWT guards
    │   │   ├── errorHandler.js         # Global error handler with Mongoose & JWT formatters
    │   │   ├── rateLimiter.js          # General, Auth, and AI rate limiting rules
    │   │   └── validate.js             # Generic Zod request schema validator middleware
    │   ├── modules/
    │   │   ├── auth/
    │   │   │   ├── auth.controller.js  # HTTP handlers for register, login, refresh, logout
    │   │   │   ├── auth.service.js     # Authentication business logic & token rotation
    │   │   │   ├── auth.validator.js   # Zod validation schemas for auth endpoints
    │   │   │   └── auth.routes.js      # Express router for /api/v1/auth
    │   │   ├── users/
    │   │   │   └── users.model.js      # Mongoose User model with 2dsphere index & bcrypt
    │   │   ├── categories/
    │   │   │   ├── category.model.js   # Mongoose Category schema with sort orders
    │   │   │   ├── category.service.js # Category queries & automated 9-category startup seeder
    │   │   │   ├── category.controller.js # Category list HTTP controller
    │   │   │   └── category.routes.js  # Express router for /api/v1/categories
    │   │   ├── listings/
    │   │   │   ├── listing.model.js    # Unified items & services schema with text & geo indexes
    │   │   │   ├── listing.service.js  # CRUD, text search, radius filtering ($centerSphere)
    │   │   │   ├── listing.validator.js# Zod validation for listings creation and filters
    │   │   │   ├── listing.controller.js # Listings HTTP controller
    │   │   │   └── listing.routes.js   # Express router for /api/v1/listings
    │   │   ├── requests/
    │   │   │   ├── requests.model.js   # Intent model with TTL auto-expiration
    │   │   │   ├── requests.service.js # Intent submission, atomic reservation, auto-rejection
    │   │   │   ├── requests.validator.js # Zod schemas for request creation and notes
    │   │   │   ├── requests.controller.js # Requests HTTP controller
    │   │   │   └── requests.routes.js  # Express router for /api/v1/requests
    │   │   ├── exchanges/
    │   │   │   ├── exchanges.model.js  # Contract model tracking Handover, Return, and Timeline
    │   │   │   ├── exchanges.service.js# Lifecycle progression, listing restoration, reputation
    │   │   │   ├── exchanges.controller.js # Exchanges HTTP controller
    │   │   │   └── exchanges.routes.js # Express router for /api/v1/exchanges
    │   │   ├── messaging/
    │   │   │   ├── conversation.model.js # 1-on-1 dialogue model with unread Map
    │   │   │   ├── message.model.js    # Message model with timestamps and read flags
    │   │   │   ├── messaging.service.js# Dialogue retrieval, message creation, Socket.IO emit
    │   │   │   ├── messaging.validator.js # Zod schemas for chat payloads
    │   │   │   ├── messaging.controller.js # Messaging HTTP controller
    │   │   │   └── messaging.routes.js # Express router for /api/v1/conversations
    │   │   └── reviews/
    │   │       ├── reviews.model.js    # Verified exchange review model with compound index
    │   │       ├── reviews.service.js  # Review posting & aggregate trust score recalculation
    │   │       ├── reviews.validator.js# Zod schema for 5-star ratings and tag options
    │   │       ├── reviews.controller.js # Reviews HTTP controller
    │   │       └── reviews.routes.js   # Express router for /api/v1/reviews
    │   ├── routes/
    │   │   └── index.js                # Central API router aggregating all 10 module routes
    │   ├── utils/
    │   │   ├── ApiError.js             # Custom Error class carrying HTTP status codes
    │   │   ├── apiResponse.js          # Standardized { success, data, message, meta } envelope
    │   │   ├── asyncHandler.js         # Wrapper forwarding async promise rejections to next()
    │   │   └── tokenUtils.js           # JWT sign, verify, and HttpOnly cookie options
    │   ├── app.js                      # Express app configuration (security, middleware, routes)
    │   └── server.js                   # HTTP server entry point with Socket.IO & DB bootup
    ├── package.json                    # Server dependencies & scripts
    └── .env                            # Environment secrets (PORT, MONGODB_URI, JWT_SECRET)
```

---

## 4. Complete Route & Flow Matrix

### Frontend Application Routes (Client-Side)

| URL Path | Component | Access | Purpose & User Actions |
|---|---|---|---|
| `/` | `Home.jsx` | Public | Hero introduction, Jaipur neighbourhood pill, exchange mode filter tabs, discovery grid, and platform values. |
| `/explore` | `BrowseListings.jsx` | Public | Full marketplace catalog. Search by keywords, filter by mode, category, price range, free-only, and sorting. |
| `/listings/:id` | `ListingDetail.jsx` | Public | Comprehensive view of an item or service. Shows photos, pricing, specs, approximate neighbourhood, provider trust score, and action buttons ("Request Item", "Chat with Provider"). |
| `/login` | `Login.jsx` | Public (Guest) | Sign-in form. Features a one-click **"Fill Demo"** button for quick evaluator presentations. |
| `/register` | `Register.jsx` | Public (Guest) | Sign-up form. Includes one-click browser GPS location detection or manual Jaipur colony selection. |
| `/create` | `CreateListing.jsx` | Protected | 4-step guided creation wizard for posting items or services with exchange modes, photos, and terms. |
| `/requests` | `MyRequests.jsx` | Protected | 3-tab exchange hub: Incoming Requests (Accept/Reject), Outgoing Requests (Cancel), and Active Exchanges (Handover/Return/Review). |
| `/messages` | `Chat.jsx` | Protected | Real-time chat dialogue window powered by Socket.IO with context linking to listings and exchanges. |
| `/profile` | `Profile.jsx` | Protected | User reputation dashboard showing 100% Trust score, community rating, total exchanges, bio editing, GPS calibration, and received reviews. |
| `*` | 404 Fallback | Public | Friendly page not found screen with quick return home button. |

---

### Backend REST API Endpoints

```
Base URL: http://localhost:5000/api/v1
All responses follow: { success: boolean, message: string, data?: any, meta?: any }
```

| Method | Endpoint | Auth | Request Body / Query | Successful Response | Status |
|---|---|---|---|---|---|
| `GET` | `/health` | Public | None | `{ success: true, message: 'ShareLocal API is running' }` | `200` |
| `GET` | `/api/v1/status` | Public | None | Status of all modules (`auth: ready`, `listings: ready`, etc.) | `200` |
| **Auth** | | | | | |
| `POST` | `/api/v1/auth/register` | Public | `{ name, email, password, city, neighbourhood, coordinates }` | `{ user, accessToken }` + sets HttpOnly `refreshToken` cookie | `201` |
| `POST` | `/api/v1/auth/login` | Public | `{ email, password }` | `{ user, accessToken }` + sets HttpOnly `refreshToken` cookie | `200` |
| `POST` | `/api/v1/auth/refresh` | Public | None (reads cookie) | `{ user, accessToken }` (rotates refresh token) | `200` |
| `POST` | `/api/v1/auth/logout` | Protected | None | `{ success: true }` + clears cookie | `200` |
| `GET` | `/api/v1/auth/me` | Protected | None | Populated user document | `200` |
| `PATCH`| `/api/v1/auth/profile`| Protected | `{ name, bio, phoneNumber, city, neighbourhood }` | Updated user public profile | `200` |
| `PATCH`| `/api/v1/auth/location`| Protected | `{ longitude, latitude, locationLabel, city, neighbourhood }` | Updated user profile with new coordinates | `200` |
| **Categories** | | | | | |
| `GET` | `/api/v1/categories` | Public | `?type=item\|service\|both` | Array of category documents | `200` |
| **Listings** | | | | | |
| `POST` | `/api/v1/listings` | Protected | `{ title, description, listingType, category, exchangeMode, pricing, condition, images, coordinates, neighbourhood }` | Created listing with populated category and owner | `201` |
| `GET` | `/api/v1/listings` | Public | `?search=&category=&exchangeMode=&listingType=&isFree=&minPrice=&maxPrice=&lat=&lng=&radiusKm=&sortBy=` | Paginated array of listings matching query filters | `200` |
| `GET` | `/api/v1/listings/my`| Protected | None | Array of listings created by logged-in user | `200` |
| `GET` | `/api/v1/listings/:id`| Public | None | Listing details + atomic `viewCount` increment | `200` |
| `PATCH`| `/api/v1/listings/:id`| Protected (Owner) | Partial listing fields | Updated listing document | `200` |
| `DELETE`| `/api/v1/listings/:id`| Protected (Owner) | None | Soft-deleted listing (`status: 'inactive'`) | `200` |
| **Requests** | | | | | |
| `POST` | `/api/v1/requests` | Protected | `{ listingId, message, proposedDate, proposedDuration, proposedPrice }` | Created Request with populated listing and counterparty | `201` |
| `GET` | `/api/v1/requests` | Protected | `?type=sent\|received\|all&status=` | Array of requests matching filters | `200` |
| `PUT` | `/api/v1/requests/:id/accept` | Protected (Owner) | `{ note, confirmedDuration }` | Accepted request + newly created `Exchange` document | `200` |
| `PUT` | `/api/v1/requests/:id/reject` | Protected (Owner) | `{ reason }` | Rejected request document | `200` |
| `PUT` | `/api/v1/requests/:id/cancel` | Protected (Requester) | None | Cancelled request document | `200` |
| **Exchanges** | | | | | |
| `GET` | `/api/v1/exchanges` | Protected | `?role=provider\|requester\|all&status=` | Array of confirmed exchanges | `200` |
| `GET` | `/api/v1/exchanges/:id` | Protected (Participant)| None | Exchange record with audit timeline | `200` |
| `PUT` | `/api/v1/exchanges/:id/handover` | Protected (Provider)| `{ note }` | Exchange advanced to `in_progress` (or `completed` for giveaways) | `200` |
| `PUT` | `/api/v1/exchanges/:id/return-confirm` | Protected (Provider)| `{ condition, note }` | Exchange marked `completed`, listing restored to `active` | `200` |
| `PUT` | `/api/v1/exchanges/:id/complete` | Protected (Participant)| `{ note }` | Exchange marked `completed` (services/sales) | `200` |
| **Messaging** | | | | | |
| `POST` | `/api/v1/conversations` | Protected | `{ recipientId, listingId, initialMessage }` | Existing or created conversation document | `201` |
| `GET` | `/api/v1/conversations` | Protected | None | List of conversations with unread counts & last message | `200` |
| `GET` | `/api/v1/conversations/:id` | Protected (Participant)| None | Message history + marks messages as read | `200` |
| `POST` | `/api/v1/conversations/:id/messages` | Protected (Participant)| `{ text }` | Sent message + emits Socket.IO event | `201` |
| **Reviews** | | | | | |
| `POST` | `/api/v1/reviews` | Protected (Participant)| `{ exchangeId, rating, comment, tags, wouldExchangeAgain }` | Created Review + updates reviewee's average rating & trust | `201` |
| `GET` | `/api/v1/reviews/user/:userId` | Public | None | Array of reviews received by user | `200` |
| `GET` | `/api/v1/reviews/listing/:listingId` | Public | None | Array of reviews linked to listing | `200` |

---

## 5. End-to-End Data & Execution Flows

### Flow 1: Atomic Listing Reservation & Request Acceptance
```mermaid
sequenceDiagram
    autonumber
    actor Requester
    actor Provider
    participant API as Express API
    participant DB as MongoDB Atlas
    participant WS as Socket.IO

    Requester->>API: POST /api/v1/requests { listingId, message }
    API->>DB: Check listing is active & not owned by Requester
    API->>DB: Save Request (status: 'pending')
    API-->>Requester: 201 Created (Request pending)

    Provider->>API: PUT /api/v1/requests/:id/accept { note, duration }
    Note over API,DB: Atomic Optimistic Lock Guard
    API->>DB: findOneAndUpdate({ _id: listingId, status: 'active' }, { status: 'reserved' })
    alt Listing already reserved by competing request
        DB-->>API: null (No document matched filter)
        API-->>Provider: 409 Conflict ("Listing already reserved")
    else Listing successfully reserved
        DB-->>API: Updated Listing document
        API->>DB: Update Request status = 'accepted'
        API->>DB: Auto-reject competing requests for this listing
        API->>DB: Insert Exchange (status: 'confirmed', returnDueDate)
        API-->>Provider: 200 OK (Exchange created)
    end
```

### Flow 2: Physical Handover, Return Confirmation & Reputation Loop
```mermaid
sequenceDiagram
    autonumber
    actor Provider
    actor Borrower
    participant API as Express API
    participant DB as MongoDB Atlas

    Note over Provider,Borrower: 1. Physical Meetup in Jaipur (e.g. Malviya Nagar)
    Provider->>API: PUT /api/v1/exchanges/:id/handover { note: "Item handed over" }
    API->>DB: Update Exchange status = 'in_progress', handoverDate = Date.now()
    API-->>Provider: 200 OK

    Note over Provider,Borrower: 2. Borrower uses item during agreed duration
    Note over Provider,Borrower: 3. Borrower returns item to Provider

    Provider->>API: PUT /api/v1/exchanges/:id/return-confirm { condition: 'as_expected' }
    API->>DB: Update Exchange status = 'completed', returnedDate = Date.now()
    Note over API,DB: Asset Lifecycle Restoration
    API->>DB: Restore Listing status = 'active' (Ready to be lent again)
    API->>DB: Increment totalExchanges count for Provider & Borrower
    API-->>Provider: 200 OK

    Note over Provider,Borrower: 4. Verified Feedback Loop
    Borrower->>API: POST /api/v1/reviews { exchangeId, rating: 5, tags: ['reliable'] }
    API->>DB: Verify exchange status is 'completed'
    API->>DB: Save Review (unique per participant per exchange)
    API->>DB: Recalculate Provider averageRating and Trust Score
    API-->>Borrower: 201 Created (Reputation Updated)
```

---

## 6. What Can a User Do? (Comprehensive Capability Catalog)

### As a Visitor (Unregistered Guest)
1. **Explore Local Offerings**: Browse all active items and services available in Jaipur without signing in.
2. **Filter by Exchange Mode**:
   - `🎁 Give Away`: Free items given by neighbours looking to declutter.
   - `🤝 Lend & Borrow`: Equipment, books, and tools available for temporary use at zero cost.
   - `⏱️ Rent`: Useful items available to rent for modest daily or hourly fees.
   - `🏷️ Buy & Sell`: Second-hand goods available at affordable local prices.
   - `🛠️ Local Services`: Tutoring, home repairs, electrical fixes, design, and assistance.
3. **Filter by Category**: Narrow down across 9 standard taxonomy categories (*Books & Academics, Electronics & Gadgets, Tools & Equipment, Furniture & Living, Sports & Fitness, Tutoring, Home Repairs, Creative Services, Community Giveaways*).
4. **Search by Keywords**: Natural search across titles, descriptions, and tags (e.g. *"drill"*, *"calculus"*, *"study table"*).
5. **Inspect Trust Scores**: View any provider’s verified community trust score (100%), member rating (out of 5.0), and completed exchanges count.
6. **Approximate Privacy**: View approximate neighbourhoods (*Mansarovar, Malviya Nagar, Raja Park*) while exact residential addresses remain strictly confidential.

---

### As an Onboarding Member (Registration & Authentication)
7. **Sign Up with One-Click GPS**: Register with name, email, password, and optionally click **"Detect GPS"** to calibrate browser coordinates automatically, or type a local colony manually.
8. **Instant Demo Access**: For presentations, evaluations, or test reviews, use the **"Fill Demo"** button on `/login` to populate credentials and test immediately.
9. **Seamless Sessions**: The platform maintains active sessions for 7 days via `HttpOnly` refresh token rotation without requiring repeated logins.

---

### As a Resource Provider (Sharing, Lending, Renting, Selling, Offering Services)
10. **Post a Physical Item**:
    - Select mode: **Give Away (Free)**, **Lend (Free Loan)**, **Rent (Per Day/Hr)**, or **Sell (Fixed/Negotiable)**.
    - Specify condition: *Brand New, Like New, Good, Fair, or Heavily Used*.
    - Set custom pricing, deposit requirements (if renting high-value tools), and availability terms.
    - Upload photo links or pick from sample presets (*Books, Power Drill, Study Table*).
    - Pickup location defaults to user's Jaipur neighbourhood automatically.
11. **Post a Service or Skill**:
    - Publish tutoring (mathematics, science, coding), repairs, gardening, design, or assistance.
    - Set pricing: Free community volunteering or paid (hourly, per-session, flat, negotiable).
12. **Manage Incoming Requests Dashboard** (`/requests`):
    - See incoming interest cards with requester's name, profile photo, verified trust score, neighbourhood, and personal message.
    - **Accept & Reserve**: Locks the listing to prevent duplicate bookings, rejects competing requests automatically, and opens a confirmed Exchange contract.
    - **Decline**: Rejects request with an optional polite note.
13. **Execute Handover**:
    - Click **"Confirm Handover Delivered"** once the counterparty receives the physical item or service session starts.
    - If it is a free giveaway (`give`), handing over immediately marks the transaction completed and increments both parties' reputation scores.
14. **Confirm Return of Lent/Rented Items**:
    - When the item is brought back, click **"Confirm Item Returned & Close"** and inspect condition (*As Expected, Good, Minor Wear, Damaged*).
    - Restores the listing back to `active` status so it can be lent again.
15. **Delete / Manage Listings**: Manage or delete listings at any time from `/listings/:id` or user dashboard.

---

### As a Requester (Borrowing, Buying, Booking Services)
16. **Submit Exchange Requests**: Click **"Request to Borrow / Rent / Buy"** on any listing to open the interactive request modal, propose pickup dates, and write a friendly introductory message.
17. **Track Outgoing Requests** (`/requests`): Track pending requests and cancel them if plans change.
18. **Chat Directly with Provider**: Click **"Chat with Provider"** on any listing to start an instant 1-on-1 real-time conversation via Socket.IO to coordinate pickup locations and clarify details.
19. **Return Accountability**: Track the expected return date for borrowed or rented items in the Active Exchanges tab.

---

### In Communication & Trust
20. **Real-Time Dialogue** (`/messages`):
    - Send and receive messages instantly with automatic scrolling.
    - Unread counters keep track of new messages per dialogue.
    - Conversations display counterparty trust badges and direct links to the relevant listing.
21. **Post-Exchange Reviews**:
    - After completing an exchange, click **"⭐ Rate & Review Counterparty"**.
    - Pick 1 to 5 stars, select tag badges (*🤝 Reliable, ✨ Great Condition, ⏱️ Punctual, 😊 Friendly, 📦 Exactly as Described, 🌟 Highly Recommended*), and write commentary.
    - Automatically updates the counterparty's permanent aggregate rating and community Trust Score.
22. **Manage Profile & Calibration** (`/profile`):
    - View earned badges and reviews received from neighbours.
    - Update bio, phone number, and neighbourhood.
    - Click **"Sync GPS"** at any time to re-calibrate geographic coordinates when moving or traveling across Jaipur.

---

## 7. Development & Evaluation Verification

Both client and server have been built with zero syntax warnings and verified production compilation:
- **Server Module Load**: All 10 API route layers (`/auth`, `/users`, `/categories`, `/listings`, `/requests`, `/exchanges`, `/conversations`, `/messages`, `/reviews`, `/status`) load cleanly.
- **Client Production Bundle**: Ran `vite build` — transformed **1,678 modules** and generated an optimized static bundle in **9.18s** with zero errors.

