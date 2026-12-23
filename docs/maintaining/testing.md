# Testing

Three kinds of test, each covering what the one before can't:

| Command                 | Tests                                  | Against                               | Files                                                         |
| ----------------------- | -------------------------------------- | ------------------------------------- | ------------------------------------------------------------- |
| `yarn test`             | Functions and components               | Nothing: Jest, in a simulated browser | `*.test.*` in `src/`, `db/`, `scripts/` and `_devExtensions/` |
| `yarn test:integration` | The API: passwords, permissions, roles | A real soul server                    | `integration/`                                                |
| `yarn e2e`              | Whole processes, as a user             | A real server and Chromium            | `e2e/tests/`                                                  |

The last two start their own server on a temporary copy of the sample
databases, with test users added, so they never change yours.

GitHub runs all three on every pull request.

For finding what no test covers yet, there is a checklist for
[exploratory testing](exploratory-testing.md).

## Running fewer

```bash
yarn test src/resources/dispatch
```

```bash
yarn e2e --project=chromium loan
```

`yarn e2e-ui` opens Playwright's window, where you can step through a test.

## Browser tests

- Playwright needs a browser: `yarn playwright install chromium` once, or set
  `PLAYWRIGHT_CHROMIUM_PATH` to one you have.
- Stop `yarn serve:dev` first. The tests need port 8000, and 8100 for the
  production project.
- The `production` project tests the built app, so run `yarn build` before it.
- `e2e/helpers.ts` has functions to sign in, add a batch of items and read the
  database.

Each business process has a browser test that follows it from start to end.
They are the most exact description of what VAL does: each
[process page](../processes/index.md) links to its own.

## Coverage

`yarn e2e:coverage` measures how much of the app the browser tests use. The
[report for `main`][coverage] is published, and each pull request gets one.

[coverage]: https://deepbluecltd.github.io/RCO/coverage/
