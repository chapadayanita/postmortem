# PostMortem — Incident Postmortem Tracker

A lightweight, full-stack **MERN** application for engineering and SRE teams to log production incidents, maintain a chronological response timeline, document root-cause postmortems, track follow-up action items, and monitor **MTTR (Mean Time to Resolution)**.

Built with a focus on clean architecture, strict domain validation, MongoDB embedded subdocuments, and aggregation pipelines—without unnecessary complexity.

---

## Features

- **Incident Lifecycle Management (CRUD):** Create, view, edit, and delete incidents with `title`, affected `service`, `severity` (`SEV1`–`SEV3`), `status` (`Investigating`, `Resolved`), `startedAt`, and `resolvedAt`.
- **Chronological Timeline:** Append timestamped response updates (e.g., *"Rolled back deploy to v2.13.4"*) sorted chronologically.
- **Postmortem Documentation:** Capture `rootCause` and `lessonsLearned` inline on the incident page, with a one-click **Mark as Resolved** workflow.
- **Follow-up Action Items:** Add owner-assigned remediation tasks and toggle completion status with live progress tracking.
- **Analytics Dashboard:** Displays total incidents, active (`Investigating`) count, `Resolved` count, **MTTR**, severity distribution bars (pure CSS, no chart library), and most affected services.
- **Search & Multi-Filter List:** Filter incidents by severity, status, service, keyword search (safe regex escaping), and sort order (`newest`, `oldest`, `severity`).
- **Export Postmortem as Markdown:** Download any incident's full report (metadata, root cause, lessons learned, timeline, action items) as a `.md` file.
- **Business Rule Validation (Frontend + Backend):**
  - Severity must be `SEV1`, `SEV2`, or `SEV3`.
  - Status must be `Investigating` or `Resolved`.
  - `resolvedAt` must be strictly after `startedAt`.
  - An incident cannot be marked `Resolved` without both a non-empty `rootCause` and `resolvedAt`.
  - An incident in `Investigating` status cannot carry a `resolvedAt` timestamp (cleared automatically in the UI when switching back to `Investigating`).
  - Invalid MongoDB ObjectIds return HTTP `400`; missing records return HTTP `404`.

---

## Technologies Used

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, Vite 6, React Router 6, Custom CSS |
| **Backend** | Node.js, Express.js 4, CORS, dotenv |
| **Database** | MongoDB, Mongoose 8 (embedded subdocuments + `$facet`/`$group` aggregation) |
| **Testing** | Jest 29, Supertest 7, `mongodb-memory-server` |

---

## Application Architecture

```mermaid
flowchart LR
    UI["React + Vite Frontend<br/>(Port 5173)"] -->|/api proxy| API["Express REST API<br/>(Port 5000)"]
    API --> C1["incidentController<br/>(CRUD, Timeline, Actions)"]
    API --> C2["statsController<br/>($facet + $group MTTR)"]
    C1 --> Model["Mongoose Incident Model<br/>(pre-validate rules)"]
    C2 --> Model
    Model --> DB[("MongoDB<br/>incidents collection")]
```

### Data Model (`incidents` collection)

Using a single collection with **embedded subdocuments** keeps every incident, its timeline, and its action items together—matching the access pattern of a postmortem page (one atomic read, zero joins).

```js
Incident {
  title: String,            // required, 3–160 chars
  service: String,          // required, indexed
  severity: 'SEV1' | 'SEV2' | 'SEV3',   // indexed
  status: 'Investigating' | 'Resolved', // indexed
  startedAt: Date,          // required, indexed
  resolvedAt: Date | null,  // must be > startedAt
  rootCause: String,        // required when status === 'Resolved'
  lessonsLearned: String,
  timeline: [{ _id, message, time }],
  actionItems: [{ _id, task, owner, done }],
  createdAt: Date,
  updatedAt: Date
}
```

### Folder Structure

```text
postmortem/
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── app.js              # Express app factory (exported for Supertest)
│   │   ├── server.js           # Connects MongoDB & starts HTTP server
│   │   ├── demoServer.js       # Optional zero-setup in-memory seeded server
│   │   ├── seed.js             # Sample realistic DevOps incidents
│   │   ├── config/db.js
│   │   ├── models/Incident.js
│   │   ├── controllers/
│   │   │   ├── incidentController.js
│   │   │   └── statsController.js
│   │   ├── routes/
│   │   │   ├── incidentRoutes.js
│   │   │   └── statsRoutes.js
│   │   ├── middleware/errorHandler.js
│   │   └── utils/
│   │       ├── ApiError.js
│   │       └── validators.js
│   └── tests/
│       └── incidents.test.js   # 11 integration tests (Jest + Supertest)
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── api/incidents.js
        ├── utils/
        │   ├── formatters.js
        │   └── exportMarkdown.js
        ├── components/
        │   ├── Badge.jsx
        │   ├── IncidentForm.jsx
        │   ├── Layout.jsx
        │   ├── Modal.jsx
        │   ├── SeverityBar.jsx
        │   └── Toast.jsx
        └── pages/
            ├── DashboardPage.jsx
            ├── IncidentsPage.jsx
            ├── IncidentDetailPage.jsx
            ├── CreateIncidentPage.jsx
            └── EditIncidentPage.jsx
```

