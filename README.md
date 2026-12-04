# FlexTraff admin panel

React 19 + Vite 7 + Tailwind single-page app for monitoring junctions and
managing signal settings, users and access. All data comes from the FlexTraff
backend API; the browser never talks to the database.

## Quick start

```bash
cd Panel_Frontend/flextraff_frontend
cp .env.example .env.local      # VITE_API_BASE_URL=http://localhost:8001
npm ci
npm run dev                     # http://localhost:3000
```

Run the backend locally on port 8001 and add `http://localhost:3000` to its
`ALLOWED_ORIGINS`.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 3000 |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm test` | Vitest unit tests |
| `npm run build` | Production build in `dist/` |

## Configuration

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Backend base URL, no trailing slash. (`VITE_API_BASE` is still read for older Vercel settings.) |
| `VITE_WS_URL` | Optional override for the live log WebSocket; defaults to `<API>/ws/logs` |

Set these in Vercel → Project → Settings → Environment Variables. If you
change the API host, update `connect-src` in `vercel.json`'s
Content-Security-Policy too.

## How it is built

```
src/
  config.js                 build-time settings and shared limits
  lib/apiClient.js          the only HTTP client: in-memory access token, refresh on 401
  lib/useApi.js             data loading with request cancellation
  lib/traffic.js            pure helpers (tested)
  context/AuthContext.jsx   session restored from the server on load
  context/ThemeContext.jsx  dark/light theme and colour tokens
  components/layout/        layout route with the sidebar
  components/auth/          route guards
  components/ui/            cards, fields, badges, pagination, toasts, confirm dialogs
  pages/                    one folder per area, lazy-loaded
```

### Authentication

* Sign in: password → (first time) emailed code → authenticator setup with
  recovery codes; later sign-ins: password → authenticator or recovery code.
* The access token lives in memory only. The refresh token is an httpOnly
  cookie set by the backend, so it is never readable by JavaScript.
* On load the panel restores the session through the cookie and asks the
  server who the user is. Route guards are cosmetic: the backend checks every
  permission on every request.
* Admins can reset passwords and 2FA, sign users out everywhere and read the
  audit log. Users change their own password on **Your account**; a password
  set by an admin must be changed at the next sign-in.

The refresh cookie is cross-site between `*.vercel.app` and the API host.
Browsers that block third-party cookies (Safari) will ask for a new sign-in
after each reload unless the panel and API share a parent domain (set the
backend's `COOKIE_DOMAIN`).

### Roles

| | Admin | Operator | Observer |
|---|---|---|---|
| View assigned junctions | all | assigned | assigned |
| Change signal controls / scanners | yes | with operate access | no |
| Junctions, users, audit log | yes | no | no |

## Deployment

Vercel builds `Panel_Frontend/flextraff_frontend`. `vercel.json` adds the SPA
rewrite and security headers (CSP, HSTS, frame denial, referrer and
permissions policies). Preview deployments need the backend's
`ALLOWED_ORIGIN_REGEX` to match their URLs.

CI (`.github/workflows/ci.yml`) runs lint, tests, a check that no Supabase
client or stored tokens slipped back in, `npm audit` and the build.

## Not yet done

* End-to-end tests (Playwright) and TypeScript.
* Self-service "forgot password" by email; today an admin resets it.
