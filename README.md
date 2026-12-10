# ShareLocal 🤝

> **Own less. Share more. Live better.**

An AI-powered community exchange platform that connects people within local communities to share resources, exchange goods, lend/borrow items, offer services, and discover opportunities nearby.

## Repository Structure

```
sharelocal/
├── client/          → React + Vite + Tailwind CSS (frontend)
├── server/          → Node.js + Express + MongoDB (backend)
├── .github/         → GitHub Actions workflows
└── README.md
```

## Quick Start

### Prerequisites
- Node.js v20 LTS or higher
- pnpm (`npm install -g pnpm`)
- MongoDB Atlas account (free tier)

### 1. Clone and install

```bash
git clone <your-repo-url>
cd sharelocal

# Install server dependencies
cd server && pnpm install

# Install client dependencies
cd ../client && pnpm install
```

### 2. Configure environment variables

```bash
# In server/
cp .env.example .env
# Fill in your values (see .env.example for guidance)

# In client/
cp .env.example .env.local
```

### 3. Run in development

```bash
# Terminal 1 — backend
cd server && pnpm dev

# Terminal 2 — frontend
cd client && pnpm dev
```

Backend runs at: http://localhost:5000  
Frontend runs at: http://localhost:5173

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, TanStack Query, React Router v6 |
| Backend | Node.js, Express.js, Mongoose, JWT, bcrypt |
| Database | MongoDB Atlas (with 2dsphere geospatial indexes) |
| Images | Cloudinary |
| AI | Google Gemini API |
| Realtime | Socket.IO |
| Email | Nodemailer (SMTP) |

## Development Phases

- [x] Phase 1: Project Foundation
- [ ] Phase 2: Authentication & Profiles
- [ ] Phase 3: Communities & Institutions
- [ ] Phase 4: Marketplace Listings
- [ ] Phase 5: Discovery & Search
- [ ] Phase 6: Requests & Exchanges
- [ ] Phase 7: Messaging & Trust
- [ ] Phase 8: AI Integration
- [ ] Phase 9: Testing & Deployment

## License

MIT