---

## REST API Reference

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/stats` | Aggregated counts, severity breakdown, top services, open actions, and MTTR |
| `GET` | `/api/incidents` | List incidents (query: `severity`, `status`, `service`, `search`, `sort`) |
| `POST` | `/api/incidents` | Create a new incident |
| `GET` | `/api/incidents/:id` | Fetch single incident (timeline sorted chronologically) |
| `PUT` | `/api/incidents/:id` | Update incident metadata or postmortem fields |
| `DELETE` | `/api/incidents/:id` | Delete an incident |
| `POST` | `/api/incidents/:id/timeline` | Append a timestamped timeline entry |
| `POST` | `/api/incidents/:id/actions` | Add a follow-up action item |
| `PATCH` | `/api/incidents/:id/actions/:actionId` | Toggle `done` status (or edit `task`/`owner`) |

---

## Setup & Installation

### Prerequisites
- Node.js 18+ (tested with Node 24)
- npm 9+
- A running **MongoDB** instance (local `mongod` or [MongoDB Atlas](https://www.mongodb.com/atlas)) — *or use the optional zero-setup in-memory demo mode below*

### 1. Clone & Install

```bash
git clone https://github.com/chapadayanita/postmortem.git
cd postmortem

cd backend
npm install

cd ../frontend
npm install
```

### 2. Configure Environment Variables

Copy the example file in `backend/`:

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env`:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/postmortem
CLIENT_ORIGIN=http://localhost:5173
```

---

## Running the Application

### Option A: Standard Mode (Persistent MongoDB / Atlas)

1. Seed sample DevOps incidents (optional):
   ```bash
   cd backend
   npm run seed
   ```
2. Start the backend API (port `5000`):
   ```bash
   cd backend
   npm run dev
   ```
3. Start the frontend (port `5173`):
   ```bash
   cd frontend
   npm run dev
   ```
4. Open `http://localhost:5173`.

### Option B: Quick Demo Mode (Zero Setup, In-Memory MongoDB)

If you don't have MongoDB installed locally, run the backend with an auto-seeded in-memory database:

```bash
cd backend
npm run dev:demo
```

Then start the frontend in a second terminal:

```bash
cd frontend
npm run dev
```

*(Note: In-memory demo data resets when the server stops.)*

---

## Running Tests

The backend includes 11 automated integration tests using **Jest**, **Supertest**, and **`mongodb-memory-server`**:

```bash
cd backend
npm test
```

Covered scenarios:
- Health check endpoint
- Valid incident creation
- Invalid severity and missing required field rejection
- Rejecting `resolvedAt` earlier than or equal to `startedAt`
- Rejecting `Resolved` status without a `rootCause`
- Rejecting `resolvedAt` while `status` is `Investigating`
- Multi-criteria filtering and regex-safe search
- Appending and chronologically sorting timeline entries
- Adding and toggling action items via `PATCH`
- Deleting incidents and handling malformed/missing IDs
- `/api/stats` MongoDB aggregation accuracy (counts, severity breakdown, services, action items, MTTR)

---

## Screenshots

### 1. Dashboard Overview
![Dashboard Overview - Top](screenshots/dashboard1.png)
![Dashboard Overview - Recent Incidents](screenshots/dashboard2.png)

### 2. Incidents List (Filtered: SEV1 + Investigating)
![Filtered Incidents](screenshots/incident_filtered.png)

### 3. Incident Detail (Postmortem, Timeline & Action Items)
![Incident Detail - Top](screenshots/incident_detailed1.png)
![Incident Detail - Timeline & Action Items](screenshots/incident_detailed2.png)

### 4. Business Rule Validation (Root Cause Required to Resolve)
![Validation Error - Banner](screenshots/validation-error1.png)
![Validation Error - Full View](screenshots/validation-error2.png)

---

## Known Limitations

- **No authentication / RBAC or rate limiting:** Intentionally omitted to keep the assessment focused on incident modeling, validation, and postmortem workflows; a public production deployment should add authentication, strict `CLIENT_ORIGIN` CORS allowlisting, and rate limiting on write routes.
- **No real-time sync:** Multiple users viewing the same incident must refresh to see updates from others (no WebSockets).
- **Single-page list without pagination:** Suitable for small-to-medium incident histories; for production scale, cursor/page pagination and text indexes (replacing regex scans) should be added to `GET /api/incidents`.
- **Production hardening backlog (from Code0 review):** Unbounded embedded `timeline`/`actionItems` arrays, read-modify-write concurrency on array updates (no `optimisticConcurrency` or atomic `$push`/`$set`), `$facet` aggregation `allowDiskUse` tuning at large scale, structured request logging (e.g., Morgan/Pino), and `/api/v1` route versioning.
- **No edit/delete for individual timeline or action items:** Currently timeline entries are append-only (matching immutable audit logs) and action items support creation and completion toggling.

