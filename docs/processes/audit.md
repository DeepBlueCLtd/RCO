# The audit trail

VAL records who did what, to which record, and when. It is how you find out
where an item has been, or who changed something.

![The audit log, showing two items being added to a dispatch](../images/audit.png)

## Reading it

- **History** on an item, batch, dispatch, destruction or user opens the
  entries for that record. An item's page also shows its moves, loans,
  dispatches and destruction, including when it was added to a dispatch or
  destruction, or removed from one. It leaves out edits to its details.
- **Reference Data > Audit Log** has everything, with filters for the date,
  user, type of record, activity and whether it is security related. Users with
  no role don't see this page.

An entry has a **subject**, the record it is about, and often an **object**, the
other record involved. When two records are involved there are two entries, one
each way round, so that each record's history is complete. Lending an item to
someone writes one entry about the item and one about the person.

## Activity types

| Type                               | Meaning                                                                |
| ---------------------------------- | ---------------------------------------------------------------------- |
| `CREATE`                           | A record was created                                                   |
| `EDIT`                             | A record was changed. The details hold the **previous** values         |
| `MOVED`                            | An item changed vault location                                         |
| `LOAN`                             | An item was loaned                                                     |
| `VAUL`                             | An item came back to the vault, from a loan or a dispatch              |
| `SENT`                             | A dispatch was sent                                                    |
| `RECEIPT_NOTE_RECEIVED`            | A signed receipt note came back (recorded from the list of dispatches) |
| `DEST`                             | Items were destroyed                                                   |
| `LOGIN`, `LOGOUT`                  | A user signed in or out                                                |
| `CHANGE_PASSWORD`, `EDIT_PASSWORD` | A user changed their own password, or staff set somebody else's        |
| `USER_DEPARTED`, `USER_RETURNED`   | A user left or came back                                               |
| `ROLE_CHANGED`                     | A user's role changed                                                  |

`DELETE` and `PASSWORD_RESET` exist in the code but are no longer written.
Nothing writes `DELETE` because records are never deleted.

## For maintainers

Most entries are written by the browser, straight after the change they
describe:

```mermaid
sequenceDiagram
  participant Page
  participant Provider as Data provider
  participant Server
  Page->>Provider: update(item, new values)
  Provider->>Provider: Compare with the previous values
  Provider->>Server: Create an audit row
  Provider->>Server: Update the item
```

- Creating and editing are audited by the data provider's
  [lifecycle callbacks](../architecture/data-provider.md#lifecycle-callbacks),
  so a page doesn't have to do anything.
- Steps in a process, such as a loan or a dispatch, write their own entries with
  the `useAudit` hook. A new process has to do the same.
- A button that does this must ignore a second click while the first is still
  running, with the `useOneAtATime` hook, or the entries are written twice.
- [`item-audit.spec.ts`][test] checks the entries for each action that changes
  an item. Add to it with any new one.
- Role changes are audited by the server, in the same transaction as the change.
  [ADR 0001](../adr/0001-backend-platform.md) proposes the same for the rest
  ([issue 1144][1144]).

The activity types are in [`activity-types.ts`][types], and the function that
writes an entry is in [`audit.ts`][audit].

[1144]: https://github.com/DeepBlueCLtd/RCO/issues/1144
[test]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/item-audit.spec.ts
[types]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/utils/activity-types.ts
[audit]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/utils/audit.ts
