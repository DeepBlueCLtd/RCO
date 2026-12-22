# The server

The server is [soul](https://github.com/thevahidal/soul) (`soul-cli` on npm):
one Node.js process that serves a SQLite file as a REST API. VAL adds a folder
of extensions, which soul loads at start-up as extra Express routes.

```mermaid
flowchart LR
  request([Request]) --> path{Path}
  path -- "/api/tables/..." --> perms["soul: check the role,<br/>then read or write"]
  path -- "/api/login and others" --> handlers["VAL's extensions"]
  path -- "/ and assets" --> dist["Built web app, dist/"]
  perms --> db[("RCO2.sqlite")]
  handlers --> db
```

## Starting it

`yarn serve` runs soul with these settings:

| Setting                    | Meaning                                                      |
| -------------------------- | ------------------------------------------------------------ |
| `--d ./db/RCO2.sqlite`     | The database to serve                                        |
| `--e ./_extensions`        | The folder of extensions                                     |
| `--p`, `--h 0.0.0.0`       | Port, from `PORT`, and listen on every network interface     |
| `--a`                      | Require users to sign in                                     |
| `--atet 15m`, `--rtet 60m` | How long a sign-in lasts before it must be renewed           |
| `--env ./.env`             | Where to read `TOKEN_SECRET`, if it isn't in the environment |
| `--c`                      | The web addresses allowed to call the API                    |

The container starts it with the same settings, after checking its
configuration ([podman runbook](../runbooks/podman.md)).

## Extensions

| Endpoint                    | Purpose                                                                 |
| --------------------------- | ----------------------------------------------------------------------- |
| `GET /`                     | The web app, from `dist/`. Production only                              |
| `GET /runtime-config.json`  | Instance type, label and, on a demo, the demo sign-ins. Production only |
| `GET /api/ip`               | The caller's address, for the audit trail                               |
| `POST /api/login`           | Signing in                                                              |
| `POST /api/insert-password` | Change your own password                                                |
| `POST /api/editpassword`    | Give another user a temporary password                                  |
| `POST /api/update-before`   | Clear the deadline on a temporary password                              |
| `POST /api/set-user-role`   | Change a user's role, and audit it                                      |

There are two folders. `_devExtensions/` has the endpoints; `_extensions/`
adds the web app and the instance settings for production, and loads the rest
from `_devExtensions/`. A client needs both, whatever the name suggests.

## Where the databases are

[`_devExtensions/db-paths.js`][db-paths] decides, for soul and the extensions
alike:

- `RCO_DB_DIR`: a folder holding both databases; or
- `RCO_DB` and `RCO_SECURITY_DB`: each file; or
- neither: `./db/`.

## Changing soul

soul is a separate project that VAL's maintainers contribute to. VAL pins an
exact version, because `src/demo/soulEmulator.ts` copies its behaviour. When
upgrading, run the integration tests and check the emulator against the new
version. [ADR 0002](../adr/0002-node-runtime-upgrade.md) describes how soul and
Node.js versions are tied together.

[db-paths]: https://github.com/DeepBlueCLtd/RCO/blob/main/_devExtensions/db-paths.js
