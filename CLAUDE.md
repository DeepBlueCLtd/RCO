# CLAUDE.md

Developer guide for working with this repository.

## Project Overview

VAL (Vault Asset Log) is a secure asset register application built
with React, React-Admin, and TypeScript. It manages items (media
assets), batches, projects, dispatch, destruction, and vault locations
with role-based access control and comprehensive audit logging.

## Build & Development Commands

### Development

- `yarn dev` - Start development server with Vite (opens at
  <http://localhost:5173>)
- `yarn dev:mock` - Start with mock data (uses LocalForage instead
  of backend)
- `yarn serve:dev` - Run soul-cli backend for development (requires
  `dist` folder to exist first)

### Building

- `yarn build` - Build production application (runs TypeScript
  compiler + Vite build)
- `yarn build:prod` - Same as `yarn build`
- `yarn build:test` - Build test instance with cosmetic changes
  (different color scheme/title)
- `yarn build:demo` - Build the hosted demo: the backend runs in the browser
  (sql.js over `db/RCO2.sqlite`, see `src/demo/`). Published to GitHub Pages
  for `main` and for each pull request (`docs/gh-pages.md`)

### Documentation site

- `yarn docs:dev` / `yarn docs:build` - The site built from `docs/` with
  VitePress (run `yarn --cwd docs install` first; it has its own
  `package.json`). Published at <https://deepbluecltd.github.io/RCO/docs/>.
  How to add a page: `docs/gh-pages.md`

### Production Server

- `yarn serve` - Serve production build via soul-cli (requires building first)
  - Uses SQLite database at `./db/RCO2.sqlite`
  - Requires `.env` file with `TOKEN_SECRET`
  - Default port: 8000 (configurable via `PORT` env var)
- `yarn serve:large` / `yarn serve:dev:large` - As `serve` / `serve:dev`, but
  with the large-volume test database `db/RCO2-large.sqlite` (127k items,
  4k batches, 1.1k projects). Same schema, users and permissions as
  `RCO2.sqlite`. After any schema change to `RCO2.sqlite`, rebuild it with
  `node db/Scripts/rebuild-large.js` and commit it
  (`db/Scripts/__tests__/large-db.test.js` fails until you do)

### Heroku (`main-rco`)

The Heroku app `main-rco` deploys this repo: the Node buildpack runs
`yarn build`, then `Procfile` runs `yarn serve $PORT`. It serves the committed
`db/RCO2.sqlite` and reads the committed `.env`, so keep `Procfile` and `.env`
tracked; set `TOKEN_SECRET` as a Heroku config var, not in `.env`.

### Testing

- `yarn test` - Run Jest unit tests
- `yarn test:integration` - Run integration tests against a real soul-cli
  server (temporary copy of `db/`, seeded test users)
- `yarn e2e` - Run Playwright e2e tests. Starts soul on port 8000 (same
  harness as the integration tests) and the Vite dev server itself; set
  `PLAYWRIGHT_CHROMIUM_PATH` to use an existing Chromium. The `production`
  project also tests the built app (run `yarn build` first), served by soul
  with `_extensions` on port 8100, as `yarn serve` does
- `yarn e2e-ui` - Run Playwright tests in UI mode
- `yarn e2e:coverage` - Run the dev e2e tests while recording Chromium's
  JavaScript coverage, then report it against `src/` (HTML in
  `coverage-e2e/`). Files no test loads count as 0%. Published to GitHub
  Pages with the demo: `/coverage/` for `main`, `/pr/<number>/coverage/`
  for pull requests (`docs/gh-pages.md`)

### Code Quality

- `yarn lint` - Run ESLint with auto-fix (max warnings: 0)
- `yarn format` - Format code with Prettier

### Setup

- `yarn` - Install dependencies
- `yarn prepare` - Install Husky git hooks (runs lint-staged on commit)

### Releases

To create a new release for clients:

```bash
# Create and push a version tag - that's all you need to do
git tag v1.0.2
git push origin v1.0.2
```

The GitHub Actions release workflow (`.github/workflows/release.yml`) automatically:

1. Updates `package.json` version from the tag
2. Runs tests (must pass)
3. Creates GitHub Release with source code
4. Auto-generates release notes from commits

**Note:** The `version` field in `package.json` is a placeholder - git tags are the source of truth for version numbers.

### Container Image (podman)

Each `v*` tag also attaches an OCI image (`rco-<version>-amd64.tar.gz`, its
`.sha256` and an SPDX SBOM) to the release (`image` job in `release.yml`).
Clients load it with podman; databases stay outside the container. Runbook:
`docs/runbooks/podman.md`.

- `Containerfile`, `.containerignore` (allowlist; `.env` never enters it)
- `scripts/container/build.sh [version]` - build locally (podman or docker)
- `scripts/container/smoke-test.sh <image>` - the checks CI runs on the image
- `scripts/container-start.js` - entrypoint: production (`RCO_DB_DIR`, or
  `RCO_DB` + `RCO_SECURITY_DB`, or a mounted `/data`) or demo mode (bundled
  dev databases, copied to `/tmp`, password `demo`). Rules and checks in
  `scripts/container/startup.js`
- `GET /runtime-config.json` (`_extensions/api.js`) sends `RCO_INSTANCE` and
  `RCO_INSTANCE_LABEL` to the client (`src/utils/runtime-config.ts`), and in
  demo mode only the demo logins (`RCO_DEMO_USERS`, `RCO_DEMO_PASSWORD`, set
  by the entrypoint), which the login page shows. Demo password: `demo`
  (container and hosted demo; `RCO_DEMO_PASSWORD` overrides it in the image)
- The repo's `db/RCO2.sqlite` is the image's demo database: keep every
  migration applied to it (`db/Scripts/__tests__/migrate.test.js` checks)

### Client Deployment (Air-Gapped Environments)

For deploying to secure/air-gapped client environments:

**On Build Machine (must match target OS):**

1. Download release source code from GitHub
2. Install dependencies: `yarn install --frozen-lockfile`
3. Build production frontend: `yarn build`
4. Create deployment package containing:
   - `dist/` - Built React frontend
   - `_extensions/` - Production soul-cli extensions
   - `_devExtensions/` - Authentication implementation (required by `_extensions/`)
   - `node_modules/` - All dependencies (includes platform-specific native modules)
   - `package.json` - Package metadata
   - `db/Scripts/migrations/` - SQL migrations (scripts only, not the
     databases)
   - `db/Scripts/check-db.js` - read-only database report, run before and
     after migrating (`node db/Scripts/check-db.js db/RCO2.sqlite`)
   - `db/Scripts/migrate.js` - applies every migration in date order
     (`node db/Scripts/migrate.js`)
5. Zip the package for transfer

**On Target Server:**

1. Extract deployment package
2. Ensure `.env` file exists with required variables (`TOKEN_SECRET`, etc.)
3. Ensure `db/` folder exists with `RCO2.sqlite` and `Security.sqlite` databases
4. Back up `db/RCO2.sqlite` (with the server stopped). To copy a database
   while it is in use, use SQLite's backup (see
   `docs/runbooks/v1.1.0-dev-pilot.md`), never `cp`
