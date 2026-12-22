# VAL documentation

VAL (Vault Asset Log) is a secure asset register. It records media items from
receipt to dispatch or destruction: which batch and project they belong to,
where they are stored, who has them on loan, and who did what.

These pages are for the people who maintain, install and support it. The
source is the `docs/` folder of the
[RCO repository](https://github.com/DeepBlueCLtd/RCO). RCO and VAL are the same
system: the repository and its files use RCO, the app calls itself VAL.

## See it running

The [demo](https://deepbluecltd.github.io/RCO/demo/) runs entirely in your
browser on sample data. Sign in as `demo` with password `demo`; your changes
are lost when you reload the page.

## The system at a glance

```mermaid
flowchart LR
  browser["Browser<br/>React and react-admin"]
  subgraph server["One server on the client's network"]
    soul["soul<br/>REST API over SQLite"]
    ext["VAL extensions<br/>login, passwords, web pages"]
    db[("RCO2.sqlite<br/>items, users, audit")]
  end
  browser -->|HTTP| soul
  soul --- ext
  soul --> db
  ext --> db
```

One Node process, [soul](https://github.com/thevahidal/soul), serves both the
built web app and a REST API over a SQLite database. VAL adds its own
extensions to soul for logging in, password rules and roles.

## Where to look

| To                                      | Read                                         |
| --------------------------------------- | -------------------------------------------- |
| Install or upgrade VAL in a container   | [Running with podman](runbooks/podman.md)    |
| Understand why it is built on soul      | [ADR 0001](adr/0001-backend-platform.md)     |
| Understand the Node.js version it needs | [ADR 0002](adr/0002-node-runtime-upgrade.md) |
| Change this site or the demo            | [This site and the demo](gh-pages.md)        |
| Set up a development machine            | [README][readme] and [CLAUDE.md][claude]     |
| Look up a database table                | [Database schema][schema]                    |
| Migrate a client's database             | [Migrations][migrations]                     |

[readme]: https://github.com/DeepBlueCLtd/RCO/blob/main/README.md
[claude]: https://github.com/DeepBlueCLtd/RCO/blob/main/CLAUDE.md
[schema]: https://github.com/DeepBlueCLtd/RCO/blob/main/db/README.md
[migrations]: https://github.com/DeepBlueCLtd/RCO/blob/main/db/Scripts/migrations/README.md
