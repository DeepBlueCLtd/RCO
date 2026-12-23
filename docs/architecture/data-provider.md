# The data provider

Pages never call the API themselves. They ask react-admin's **data provider**,
which has methods such as `getList`, `create` and `update`. VAL's, in
[`src/providers/dataProvider/`][provider], does three things: talks to soul,
runs callbacks around each change, and adds a few methods of its own.

```mermaid
flowchart LR
  page["Page or hook"] --> callbacks["Lifecycle callbacks<br/>numbering, audit"]
  callbacks --> rest["REST calls<br/>filters, booleans, errors"]
  rest --> soul["soul"]
  page --> custom["loanItems, returnItems,<br/>configData"]
  custom --> callbacks
```

## Talking to soul

Everything goes to `/api/tables/<table>/rows`.

| react-admin asks for     | soul receives                 |
| ------------------------ | ----------------------------- |
| Page 2, 25 rows          | `_page=2&_limit=25`           |
| Newest first             | `_ordering=-createdAt`        |
| `{ batch: 7 }`           | `_filters=batch:7`            |
| `{ createdAt_gte: ... }` | `_filters=createdAt__gte:...` |
| `{ loanedTo: null }`     | `_filters=loanedTo__null:`    |
| The search box, `q`      | `_search=...`                 |

`toSoulFilters` in `soul-filters.ts` quotes values that contain soul's own
punctuation. `true` and `false` become 1 and 0, because SQLite has no boolean.

**Deleting is refused**, except from the three tables that link items to codes,
caves and handles. A record that is no longer wanted is made inactive instead.

## Lifecycle callbacks

react-admin can run a function before or after a change to a given table. VAL
has one set for each kind of record, in `resource-callbacks/`:

| Record                   | On creation                                               | On update                                   |
| ------------------------ | --------------------------------------------------------- | ------------------------------------------- |
| Batch                    | Next number for the year, `35/2026`                       | Audit the previous values                   |
| Item                     | Dates to ISO format; number within the batch, `35/2026/1` | Audit; marking changes are security related |
| Dispatch                 | Next number for the year, `VAULT/3/2026`                  | Audit the previous values                   |
| Destruction              | The same, numbered on its own                             | Nothing: the page writes its own            |
| User                     | Departure date ten years ahead                            | Audit, always security related              |
| Project                  | Nothing extra                                             | Audit the previous values                   |
| Platform, reference data | Nothing extra                                             | Audit the previous values                   |

Creation is audited for all of them, and most also record who created the
record and when (`withCreatedByAt`).

A record is numbered just after it is saved. When two people create one at the
same moment, neither may have a number yet, so `nextNumber` in
`dataprovider-utils.ts` leaves one for each record saved before this one.

Two things to know when changing this code:

- **Numbers are given out after the row is saved**, in a second request, by
  looking at the numbers already used. Two people creating a batch at the same
  moment could get the same one.
- **`updateMany` doesn't run the update callbacks.** Actions on several items at
  once, such as loans, write their own audit entries.

A new kind of record needs an entry in `lifecycleCallbacks` in `index.ts`, or
its changes won't be audited. For plain reference data that is one line, using
`ReferenceItemLifeCycle`.

## The auth provider

[`src/providers/authProvider/`][auth] signs users in and out, remembers who they
are, and loads their role's permissions from the database. It decides which
menus and buttons to show. What a user is really allowed to do is up to the
[server](roles.md).

[provider]: https://github.com/DeepBlueCLtd/RCO/tree/main/src/providers/dataProvider
[auth]: https://github.com/DeepBlueCLtd/RCO/tree/main/src/providers/authProvider
