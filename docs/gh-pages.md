# Documentation site, demo and previews (GitHub Pages)

The project's GitHub Pages site holds this documentation, a demo of `main`, a
preview of each pull request, and frontend test coverage reports. Nothing on it
needs a server: each copy of the app carries its own backend, running in the
browser.

## What is where

| Path                     | Content                                                        | Published by                       |
| ------------------------ | -------------------------------------------------------------- | ---------------------------------- |
| `/`                      | Landing page: demo accounts, list of pull request previews     | every publish (`pages/index.html`) |
| `/docs/`                 | This documentation, from `docs/` on `main`                     | `static.yml`                       |
| `/demo/`                 | The app, built from `main`                                     | `.github/workflows/static.yml`     |
| `/coverage/`             | e2e coverage of `main`                                         | `static.yml`                       |
| `/pr/<number>/`          | The app, built from the pull request                           | `.github/workflows/pr-preview.yml` |
| `/pr/<number>/docs/`     | The documentation from the pull request, if it changes `docs/` | `pr-preview.yml`                   |
| `/pr/<number>/coverage/` | e2e coverage of the pull request                               | `pr-preview.yml`                   |
| `/prs.json`              | The list shown on the landing page                             | `pr-preview.yml`                   |

Each pull request gets a comment linking its preview, updated on every push. The
preview is published as soon as it is built, a few minutes after the push. Its
coverage report is added about ten minutes later, when the browser tests finish.
Browser tests that fail in the coverage run don't fail the build, but there is
then no coverage report, and the comment says how many tests failed.
Previews are kept when the pull request closes; the list records whether it
was merged or closed. Pull requests from forks are not previewed (their
workflow token cannot write to the repository).

Previews take their landing page from the base branch, so a change to
`pages/index.html` shows only once it is merged. Pull request comments link to
the landing page's `#demo` and `#previews` headings: keep those ids.

GitHub limits a Pages site to 1 GB, and each preview takes about 7 MB (12 MB
with documentation).

## The documentation

The pages are the Markdown files in `docs/`, built with
[VitePress](https://vitepress.dev). They also have to read well on GitHub, so
keep to plain Markdown, with diagrams in `mermaid` code blocks
(`docs/.vitepress/theme/MermaidDiagram.vue` draws them).

```bash
yarn --cwd docs install
```

```bash
yarn docs:dev
```

To add a page, create the file and list it in the sidebar in
`docs/.vitepress/config.mts`. `yarn docs:build` fails on a dead link between
pages, and CI runs it on every pull request. Link to files outside `docs/` by
their GitHub address.

`docs/` has its own `package.json` and `yarn.lock`, so the site's packages stay
out of the app, its container image and its SBOM. `resolutions` there moves
VitePress 1 from Vite 5 to Vite 6, for its security fixes; drop it when
VitePress 2 is released.

The site is public. Name no client, and describe no client's own setup.

### The user guide

`docs/user-guide/` is for the vault's staff, not for maintainers. It is built
into the app as well as this site: **User guide** in VAL's menu shows the same
files, with a search ([how](architecture/frontend.md#the-user-guide)). Clients'
networks have no internet access, so:

- link only to pages and pictures inside `docs/user-guide/`. The rest of the
  documentation may link to it;
- use plain Markdown only: no `mermaid`, no HTML, and nothing special to
  VitePress;
- link a new page from `index.md`. The order of the links there is the order of
  the contents list in VAL. Add it to the sidebar in `docs/.vitepress/config.mts`
  too;
- say what to do and why, not how it works, and don't mention the code;
- when a process or a button changes, change its page here as well as the one in
  `docs/processes/`, in the same pull request.

Unit tests (`src/userGuide/guide.test.ts`) check the first three.

### Screenshots

`docs/images/` is made from the demo by a script, so the pictures show sample
data only. After a change to how a page looks, build the demo and leave it
running:

```bash
yarn build:demo && yarn preview
```

Then, in another terminal:

```bash
node scripts/docs-screenshots.cjs
```

The user guide's pictures, in `docs/user-guide/images/`, come from the same
demo:

```bash
node scripts/user-guide-screenshots.cjs
```

It follows the guide's own steps, from receiving an item to destroying it. If it
stops with an error, the guide probably needs a change too.

## The in-browser backend

`yarn build:demo` builds the app with `VITE_DEMO=true`. At start-up
(`src/main.tsx`) the app then loads `src/demo/`, which:

- opens a copy of `db/RCO2.sqlite` in memory with
  [sql.js](https://sql.js.org) (SQLite compiled to WebAssembly);
- adds the demo accounts from `src/demo/credentials.ts`;
- marks reports with the `DEMO-` prefix;
- installs an axios adapter that answers the app's API calls
  (`src/demo/soulEmulator.ts`): soul-cli's rows API with auth on, and the
  login and password endpoints in `_devExtensions/`.

It then runs as a demo instance, as the container image's demo mode does:
test colours, a "DEMO DATA" banner, "DEMO" in the tab title, and the demo
logins on the sign-in page (`applyHostedDemo` in
`src/utils/runtime-config.ts`).

So the demo runs the production code paths: the same data provider, auth
provider and role permissions (from `_roles_permissions`) as a real server.
Changes last until the page is reloaded. A tab that the demo opens, as for an
item, starts with a copy of the data, and each tab then keeps its own changes.
The emulator follows soul-cli
0.12.2 for what RCO uses (it does not emulate OR/NOT filter groups,
aggregates or the batch endpoint); if soul is upgraded, check
`soulEmulator.ts` against it
(`src/demo/soulEmulator.test.ts` covers the behaviour the app relies on).

Demo accounts (all with password `demo`): `demo` (power user),
`demo-user` (user), `demo-viewer` (read only). The password is public: it
appears on the demo's login page, the landing page and in preview comments,
and must match
`src/demo/credentials.ts` (a unit test checks this).

Run the demo locally:

```bash
yarn build:demo
```

```bash
yarn preview
```

## The gh-pages branch

`scripts/gh-pages/publish.cjs` writes the site to the `gh-pages` branch.
The branch holds a single commit, replaced on each publish, so old previews
do not grow the repository's history. Concurrent publishes are safe: the push
uses `--force-with-lease` and retries from the new tip.

### One-off setup

In the repository's **Settings → Pages**, set **Source** to **Deploy from a
branch**, branch `gh-pages`, folder `/ (root)`. The branch is created by the
first publish (a push to `main`, a manual run of _Publish site to GitHub
Pages_, or a pull request).

### Removing a preview

Previews are kept indefinitely. To remove one, delete `pr/<number>/` and its
entry in `prs.json` on the `gh-pages` branch.
