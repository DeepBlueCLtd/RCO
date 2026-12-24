# The life of an item

Everything in VAL is about knowing where each item is and who is responsible
for it, from the day it arrives until it leaves for good. An item is a single
piece of media: a disk, a tape, a printed document.

```mermaid
stateDiagram-v2
  state "In the vault" as vault
  state "On loan" as loan
  state "Pending dispatch" as pendingDispatch
  state "Dispatched" as dispatched
  state "Pending destruction" as pendingDestruction
  state "Destroyed" as destroyed

  [*] --> vault: Added to a batch
  vault --> loan: Loan
  loan --> vault: Loan return
  vault --> pendingDispatch: Added to a dispatch
  pendingDispatch --> vault: Removed
  pendingDispatch --> dispatched: Dispatch sent
  dispatched --> vault: Return
  vault --> pendingDestruction: Added to a destruction
  pendingDestruction --> vault: Removed
  pendingDestruction --> destroyed: Destroy
  destroyed --> [*]
```

An item can only be loaned, dispatched, destroyed or moved to another location
while it is in the vault. To lend an item to somebody else, or to dispatch one
that is on loan, record its return first.

These pages explain the rules, and where they are in the code. For step-by-step
instructions to give to users, see the [user guide](../user-guide/index.md).

## The processes

| Process                               | What it covers                                         |
| ------------------------------------- | ------------------------------------------------------ |
| [Receiving items](receiving.md)       | Projects, batches, adding items, where they are stored |
| [Loans](loans.md)                     | Lending items to users and taking them back            |
| [Mustering](mustering.md)             | Checking that items are where the register says        |
| [Dispatch and hasteners](dispatch.md) | Sending items elsewhere, and chasing the receipt       |
| [Destruction](destruction.md)         | Destroying items, with a signed certificate            |
| [Users](users.md)                     | Joining, passwords, leaving and coming back            |
| [The audit trail](audit.md)           | What is recorded about all of the above                |

## How the state is stored

There is no status column. An item's state is worked out from six columns of
the `item` table:

| State               | Columns that say so                        | "Location" column in the item lists |
| ------------------- | ------------------------------------------ | ----------------------------------- |
| In the vault        | None of those below is set                 | The vault location                  |
| On loan             | `loanedTo`, `loanedDate`                   | The holder's name                   |
| Pending dispatch    | `dispatchJob` set, `dispatchedDate` empty  | `SENT (PENDING)`                    |
| Dispatched          | `dispatchJob` and `dispatchedDate` set     | `SENT`                              |
| Pending destruction | `destruction` set, `destructionDate` empty | `DEST (PENDING)`                    |
| Destroyed           | `destruction` and `destructionDate` set    | `DESTROYED`                         |

**Live Items** in the menu lists items that are neither dispatched nor
destroyed, so it includes the pending ones. **All Items** lists every item ever
recorded. Nothing is deleted: a destroyed item keeps its record.

![The Live Items list with two items ticked, showing the actions available](../images/item-actions.png)

Ticking items in a list shows the actions. Only those that fit every ticked
item are enabled, and a grey one says why when the mouse is over it;
`whyBlocked` in [`action-blocks.ts`][action-blocks] decides.
In **Live Items** and **All Items** the actions and the column headers stay in
view while the list scrolls.

[action-blocks]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/items/action-blocks.ts