---

## AI Development Experience (Code0 VS Code Extension)

I used the [Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) to review the PostMortem codebase across five structured tasks, independently verified its suggestions against the actual source files, and applied only safe, high-value fixes:

1. **Task 1 — Architecture & Data Flow Review**
   - *How Code0 helped:* Reviewed the overall MERN architecture, React-to-Express API flow, single-collection MongoDB schema (`Incident.js`), and dashboard aggregation (`statsController.js`).
   - *What I independently verified:* Confirmed that embedding `timeline` and `actionItems` matches the single-incident postmortem read pattern and verified how `/api` routes map to controllers and Mongoose validation.
   - *Final outcome:* Kept the clean layered structure (`routes → controllers → models → utils`) and documented trade-offs clearly in this README.

2. **Task 2 — Validation Review**
   - *How Code0 helped:* Audited backend validation (`validators.js`, `Incident.js` `pre('validate')` hook) and frontend form validation (`IncidentForm.jsx`, `IncidentDetailPage.jsx`).
   - *What I independently verified:* Checked business rules for `SEV1`–`SEV3`, `resolvedAt > startedAt`, and requiring `rootCause` + `resolvedAt` when resolving; confirmed two real gaps (`maxLength={4000}` missing on textareas, and `Investigating` allowing a stale `resolvedAt`).
   - *Final outcome:* Added `maxLength={4000}` to `rootCause`/`lessonsLearned` textareas on both `IncidentForm.jsx` and `IncidentDetailPage.jsx`, rejected `resolvedAt` while `status === 'Investigating'` on both frontend and backend, and auto-cleared `resolvedAt` when switching status back to `Investigating`.

3. **Task 3 — Test Coverage Review**
   - *How Code0 helped:* Reviewed `backend/tests/incidents.test.js` to check coverage of existing CRUD, filter, timeline, action item, and MTTR aggregation paths and identify missing edge cases.
   - *What I independently verified:* Checked each existing test assertion against the controller behavior and verified the suite runs cleanly in isolation using `mongodb-memory-server`.
   - *Final outcome:* Added an integration test verifying that setting `resolvedAt` while `status` is `Investigating` returns HTTP `400` (`11` passing tests total).

4. **Task 4 — UI/UX Review**
   - *How Code0 helped:* Reviewed the dashboard KPI layout, incident filtering workflow, detail page postmortem editor, and Markdown export UX.
   - *What I independently verified:* Captured screenshots of all primary workflows (dashboard, filtered list, detail view, validation error) and checked `exportMarkdown.js` and `IncidentDetailPage.jsx` date-handling paths.
   - *Final outcome:* Added defensive `NaN` date guarding in `handleSavePostmortem(true)` and escaped Markdown table special characters (`` ` ``, `|`, `\`, newlines) for `service` in `exportMarkdown.js`.

5. **Task 5 — General Code Review (Bugs, Maintainability & Security)**
   - *How Code0 helped:* Produced 15 prioritized findings across reliability, concurrency, security, validation, and operations (unbounded arrays, read-modify-write races, wildcard CORS default, missing rate limiting, MongoDB connection timeouts, `$facet` memory limits, regex collection scans, missing `maxLength` on textareas, contradictory `status`/`resolvedAt`, invalid date crash risk, Markdown escaping, missing `unhandledRejection` and `SIGINT`/`SIGTERM` shutdown in `server.js`, request logging, and API versioning).
   - *What I independently verified:* Checked every finding directly against the source code rather than implementing blindly. Fixed the safe, zero-dependency issues (`serverSelectionTimeoutMS`/`connectTimeoutMS`/`socketTimeoutMS` in `config/db.js`, graceful shutdown and `unhandledRejection` handler in `server.js`, textarea `maxLength`, `status`/`resolvedAt` consistency, invalid-date guard, and Markdown escaping). Also caught two minor overstatements in the review: Mongoose's driver already defaults `serverSelectionTimeoutMS` to 30 seconds (not infinite), and `exportMarkdown.js` puts `title` in a heading rather than the table (only `service` is inside the table code span).
   - *Final outcome:* Re-ran the full backend test suite (`11 passed`) and frontend Vite production build cleanly, and documented the remaining production-only items (auth, rate limiting, optimistic concurrency, logging, pagination/text indexes, API versioning) under **Known Limitations**.

---

## License

Created for the Frigga Cloud Software Developer Intern Technical Assessment.