5. Apply every migration in `db/Scripts/migrations/` added since the
   previously deployed release, oldest (earliest date) first:

   ```bash
   sqlite3 db/RCO2.sqlite \
     < db/Scripts/migrations/2026-11-19-item-protection-permissions.sql
   ```

   If the `sqlite3` tool isn't installed, use Node (already on the server
   for soul):

   ```bash
   node -e "
     const Database = require('better-sqlite3')
     const sql = require('fs').readFileSync(process.argv[1], 'utf8')
     new Database('db/RCO2.sqlite').exec(sql)
   " db/Scripts/migrations/2026-11-19-item-protection-permissions.sql
   ```

   The release notes list new migrations; if in doubt, applying one again
   is safe (see Database Changes)

6. Start server: `yarn serve`

**Important Notes:**

- **DO NOT** copy `db/` folder or `.env` from build machine - these contain target-specific data
- Build machine OS must match target OS (native modules like `better-sqlite3` are platform-specific)
- Build machine and target server both need Node 24 (`engines` in
  `package.json`); native modules are built for one Node version
- Database changes (schema or data such as permissions) only reach a client
  through step 5: the code deploys, but the client's own database does not change
- For `.env` changes, manually update target `.env` file

## Architecture

### Frontend Stack

- **React 18** + **TypeScript** with strict mode enabled
- **React-Admin 5.15** - Admin framework providing CRUD
  interfaces, routing, auth
