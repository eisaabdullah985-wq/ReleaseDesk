# ReleaseDesk

ReleaseDesk is a MERN-stack web application that records which version of each application service is currently in **staging** and **production**, enforces a strict release promotion workflow, and lets teams safely roll back production releases with a full status history.

> **Important scope note:** ReleaseDesk **only records deployments and Git traceability metadata**. It does **not** deploy code, run CI/CD pipelines, or verify Git remotes automatically.

## Problem It Solves

Small teams often track deployments in chat messages or spreadsheets, making it hard to answer:
- *"What version is live right now?"*
- *"Was this tested in staging?"*
- *"Which Git branch/commit is running — and was it actually pushed to Git?"*

This feature was inspired by a real issue where a previous developer uploaded backend files and compiled frontend builds directly to a server without pushing source code to Git, forcing later developers to diff server files and compare live UIs against localhost manually.

## Features (Planned & Implemented)

- **Authentication:** Register, login, and persistent session restore (`GET /api/auth/me`) using bcrypt-hashed passwords and JWT bearer tokens.
- **Owner-scoped Services:** Create, edit, list, and delete services (`name`, `description`, `repoUrl`). Users can only see and modify their own services.
- **Release Lifecycle Enforcement:**
  - `pending` -> `in_staging`
  - `in_staging` -> `staging_passed` or `failed`
  - `staging_passed` -> `in_production` (automatically marks the previous production release as `superseded`)
  - `in_production` -> `rolled_back` **only** via rollback (restores the previous `superseded` release to `in_production`, or leaves production empty if none existed)
  - `failed` and `rolled_back` are terminal states.
- **Server-side Invariants:**
  - No duplicate version strings within the same service (`409 Conflict`).
  - At most **one** `in_production` release per service (enforced in code and via MongoDB partial unique index).
  - At most **one** `in_staging` release per service (enforced in code and via MongoDB partial unique index).
  - Strict status transition rules (direct edits to `superseded` or `rolled_back` are rejected).
  - **Git traceability guardrail:** A release cannot be promoted to `in_production` unless its `gitBranch` is recorded and `pushedToGit` is confirmed (`400 Bad Request`).
  - Audit timeline stored in `history[]` on every release (status transitions, rollbacks, and Git info updates).
- **Frontend Screens (React + Vite):**
  - Login / Register
  - Dashboard showing each service with its current staging and production versions
  - Service page with release history, "New release" form, and buttons **only** for allowed next actions
  - Release details page with notes and status change timeline

## Tech Stack

- **Frontend:** React, React Router, Vite, Tailwind CSS v4
- **Backend:** Node.js, Express.js, Zod validation, JWT, bcryptjs, Helmet, Morgan
- **Database:** MongoDB with Mongoose
- **Testing:** Node.js built-in test runner (`node:test`) + Supertest

## Architecture

```text
React button
  -> Express route
  -> JWT auth middleware
  -> ObjectId / Zod validation
  -> Controller & release state rules
  -> MongoDB (Mongoose models + unique/partial indexes)
  -> JSON response
  -> UI updates
```

```text
ReleaseDesk/
├── client/                  # React + Vite frontend
│   └── src/
│       ├── api/             # Fetch wrapper with JWT auth
│       ├── components/      # Reusable UI, modals, badges, layout
│       ├── constants/       # Status labels & allowed transitions
│       ├── context/         # AuthContext
│       ├── pages/           # Login, Register, Dashboard, Service, Release Detail
│       └── styles/          # App stylesheet
├── server/                  # Express + MongoDB backend
│   ├── scripts/seed.js      # Optional demo data seed script
│   ├── src/
│   │   ├── config/          # Env & database connection
│   │   ├── constants/       # Release status enums & transition map
│   │   ├── controllers/     # Auth, service, and release handlers
│   │   ├── middleware/      # Auth, ObjectId validation, error handler
│   │   ├── models/          # User, Service, Release schemas
│   │   ├── routes/          # Express routers
│   │   ├── utils/           # AppError, asyncHandler, validators, release workflow
│   │   ├── app.js           # Express app factory
│   │   └── server.js        # Entry point
│   └── tests/               # Unit tests & optional MongoDB API tests
└── package.json             # Root convenience scripts
```

## Setup & Installation

### Prerequisites
- Node.js 20+ (LTS recommended)
- MongoDB Atlas cluster (recommended) or local MongoDB instance

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Configure environment variables
Copy the example env files:
- `server/.env.example` -> `server/.env`
- `client/.env.example` -> `client/.env` (optional in local dev; Vite proxies `/api` to `http://localhost:5000`)

Set `MONGODB_URI` and a strong `JWT_SECRET` in `server/.env`. Never commit `.env` files.

### 3. Run the app (two terminals)
```bash
# Terminal 1 - Backend (http://localhost:5000)
npm run dev:server

# Terminal 2 - Frontend (http://localhost:5173)
npm run dev:client
```

### 4. Optional: Seed sample data
```bash
npm run seed
```
Demo account printed by the seed script (only creates data if it doesn't already exist).

### 5. Run tests
```bash
# Fast unit tests (state machine, validation rules, error handling)
npm test

# Full API integration tests (uses a separate test DB URI)
TEST_MONGODB_URI="mongodb+srv://.../releasedesk_test" npm --prefix server run test:integration
```

## API Overview

| Method & Path | Purpose |
| --- | --- |
| `POST /api/auth/register` | Create account |
| `POST /api/auth/login` | Log in and receive JWT |
| `GET /api/auth/me` | Get current logged-in user |
| `GET /api/services` | List user's services with current staging & production versions |
| `POST /api/services` | Create a service |
| `GET /api/services/:id` | Get a single service |
| `PUT /api/services/:id` | Update a service |
| `DELETE /api/services/:id` | Delete a service and its releases |
| `GET /api/services/:id/releases` | List release history for a service |
| `POST /api/services/:id/releases` | Create a new `pending` release |
| `GET /api/releases/:id` | Get release details and status history |
| `PATCH /api/releases/:id/git` | Update Git branch, commit SHA, and pushed-to-Git confirmation |
| `PATCH /api/releases/:id/status` | Move release to an allowed next status |
| `POST /api/releases/:id/rollback` | Roll back an `in_production` release and restore the previous `superseded` release |

## Screenshots / Demo

_Add screenshots of the Dashboard, Service page, Release details timeline, and CodeZero workspace here._

## AI Development Experience (Code0 / CodeZero)

_Document 3-5 real tasks completed with `frigga.code0` inside VS Code here. For each task, include: Goal, How Code0 helped, What I independently verified/changed, and Final outcome._

1. **Task 1:** _TBD_
2. **Task 2:** _TBD_
3. **Task 3:** _TBD_

## Known Limitations & Future Work

- **Scope:** Records deployment metadata only; does not trigger real deployments or connect to CI/CD providers.
- **Auth storage:** Stores JWT in `localStorage` for simplicity and easy API testing; switching to `httpOnly`, `SameSite` cookies with CSRF protection is recommended for production hardening.
- **Standalone MongoDB:** Production promotion/rollback uses MongoDB transactions when running on a replica set (e.g. MongoDB Atlas) and falls back to guarded sequential updates with compensation on standalone instances.
- **Future work:** Automatic GitHub/GitLab API commit verification, team/organization roles, CI/CD webhooks, Slack/email notifications, release comparison, and analytics charts.
