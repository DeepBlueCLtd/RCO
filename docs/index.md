# VAL documentation

VAL (Vault Asset Log) is a secure asset register. It records media items from
receipt to dispatch or destruction: which batch and project they belong to,
where they are stored, who has them on loan, and who did what.

Most of these pages are for the people who maintain, install and support it. The
[user guide](user-guide/index.md) is for those who use it from day to day. The
source is the `docs/` folder of the
[RCO repository](https://github.com/DeepBlueCLtd/RCO). RCO and VAL are the same
system: the repository and its files use RCO, the app calls itself VAL.

## Start here

- **New to VAL?** See [what it does](guide/features.md), and take the
  [ten minute tour](guide/tour.md).
- **Taking over its maintenance?** Follow [Your first day](guide/first-day.md).
- **Installing or upgrading it?** Go to [Running with podman](runbooks/podman.md).

## See it running

The [demo](https://deepbluecltd.github.io/RCO/demo/) runs entirely in your
browser on sample data. Sign in as `demo` with password `demo`; your changes
are lost when you reload the page.

There is also a [copy on a real server](https://main-rco.herokuapp.com/), hosted
on Heroku, which others may be using at the same time.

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

| To                                   | Read                                                                 |
| ------------------------------------ | -------------------------------------------------------------------- |
| Use VAL day to day                   | [User guide](user-guide/index.md)                                    |
| Understand what the vault's staff do | [Business processes](processes/index.md)                             |
| Look up a word                       | [Glossary](guide/glossary.md)                                        |
| Understand how it is put together    | [System overview](architecture/index.md)                             |
| Look up a table, or a permission     | [Database](architecture/database.md), [roles](architecture/roles.md) |
| Set up a development machine         | [Development](maintaining/development.md)                            |
| Change the database                  | [Database changes](maintaining/database-changes.md)                  |
| Make a release                       | [Releases](maintaining/releases.md)                                  |
| Learn why VAL exists                 | [Background and history](guide/background.md)                        |
| Understand why it is built on soul   | [ADR 0001](adr/0001-backend-platform.md)                             |
| Change this site or the demo         | [This site and the demo](gh-pages.md)                                |