- **Material-UI v5** - UI components and theming
- **Vite** - Build tool and dev server
- **React Hook Form + Yup** - Form validation

### Backend

- **soul-cli** (v0.12.2, on Node 24) - Node.js backend serving SQLite database
  via REST API
- Custom API extensions in `_extensions/` and `_devExtensions/`
- SQLite database at `db/RCO2.sqlite`

### Data Provider Architecture

The data provider (`src/providers/dataProvider/index.ts`) sits
between React-Admin and the backend:

- In production: REST API via soul-cli (`/api/tables`)
- In mock mode: LocalForage (IndexedDB) for offline development
- In the hosted demo (`yarn build:demo`): the production REST code, answered
  in the browser by `src/demo/` (an axios adapter emulating soul-cli)
- Wraps base provider with lifecycle callbacks for audit logging
- Custom methods for loan operations (`loanItems`, `returnItems`)
- Configuration data fetched from `_config` table

### Authentication & Authorization

Located in `src/providers/authProvider/`:

- Token-based auth stored encrypted in localStorage
- User roles: `rco-user`, `rco-power-user`, superuser
- Permission system controls read/write/delete per resource
- Session timeout: 1 hour (idle timer in App.tsx)
- Password expiration: 120 days with validation schema
- Audit trail for all login/logout events

### Resource Lifecycle Callbacks

Each resource has lifecycle hooks in `src/providers/dataProvider/resource-callbacks/`:

- `UserLifeCycle.ts` - Password hashing, role management
- `ItemLifeCycle.ts` - Item creation/update audit, vault location tracking
- `BatchLifeCycle.ts` - Batch number generation, child item updates
- `ProjectLifeCycle.ts` - Project audit tracking
- `DispatchLifeCycle.ts` - Dispatch state management
- `DestructionLifeCycle.ts` - Destruction workflow
- `ReferenceItemLifeCycle.ts` - Generic reference data lifecycle

All callbacks use the `trackEvent` audit function to log changes.

### Key Resources & Routes

Defined in `src/App.tsx` and `src/constants.ts`:

- **Items** (`R_RICH_ITEMS`, `R_ALL_ITEMS`) - Media assets with
  complex relationships
- **Batches** (`R_BATCHES`) - Collections of items
- **Projects** (`R_PROJECTS`) - Configurable project/programme
  entities
- **Dispatch** (`R_DISPATCH`) - Item dispatch workflows with
  hastener tracking
- **Destruction** (`R_DESTRUCTION`) - Item destruction workflows
- **Vault Locations** (`R_VAULT_LOCATION`) - Storage locations
- **Users** (`R_USERS`) - User management
- **Audit** (`R_AUDIT`) - Comprehensive audit log
- **Reference Data** - Multiple lookup tables (protective marking,
  cat codes, departments, etc.)

### State Management

- React-Admin built-in state (no Redux)
- LocalForage for mock data persistence
- `NotificationContext` (src/context/) for app-wide notifications
- Custom hooks in `src/hooks/`:
  - `useAudit` - Audit logging helper
  - `useCanAccess` - Permission checking
  - `useRefTable` - Reference data fetching

