# Development

## Set up

You need Node.js 24, yarn 1 and git. The version of Node.js matters: yarn
refuses to install with another.

```bash
git clone https://github.com/DeepBlueCLtd/RCO.git
cd RCO
yarn
```

Then run the server and the app, in two terminals:

```bash
yarn serve:dev
```

```bash
yarn dev
```

The app opens at `http://localhost:5173`, using the server on port 8000. Sign
in to the sample database as `20300`, password `admin`. If VAL asks for a new
password, that is the 120 day rule: choose any, it only changes your copy.

The sample databases are tracked in git, and using the app changes them. Before
you commit, put them back:

```bash
git restore db/RCO2.sqlite db/Security.sqlite
```

## Commands

| Command                | Does                                                                     |
| ---------------------- | ------------------------------------------------------------------------ |
| `yarn dev`             | The app, reloading as you edit                                           |
| `yarn dev:mock`        | The app with generated data in the browser, and no server                |
| `yarn serve:dev`       | The server, for `yarn dev`                                               |
| `yarn serve:dev:large` | The same, with 127,000 items                                             |
| `yarn build`           | Check types and build `dist/`                                            |
| `PORT=8000 yarn serve` | Serve the built app as in production                                     |
| `yarn build:test`      | A build with the red theme, for a client's test instance                 |
| `yarn build:demo`      | The [demo](../gh-pages.md#the-in-browser-backend), which needs no server |
| `yarn lint`            | ESLint, fixing what it can; warnings fail it                             |
| `yarn lint:check`      | The same, without fixing. GitHub runs it on every pull request           |
| `yarn format`          | Prettier                                                                 |

Tests have [a page of their own](testing.md).

No git hook runs these for you. Run `yarn lint` and `yarn format` before you
push.

## Making a change

1. Branch from `main`.
2. Make the change, with a test. If it touches the database, read
   [Database changes](database-changes.md).
3. Change the documentation in the same pull request:

   | If the change affects                          | Update                                                                                                           |
   | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
   | What users see or do: a page, a button, a rule | The [user guide](../user-guide/index.md), which ships in the app, and its [pictures](../gh-pages.md#screenshots) |
   | How a process works                            | Its page in [Business processes](../processes/index.md)                                                          |
   | How VAL is built, installed or looked after    | The page under Architecture, Maintaining or Operations                                                           |

   If nothing needs to change, say so in the pull request.

4. If users will notice it, add a line to `CHANGELOG.md` under "Next release"
   ([how to write it](releases.md#the-changelog)).
5. Open a pull request, and fill in the template. If anything looks different,
   it needs [screenshots](#screenshots-in-a-pull-request). GitHub runs every
   test, and adds a comment linking a working copy of the app with your change
   in it.

Merging to `main` updates the public demo and this site. Clients get nothing
until there is a [release](releases.md).

### Screenshots in a pull request

Every page, dialog, form, table, button or message that is new or looks
different needs a picture in the pull request's description, so that it can be
reviewed without running the app. Show before and after for a change, in windows
of the same size; after is enough for something new. If the change is about
fitting the window, say what size the window is.

Take them from the demo (`yarn build:demo && yarn preview`), which has sample
data only: the repository is public. The [public demo](https://deepbluecltd.github.io/RCO/demo/)
runs `main`, so it will do for "before".

In a browser, drag the pictures into the description. Without one (GitHub's API
can't attach pictures):

1. Commit the pictures to your branch, in `pr-screenshots/`, and push.
2. Link each by that commit's full hash, not by the branch, which goes away:
   `https://raw.githubusercontent.com/DeepBlueCLtd/RCO/<commit>/pr-screenshots/<name>.png`
3. Delete the folder in another commit and push. The links keep working, and
   merging (by squash) leaves no pictures in `main`.

If the pull request also updates pictures in `docs/`, link those in the same way
instead of adding copies.

## Adding a kind of record

1. Create the table, in a [migration](database-changes.md), with its
   permissions for each role.
2. Add its type to `src/types.d.ts`, and its name to `src/constants.ts` as an
   `R_` constant and in `ResourceTypes`.
3. Add its pages in `src/resources/<name>/`, exported from `index.tsx`. For
   plain reference data, the generic pages will do.
4. Add its [lifecycle callbacks](../architecture/data-provider.md#lifecycle-callbacks),
   so that changes are audited.
5. Register it in `src/App.tsx`, and in the menu, `src/components/Layout/SideMenus.tsx`,
   or on the Reference Data page.
6. Add it to `availableResources` in `src/resources/audit/AuditList.tsx`, so the
   audit log can filter by it.

## Conventions

- Strict TypeScript. Single quotes, no semicolons, and a return type on every
  function.
- `src/components/` is for pieces used by several pages, `src/hooks/` for hooks.
- Decisions that are hard to reverse are written up in `docs/adr/`.
- The repository is public. Name no client in code, commits, issues or pull
  requests.
