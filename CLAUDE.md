# CLAUDE.md

Guide for working with this repository. The full documentation is in `docs/`
(published at <https://deepbluecltd.github.io/RCO/docs/>). Read the page for
the area you are changing.

## Project overview

VAL (Vault Asset Log) is a secure asset register built with React, react-admin
and TypeScript, served by soul-cli over SQLite. It manages items (media
assets), batches, projects, loans, dispatch, destruction and vault locations,
with role-based access and an audit trail. The repository calls it RCO.

| For                                       | Read                                                      |
| ----------------------------------------- | --------------------------------------------------------- |
| What the app is for, and its rules        | `docs/processes/`                                         |
| How to use it, written for users          | `docs/user-guide/`                                        |
| How it is put together                    | `docs/architecture/index.md`                              |
| Pages, hooks and start-up                 | `docs/architecture/frontend.md`                           |
| Data provider, lifecycle callbacks        | `docs/architecture/data-provider.md`                      |
| soul, extensions, endpoints               | `docs/architecture/server.md`                             |
| Roles and permissions                     | `docs/architecture/roles.md`                              |
| Tables and views                          | `docs/architecture/database.md`                           |
| Set-up, commands, adding a kind of record | `docs/maintaining/development.md`                         |
| Tests                                     | `docs/maintaining/testing.md`                             |
| Looking for bugs by using the app         | `docs/maintaining/exploratory-testing.md`                 |
| Migrations                                | `docs/maintaining/database-changes.md`                    |
| Releases, Heroku                          | `docs/maintaining/releases.md`                            |
| Installing for clients                    | `docs/runbooks/podman.md`, `docs/runbooks/zip-install.md` |
| The documentation site, demo and previews | `docs/gh-pages.md`                                        |

## Commands

Node 24 and yarn 1.

- `yarn serve:dev` and `yarn dev` - server (port 8000) and app (port 5173) for
  development. `yarn serve:dev:large` uses the large test database
- `yarn dev:mock` - the app with generated data and no server
- `yarn build` - type check and build. `yarn build:test` has the test theme,
  `yarn build:demo` runs the backend in the browser (`src/demo/`)
- `PORT=8000 yarn serve` - serve the build, as in production
- `yarn test [path]` - Jest unit tests
- `yarn test:integration` - against a real soul server
- `yarn e2e` - Playwright. Run `yarn build` first for the `production` project;
  `PLAYWRIGHT_CHROMIUM_PATH` uses an existing Chromium. `yarn e2e:coverage`
  measures coverage
- `yarn lint` (max warnings: 0) and `yarn format` - run both before committing:
  there is no git hook
- `yarn docs:dev` / `yarn docs:build` - the documentation site (run
  `yarn --cwd docs install` first). A dead link fails the build

## Rules

- **The repository, its issues and the site are public.** Name no client, and
  put no real data in the sample databases or screenshots.
- **Documentation changes in the same pull request as the code.** For every new
  or changed feature, check both, and say in the pull request what you updated,
  or why nothing needed it:
  - the user guide, `docs/user-guide/`, if users will see or do anything
    differently. It ships inside the app, so follow its rules in
    `docs/gh-pages.md`, and retake its pictures if the pages look different;
  - the system documentation: the process page, and the architecture,
    maintaining or runbook page.
- **Every pull request that adds or changes something users see has screenshots
  in its description**: before and after for a change, after for something new.
  Fill in `.github/pull_request_template.md`, which GitHub does not apply to
  pull requests opened through its API. How to add pictures without a browser:
  `docs/maintaining/development.md`, "Screenshots in a pull request".
- **Client databases change only through migrations**: a dated `.sql` file in
  `db/Scripts/migrations/`, safe to run twice, applied to `db/RCO2.sqlite`,
  listed in `db/Scripts/migrations/README.md`, and mentioned in the pull request
  and release notes. After a schema change, run
  `node db/Scripts/rebuild-large.js` and commit both databases (tests check).
- **Running the app changes `db/*.sqlite`**: restore them before committing,
  unless the change is a migration.
- **Every change to a record is audited.** A new resource needs an entry in
  `lifecycleCallbacks` (`src/providers/dataProvider/index.ts`). `updateMany`
  skips the update callbacks, so bulk actions must audit for themselves.
- **Nothing is deleted**, except rows in `itemCode`, `itemCave` and
  `itemHandle`. Reference data is made inactive.
- **The server enforces permissions** (`_roles_permissions`). `useCanAccess`
  only hides things.
- **Names that clients choose** (such as "project") come from the `configData`
  table, through `useConfigData`. Don't write them into the code.
- `soul-cli` is pinned: `src/demo/soulEmulator.ts` copies its behaviour, so
  check it when upgrading.
- Keep `Procfile` and `.env` tracked: the Heroku app `main-rco` deploys from
  them. `TOKEN_SECRET` belongs in the environment, never in `.env`.
- `.env` never enters the container image (`.containerignore` is an allowlist).
- Never run `scripts/gh-pages/publish.cjs` in a normal checkout: it pushes to the
  live site.
- **Changes that users will notice get a line in `CHANGELOG.md`**, under "Next
  release". The app shows it, so write for vault staff, with no links.
- The version comes from git tags. Leave `version` in `package.json` alone.

## Code style

- Strict TypeScript, explicit function return types, single quotes, no
  semicolons. No React import is needed for JSX.
- Resource names are the `R_` constants in `src/constants.ts`; table types are
  global, in `src/types.d.ts`.
- Mock mode has branches on `process.env.MOCK`; keep them working when changing
  filters or null checks.
