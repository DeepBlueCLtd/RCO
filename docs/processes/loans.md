# Loans

A loan records that a named user is holding an item. Until it is returned, the
register shows that person instead of a shelf.

```mermaid
sequenceDiagram
  actor Holder
  actor Staff as Vault staff
  participant VAL
  Holder->>Staff: Asks for some items
  Staff->>VAL: Tick the items, Loan, choose the holder
  VAL->>VAL: Set loanedTo and loanedDate
  VAL->>VAL: Audit the item and the holder (LOAN)
  Staff->>Holder: Hands over the items
  Note over Holder,VAL: Later
  Holder->>Staff: Brings the items back
  Staff->>VAL: Tick the items, Loan return
  VAL->>VAL: Audit the item and the holder (VAUL)
  VAL->>VAL: Clear loanedTo and loanedDate
```

**Who:** users and power users record loans. The holder needs an account in
VAL, but not a role that can change anything.

## Rules

- Loan and Loan return work on several items at once, from any item list.
- An item that is on loan, or in a dispatch or destruction, can't be loaned.
- Only users who have not [left](users.md) can be chosen as the holder.
- A user can't be marked as departed while they still hold items.
- If a colleague loans, dispatches or destroys one of the items while you are
  choosing, VAL says which, and changes nothing.
- A loaned item keeps its vault location, so it goes back to the same shelf.

## Seeing what is on loan

The welcome page lists each holder and how many items they have; clicking one
opens the list. It shows 10 holders, and **Show all** shows the rest. A user's
own page shows the same items. For a signed check of what somebody holds, print
a [user muster list](mustering.md).

## For maintainers

| What                                   | Where                                                                  |
| -------------------------------------- | ---------------------------------------------------------------------- |
| The buttons and dialogs                | [`LoanItemsListBulkActionButtons.tsx`][buttons]                        |
| `loanItems` and `returnItems`          | [`LoanCustomMethods.ts`][methods], custom methods of the data provider |
| Holders and counts on the welcome page | The `loanUsers` [view](../architecture/database.md#loanusers)          |
| Browser test                           | [`loan.spec.ts`][test]                                                 |

[buttons]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/items/LoanItemsListBulkActionButtons.tsx
[methods]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/providers/dataProvider/resource-callbacks/LoanCustomMethods.ts
[test]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/loan.spec.ts
