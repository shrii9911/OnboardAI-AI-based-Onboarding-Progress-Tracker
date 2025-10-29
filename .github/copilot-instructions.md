## OnboardAI — Copilot / Agent Guidance

Purpose: give an AI coding assistant the minimal, high-value knowledge to be productive in this repo.

- Project layout (important files)
  - `server/` — Express API and ML endpoints. Main entry: `server/index.js`.
  - `client/` — React 18 SPA. Dev config and fallback credentials: `client/src/config.js`.
  - `server/routes/*` — Route handlers (auth, onboarding, ml, reports, notifications).
  - `server/middleware/auth.js` — JWT auth + role-based `authorize()` helper. Many routes call `auth` then `authorize`.
  - `server/models/*` — Mongoose schemas (OnboardingStep, OnboardingProgress, User, Report).
  - `start.js` / `start-windows.bat` — convenience script to start backend + frontend together.

- Quick architecture notes
  - Two-process architecture: frontend (React) and backend (Node/Express). The API root is `/api/*` and client expects `REACT_APP_API_URL` or defaults to `http://localhost:5000/api`.
  - ML logic lives server-side under `server/routes/ml.js` and currently uses heuristic/statistical approaches. In development many ML endpoints return mock data.
  - Feature toggles are driven by `process.env.NODE_ENV`. In `development` the server:
    - Skips connecting to MongoDB (see `server/index.js`)
    - Returns mock data from ML routes and dashboard
    - Uses hardcoded dev credentials (from `client/src/config.js`) and hardcoded tokens printed in console
    - Disables registration/profile changes (auth routes return 403 in dev for register/profile updates)

- Developer workflows & scripts (most important)
  - Start backend only: `npm run dev` (nodemon server/index.js)
  - Start frontend only: `npm run client` (runs `client`'s `npm start`)
  - Start both (helper): `node start.js` or on Windows `start-windows.bat` (this spawns backend then client)
  - Build frontend: `npm run build` (runs `cd client && npm run build`)
  - Seed DB: `npm run seed` (runs `server/seed.js`)

- Important environment variables (discoverable in README & server/index.js)
  - `MONGODB_URI` — MongoDB connection string. Note: the server won't connect if `NODE_ENV==='development'`.
  - `JWT_SECRET` — JWT signing secret (fallback `'your-secret-key'` used in code if not set).
  - `EMAIL_USER`, `EMAIL_PASS` — for nodemailer (used in notifications/reporting).
  - `CLIENT_URL`, `REACT_APP_API_URL`, `REACT_APP_SOCKET_URL` — client/server URLs for CORS and sockets.

- Project-specific conventions & gotchas for an AI to respect
  - Do not assume the database exists in dev: many handlers return mock data and DB connection is skipped. To test DB-backed flows, set `NODE_ENV` to `production` (or remove the `development` check) and provide `MONGODB_URI`.
  - Authentication in dev: use credentials from `client/src/config.js` (admin/hr/employee). POST `/api/auth/login` returns a JWT whose payload is expected by `middleware/auth.js` (decoded fields: `userId`, `email`, `role`, `name`).
  - Registration and profile updates are disabled in dev. Changes to user data require running with DB or updating `seed.js`.
  - Routes commonly use Joi for validation (see `server/routes/onboarding.js`) — new endpoints should validate inputs similarly.
  - Authorization pattern: `auth` middleware attaches `req.user`; `authorize(['admin','hr'])` then checks `req.user.role`. Follow that pattern when adding endpoints.
  - Error handling: centralized error middleware in `server/index.js` logs stack and returns minimal error info unless `NODE_ENV==='development'`.

- Integration points to be aware of
  - `puppeteer` — used for PDF generation under `server/services` or `server/routes/reports.js` (watch for headless chrome concerns in CI).
  - `nodemailer` — email workflows (OTP verification). Use `EMAIL_USER`/`EMAIL_PASS` env vars.
  - `socket.io` — real-time updates; client connects using `config.socketUrl`.
  - Cron jobs / scheduled alerts use `node-cron` (check `server/services/alertService.js`).

- Useful examples the agent can use when modifying code
  - To add a secured route: create `server/routes/myRoute.js`, require `auth` and `authorize` as needed, mount with `app.use('/api/my', myRoute)` in `server/index.js`.
  - To return mock data in dev mode (consistent with existing patterns): wrap heavy DB logic with `if (process.env.NODE_ENV === 'development') { return res.json(mockData); }` as seen in `server/routes/ml.js`.
  - To use dev credentials for tests or local flows: read `client/src/config.js` instead of hardcoding values.

- What NOT to change without confirmation
  - The development toggles in `server/index.js` and `server/routes/*` — changing them affects local developer experience and CI expectations.
  - The JWT payload structure and `auth` middleware contract — many components rely on `req.user.{_id,role,email,name}`.

If anything above is unclear or you'd like me to expand an example (e.g., add a new secure route, or update an ML endpoint to use a persisted model), tell me which area to expand and I'll iterate. 