### Important Type Definitions

All in `src/types.d.ts`:

- Database entities extend `RCOResource` (has `id`) or
  `ResourceWithCreation` (adds `createdAt`, `createdBy`)
- `CustomDataProvider` - Extended data provider interface
- `Permission`, `ResourcePermissions` - Access control types
- All SQL table types: `Item`, `Batch`, `Project`, `Dispatch`,
  `Destruction`, etc.

### Custom Extensions

- `_extensions/api.js` - Production wrapper that serves client and imports auth endpoints
- `_devExtensions/` - Soul authentication implementation (login, password management, lockout)
  - Required by `_extensions/api.js` in production
  - Used directly by `yarn serve:dev` during development
- Extensions integrate with soul-cli to add custom Express routes

### Configuration

- `.env` - Environment variables (`TOKEN_SECRET`,
  `VITE_DATA_VERSION`, `VITE_APP_VERSION`)
- Database location: `_devExtensions/db-paths.js`, used by soul's `--d` in the
  container and by every extension. `RCO_DB_DIR`, or `RCO_DB` +
  `RCO_SECURITY_DB`; default `./db/`
- `_config` table in database - Runtime config (project names,
  labels, report settings)
- `src/constants.ts` - Resource names, icons, validation criteria

### Test Configuration

- **Jest** tests in `src/providers/dataProvider/tests/`
- **Playwright** e2e tests in `e2e/tests/`
- Test environment: jsdom
- Mock data generators in `src/utils/generateData.ts`

### Encryption & Security

- `src/utils/encryption.ts` - crypto-js for client-side token encryption
- Password hashing with bcryptjs (server-side in extensions)
- Audit logging for security-related events
- Password validation schema enforces complexity requirements

### ESLint Configuration

- TypeScript strict rules with `@typescript-eslint`
- Single quotes, no semicolons
- Explicit function return types required
- React 18 JSX transform (no need for React import)

### Git Hooks

Husky pre-commit hook runs:

1. ESLint on `.ts`, `.tsx`, `.js`, `.jsx` files
2. Prettier on all source files

## Common Development Patterns

### Adding a New Resource

1. Define types in `src/types.d.ts`
2. Add resource name constant to `src/constants.ts`
3. Create resource folder in `src/resources/[name]/` with Form, List, Show components
4. Export resource config from `src/resources/[name]/index.tsx`
5. Add lifecycle callbacks in `src/providers/dataProvider/resource-callbacks/`
6. Register in `lifecycleCallbacks` array in `src/providers/dataProvider/index.ts`
7. Add route and permissions in `src/App.tsx`

### Running Tests for a Single Test File

```bash
yarn test path/to/test-file.test.ts
```

### Database Changes

- Database schema is managed in SQLite files in `db/` directory
- Changes that client databases need (schema or data, e.g. permissions) go
  in `db/Scripts/migrations/` as dated `.sql` files
  (`YYYY-MM-DD-description.sql`), applied to `db/RCO2.sqlite` in the repo
  and manually to each client database at deployment
- Write migrations so running them twice does no harm (e.g. `UPDATE ... SET`,
  `CREATE TABLE IF NOT EXISTS`), list each new one in
  `db/Scripts/migrations/README.md`, and mention it in the PR and release
  notes
- Increment `VITE_DATA_VERSION` in `.env` to trigger data reload
- Use `loadDefaultData()` in `src/utils/init-data.ts` for seed data

### Working with soul-cli

- Backend API: `http://localhost:8000/api/tables`
- soul-cli serves SQLite via REST with query parameters:
  - `_page`, `_limit` - Pagination
  - `_ordering` - Sort (prefix `-` for DESC)
  - `_filters` - Key:value pairs with operators (`__eq`, `__neq`, `__null`, etc.)
  - `_search` - Full-text search
