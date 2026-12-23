# ReleaseDesk

ReleaseDesk is a MERN-stack web application that records which version of each application service is currently in **staging** and **production**, enforces a strict release promotion workflow, and lets teams safely roll back production releases with a full status history.

> **Important scope note:** ReleaseDesk **only records deployments and Git traceability metadata**. It does **not** deploy code, run CI/CD pipelines, or verify Git remotes automatically.

## Live Deployment

- **Frontend (Netlify):** https://releasedesk.netlify.app
- **Backend API (Render):** https://releasedesk.onrender.com
- **API Health Check:** https://releasedesk.onrender.com/api/health
- **Demo / Test Credentials:** `demo@releasedesk.in` / `Test@123`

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
| `DELETE /api/releases/:id` | Delete a draft release (`pending` status only) |
| `PATCH /api/releases/:id/git` | Update Git branch, commit SHA, and pushed-to-Git confirmation |
| `PATCH /api/releases/:id/status` | Move release to an allowed next status |
| `POST /api/releases/:id/rollback` | Roll back an `in_production` release and restore the previous `superseded` release |

## Verification & Testing

- **Unit tests (`npm test`):** `4/4` passing — strict manual status transition map, `getAllowedActions` rollback gating, auth/service/release Zod validation, and Git branch/commit SHA validation.
- **MongoDB Atlas integration tests (`npm --prefix server run test:integration`):** `8/8` passing against an isolated `releasedesk_test` database:
  1. End-to-end release lifecycle, duplicate version (`409`), owner isolation (`404`), invalid `ObjectId` (`400`), unpushed production block (`400`), supersede, and rollback
  2. Staging a second release while one is already `in_staging` returns `409`
  3. Direct `PATCH /api/releases/:id/status` to `superseded` or `rolled_back` returns `400`
  4. Editing Git info on a `superseded` release via `PATCH /api/releases/:id/git` returns `400` and preserves original metadata
  5. Rolling back a non-production release returns `400`
  6. Rolling back the first production release (no predecessor) succeeds with `restoredRelease: null`
  7. Deleting a service cascades and deletes its releases
  8. Deleting a release succeeds only when `pending` and returns `400` once staged
- **Frontend build (`npm run build`):** `46` modules transformed cleanly with Vite + Tailwind CSS v4.

## Screenshots / Demo

### Login
![ReleaseDesk Login Page](docs/screenshots/login.png)

### Services Dashboard
![ReleaseDesk Services Dashboard](docs/screenshots/dashboard.png)

### Service Release History, Filters & Allowed Actions
![ReleaseDesk Service Page](docs/screenshots/service-page.png)

### Release Details, Git Traceability & Status Timeline
![ReleaseDesk Release Details](docs/screenshots/release-detail.png)

### Superseded Release Full Timeline (Locked Historical Record)
![ReleaseDesk Superseded Release Timeline](docs/screenshots/release-timeline-superseded.png)

### CodeZero (`frigga.code0`) Workspace & Specialized Agents
![CodeZero Bug Hunter and Specialized Agents](docs/screenshots/codezero-agents.png)

## AI Development Experience (Code0 / CodeZero)

Used **CodeZero (`frigga.code0`)** inside VS Code (with `OpenRouter · free` provider) across four specialized agents, independently verifying every suggestion against the codebase and live tests:

1. **Bug & Edge-Case Audit (`Bug Hunter` agent — `releaseWorkflow.js` & `releaseController.js`):**
   - **How Code0 helped:** Audited production promotion, rollback chaining, and Git metadata updates; flagged 3 items (promotion error wording, single-step rollback `C -> B`, and editable Git metadata on `superseded` releases).
   - **What I independently verified:** Confirmed promotion errors already dynamically list missing fields. Rejected the rollback finding because single-step rollback (`C -> B`, then `B -> A`) is intentional. Confirmed `superseded` releases were editable, which could let someone un-mark `pushedToGit` on a historical production release and roll back into it.
   - **Final outcome:** Locked `superseded` releases in both `PATCH /api/releases/:id/git` and `ReleaseDetailPage.jsx`.

2. **Search & Filter UI (`Code-Zero` agent — `ServicePage.jsx`):**
   - **How Code0 helped:** Added version/branch/notes search, status filter chips (including `Not Pushed`), `aria-pressed` states, and an empty-filter state with `Clear filters`, keeping the `Current Staging` / `Current Production` summary cards unfiltered.
   - **What I independently verified:** Reviewed the rewritten component diff and caught two edge cases: `Not Pushed` checked only `!release.pushedToGit` (diverging from `GitStatusBadge`'s `pushedToGit && gitBranch` rule), and search didn't trim whitespace.
   - **Final outcome:** Aligned `Not Pushed` semantics with the backend guardrail/badge, trimmed search input, and verified `vite build`.

3. **Backend Security Audit (`Security Reviewer` agent — `server/src/`):**
   - **How Code0 helped:** Reviewed JWT auth middleware, `ownerId` isolation, input validation, headers, and error handling; assessed overall risk as Low with 4 findings.
   - **What I independently verified:** Rejected adding `Service.findById` to the generic `validateObjectId` middleware (controllers already scope by `{ _id, ownerId }` with uniform `404` responses, and the middleware is shared across services and releases). Kept `repoUrl` open to any `http(s)` Git host rather than restricting to GitHub only. Confirmed production `500` logs were printing raw error objects.
   - **Final outcome:** Sanitized production error logs in `errorHandler.js` to `{ name, message, statusCode }`.

4. **Integration Test Expansion (`Test Writer` agent — `api.integration.test.js`):**
   - **How Code0 helped:** Wrote 6 new edge-case integration tests plus shared helpers (`setupService`, `createRelease`, `stageRelease`, `advanceToInProduction`) under the `TEST_MONGODB_URI` guard.
   - **What I independently verified:** Reading the generated code caught a bug where `advanceToInProduction` returned the Supertest `Response` instead of `res.body`. Running the suite against a real MongoDB Atlas `releasedesk_test` database then uncovered a **critical `500` bug** in `User.js`'s `toJSON` transform (`ret._id.toString()` threw when Mongoose re-ran `toJSON` on populated `history.changedBy` subdocuments during status transitions).
   - **Final outcome:** Fixed `advanceToInProduction`, made `toJSON` transforms idempotent across `User.js`, `Service.js`, and `Release.js`, and verified **7/7 integration tests pass** against MongoDB Atlas.

## Known Limitations & Future Work

- **Scope:** Records deployment metadata only; does not trigger real deployments or connect to CI/CD providers.
- **Auth storage:** Stores JWT in `localStorage` for simplicity and easy API testing; switching to `httpOnly`, `SameSite` cookies with CSRF protection is recommended for production hardening.
- **Standalone MongoDB:** Production promotion/rollback uses MongoDB transactions when running on a replica set (e.g. MongoDB Atlas) and falls back to guarded sequential updates with compensation on standalone instances.
- **Future work:** Automatic GitHub/GitLab API commit verification, team/organization roles, CI/CD webhooks, Slack/email notifications, release comparison, and analytics charts.
