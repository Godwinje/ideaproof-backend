# IdeaProof — Backend API

Node.js / Express REST API backed by SQLite via `better-sqlite3`.  
No external database required — everything runs locally out of the box.

---

## Stack

| Layer      | Technology |
|------------|-----------|
| Runtime    | Node.js 18+ |
| Framework  | Express 4  |
| Database   | SQLite (via better-sqlite3) |
| Auth       | JWT (jsonwebtoken) + bcryptjs |
| Validation | express-validator |
| Security   | helmet, express-rate-limit, CORS |
| Dev server | nodemon |

---

## Quick start

```bash
cd ideaproof-backend

# 1. Install dependencies
npm install

# 2. Create your .env
cp .env.example .env
# Edit .env — at minimum change JWT_SECRET

# 3. Seed the database with test data
npm run seed

# 4. Start the server
npm run dev        # development (nodemon)
npm start          # production
```

Server starts at **http://localhost:4000**

---

## Environment variables

```env
PORT=4000
NODE_ENV=development

# CHANGE THIS in production — long random string
JWT_SECRET=supersecret_change_me_in_production

JWT_EXPIRES_IN=7d
DB_PATH=./data/ideaproof.db

# Comma-separated list of allowed frontend origins
CLIENT_URL=http://localhost:5173
```

---

## API Reference

### Auth
| Method | Endpoint              | Auth | Description           |
|--------|-----------------------|------|-----------------------|
| POST   | /api/auth/signup      | —    | Register new user     |
| POST   | /api/auth/signin      | —    | Login, returns JWT    |
| GET    | /api/auth/me          | ✅   | Get current user      |
| PUT    | /api/auth/me          | ✅   | Update profile        |
| PUT    | /api/auth/password    | ✅   | Change password       |
| DELETE | /api/auth/me          | ✅   | Delete account        |

### Ideas
| Method | Endpoint                   | Auth | Description                     |
|--------|----------------------------|------|---------------------------------|
| GET    | /api/ideas                 | opt  | List ideas (search/filter/sort) |
| GET    | /api/ideas/mine            | ✅   | Current user's ideas            |
| POST   | /api/ideas                 | ✅   | Submit new idea                 |
| GET    | /api/ideas/:id             | opt  | Get single idea                 |
| PUT    | /api/ideas/:id             | ✅   | Update idea (owner only)        |
| DELETE | /api/ideas/:id             | ✅   | Delete idea (owner only)        |
| POST   | /api/ideas/:id/vote        | ✅   | Toggle vote                     |
| GET    | /api/ideas/:id/votes       | opt  | Vote count + voted status       |

Query params for `GET /api/ideas`:
- `category` — SaaS | HealthTech | EdTech | FinTech | Other | All
- `sort`     — trending | newest | score
- `search`   — full-text search on title, problem, audience
- `page`     — default 1
- `limit`    — default 20, max 50

### Comments
| Method | Endpoint                              | Auth | Description              |
|--------|---------------------------------------|------|--------------------------|
| GET    | /api/ideas/:ideaId/comments           | opt  | List comments            |
| POST   | /api/ideas/:ideaId/comments           | ✅   | Post comment             |
| DELETE | /api/ideas/:ideaId/comments/:id       | ✅   | Delete comment           |
| POST   | /api/comments/:id/upvote              | ✅   | Toggle upvote            |

### Notifications
| Method | Endpoint                          | Auth | Description         |
|--------|-----------------------------------|------|---------------------|
| GET    | /api/notifications                | ✅   | List notifications  |
| PATCH  | /api/notifications/read           | ✅   | Mark all read       |
| PATCH  | /api/notifications/:id            | ✅   | Mark one read       |
| DELETE | /api/notifications/:id            | ✅   | Delete one          |

### Billing
| Method | Endpoint                | Auth | Description           |
|--------|-------------------------|------|-----------------------|
| GET    | /api/billing/plan       | ✅   | Get current plan      |
| POST   | /api/billing/upgrade    | ✅   | Upgrade to Pro (mock) |
| POST   | /api/billing/downgrade  | ✅   | Downgrade to Free     |

---

## Database schema

```
users          — id, name, username, email, password, bio, initials, plan
ideas          — id, title, problem, category, target_market, ..., votes, score, vote_trend
votes          — user_id + idea_id (unique pair)
comments       — id, idea_id, author_id, text, upvotes, border_color
comment_upvotes— user_id + comment_id (unique pair)
notifications  — id, user_id, text, time, is_read
```

---

## Seed accounts

After running `npm run seed`:

| Email                    | Password    | Plan |
|--------------------------|-------------|------|
| arjun@ideaproof.dev      | password123 | free |
| priya@ideaproof.dev      | password123 | pro  |
| ravi@ideaproof.dev       | password123 | free |
| meera@ideaproof.dev      | password123 | free |
| kavya@ideaproof.dev      | password123 | free |
| kiran@ideaproof.dev      | password123 | pro  |
| aditya@ideaproof.dev     | password123 | pro  |
| nisha@ideaproof.dev      | password123 | free |

---

## Connecting the frontend

In `ideaproof/.env`:
```env
VITE_API_URL=http://localhost:4000/api
```

The frontend ships with `src/api/client.js` — a typed wrapper around all endpoints.  
`AuthContext` and `AppContext` can be updated to call `api.*` methods instead of using mock data.

---

## Project structure

```
ideaproof-backend/
├── server.js              # Express app + route mounting
├── db/
│   └── database.js        # SQLite init + schema + shared db instance
├── middleware/
│   ├── auth.js            # JWT requireAuth / optionalAuth / signToken
│   └── validate.js        # express-validator error handler
├── routes/
│   ├── auth.js            # /api/auth/*
│   ├── ideas.js           # /api/ideas/*
│   ├── comments.js        # /api/ideas/:id/comments/*
│   ├── notifications.js   # /api/notifications/*
│   └── billing.js         # /api/billing/*
├── scripts/
│   └── seed.js            # npm run seed
├── data/                  # SQLite .db file lives here (git-ignored)
├── .env.example
├── .gitignore
└── README.md
```
