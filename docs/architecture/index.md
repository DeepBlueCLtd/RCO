# System overview

VAL is a web app with one small server behind it. It is built to be installed
on a client's own network, often with no internet access, and looked after by
people who don't run databases for a living. That explains most of its shape:
one process, one database file, no other services.

```mermaid
flowchart TB
  subgraph browser["Browser"]
    ui["Pages<br/>React, react-admin, MUI"]
    dp["Data provider<br/>numbering, audit, filters"]
    ap["Auth provider<br/>session, permissions"]
    ui --> dp
    ui --> ap
  end
  subgraph server["One Node.js process"]
    soul["soul<br/>REST API, tokens, role checks"]
    ext["VAL extensions<br/>login, passwords, roles, web pages"]
  end
  main[("RCO2.sqlite<br/>items, users, audit")]
  sec[("Security.sqlite<br/>password history")]
  dp -->|"/api/tables/..."| soul
  ap -->|"/api/login and others"| ext
  soul --> main
  ext --> main
  ext --> sec
```

- **The browser** holds most of the logic: forms, numbering, the steps of each
  process, and writing the audit trail.
- **[soul](https://github.com/thevahidal/soul)** is an open source server that
  turns a SQLite file into a REST API, with users, roles and permissions. VAL
  uses it unmodified, at a fixed version. [ADR 0001](../adr/0001-backend-platform.md)
  covers why.
- **VAL's extensions** are Express routes that soul loads. They do what the
  table API can't: password rules, role changes, and serving the web app.

## What happens on a request

Saving an edited item shows most of the parts working together:

```mermaid
sequenceDiagram
  participant Form as Item form
  participant DP as Data provider
  participant Soul as soul
  participant DB as RCO2.sqlite
  Form->>DP: update("item", id, values)
  DP->>DP: Lifecycle callback compares old and new
  DP->>Soul: POST /api/tables/audit/rows
  Soul->>DB: INSERT into audit
  DP->>Soul: PUT /api/tables/item/rows/42
  Soul->>Soul: Check the role may update item
  Soul->>DB: UPDATE item
  Soul-->>Form: Saved
```

## The same app, four ways to run it

| Way                                      | Backend                         | Used for                                |
| ---------------------------------------- | ------------------------------- | --------------------------------------- |
| Production, in a container or from a zip | soul and the client's databases | Clients                                 |
| `yarn serve:dev` with `yarn dev`         | soul and the sample databases   | Development                             |
| `yarn build:demo`                        | sql.js, inside the browser      | The [public demo][demo] and PR previews |
| `yarn dev:mock`                          | IndexedDB, with generated data  | Working on pages with no backend        |

The demo runs the production code against [an imitation of soul](../gh-pages.md#the-in-browser-backend).
Mock mode doesn't: its data provider is a different one, and the code has
`process.env.MOCK` branches for it. If the two disagree, believe the demo.

## Where things are

| Path                   | What is there                                                               |
| ---------------------- | --------------------------------------------------------------------------- |
| `src/`                 | [The web app](frontend.md)                                                  |
| `src/resources/`       | A folder of pages for each kind of record                                   |
| `src/providers/`       | [The data provider](data-provider.md) and the auth provider                 |
| `src/demo/`            | The demo's in-browser backend                                               |
| `_extensions/`         | [Server extensions](server.md) for production                               |
| `_devExtensions/`      | The login, password and role endpoints, used by both                        |
| `db/`                  | Sample databases, migrations and database tools ([schema](database.md))     |
| `e2e/`, `integration/` | [Browser and server tests](../maintaining/testing.md)                       |
| `scripts/container/`   | Building, testing and starting the [container image](../runbooks/podman.md) |
| `docs/`, `pages/`      | This documentation, and the front page of the public site                   |

[demo]: https://deepbluecltd.github.io/RCO/demo/
