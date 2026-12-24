# Dispatch and hasteners

A dispatch sends items to somebody outside the vault. A **receipt note** goes
with them, to be signed and sent back. If it doesn't come back, VAL prints a
**hastener**: a reminder.

```mermaid
flowchart TD
  create[Create the dispatch:<br/>recipient and address] --> add
  add[Add items from any item list] --> print[Print the receipt note]
  print --> send["Dispatch, and confirm the count"]
  send --> wait{Signed receipt<br/>note back?}
  wait -- Yes --> received([Receipt Note Received])
  wait -- "No, after 4 weeks" --> hastener[Print a hastener<br/>and send it]
  hastener --> wait
```

**Who:** users and power users.

## Step by step

1. **Create the dispatch.** It needs a recipient's name and an address. VAL
   numbers it, such as `VAULT/3/2026`. Addresses are managed under Reference
   Data.
2. **Add the items.** Tick them in any item list, choose **Dispatch**, then pick
   the dispatch. They now show as `SENT (PENDING)`, and can be taken out again
   with **Remove** on the dispatch's page.
3. **Print the receipt note.** The **Dispatch** button stays disabled until this
   is done, because the note has to travel with the items. If items are added or
   removed afterwards, by anyone, the note must be printed again.
4. **Dispatch.** VAL asks you to confirm the number of items, then marks the
   dispatch and every item in it with the date. The items leave the Live Items
   list.
5. **Record the receipt.** When the signed note comes back, choose **Receipt
   Note Received** on the dispatch, or tick several in the list.

![A dispatch with two items added, before it is sent](../images/dispatch.png)

![The receipt note, listing the items, with a place to sign](../images/receipt-note.png)

## Chasing a receipt

The welcome page lists the dispatches whose receipt is still pending, the
longest wait first. It shows 10, and **Show all** shows the rest. One turns red
when four weeks have passed since it was sent or, if there has been a
hastener, since the last one.

**Print Hastener** prints the receipt note again with a reminder that receipt
must be confirmed within 10 working days. Printing it is what records it as
sent, which starts the four weeks again. There is no limit on how many can be
sent.

## When a dispatched item comes back

Find it in **All Items**, tick it and choose **Return**. It is back in the
vault, at its old location. This also clears its link to the dispatch. So the
page of a dispatch that has been sent takes its list of items from the `SENT`
entries of the [audit trail](audit.md), and an item that came back is still on
it, with the place where it is now ([`SentItems.tsx`][sent]).

The entries can be incomplete, so the page adds the items that still have the
link, and says when the audit trail has no entries, or lacks some:

- **Before version 1.0.2** a dispatch of more than 25 items recorded only 25 of
  them ([issue 1137][1137]).
- **Records from an earlier system** may have no `SENT` entries that name the
  dispatch.

If an item has no entry and has come back, nothing connects it to the dispatch.
It is missing from the list, and if no other item lacks an entry, the page can't
tell. The signed receipt note is the full record. To find such dispatches, look
for items added to a sent dispatch that have no `SENT` entry for it.

The list shows each item as it is now, not as it was when it was sent.

## What is recorded

| Step                  | In the database                                      | In the audit trail                                                     |
| --------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------- |
| Add or remove an item | `item.dispatchJob`                                   | `EDIT`, on the item and the dispatch                                   |
| Print the note        | `dispatch.reportPrintedAt`                           | `EDIT`                                                                 |
| Change items after it | `dispatch.reportPrintedAt` cleared                   | `EDIT`, on the dispatch                                                |
| Dispatch              | `dispatch.dispatchedAt`, `item.dispatchedDate`       | `SENT`, on the dispatch and each item                                  |
| Print a hastener      | `dispatch.lastHastenerSent`                          | `EDIT`, "Hastener sent"                                                |
| Receipt received      | `dispatch.receiptReceived`                           | `RECEIPT_NOTE_RECEIVED` from the list, `EDIT` from the dispatch's page |
| Return an item        | `item.dispatchJob` and `item.dispatchedDate` cleared | `VAUL`, on the item and the dispatch                                   |

## For maintainers

- The steps are in [`dispatch-operations.ts`][operations] and
  [`item-operations.ts`][item-operations], with unit tests beside them. The page
  is [`DispatchShow.tsx`][show].
- [`job-operations.ts`][job] reads the items again when they are sent, and
  refuses an empty dispatch, or one of more than 1,000 items. It also clears
  `reportPrintedAt` when the items change.
- The four-week rule is in [`PendingReceiptNotes.tsx`][pending], and the 10
  working days are in the wording of [`HastenerReport.tsx`][hastener]. They are
  not linked.
- The sender's address and the prefix of the serial number come from
  [`configData`](../architecture/database.md#configdata).
- Browser test: [`dispatch.spec.ts`][test].

[operations]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/dispatch/dispatch-operations.ts
[item-operations]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/items/item-operations.ts
[show]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/dispatch/DispatchShow.tsx
[job]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/items/job-operations.ts
[pending]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/components/PendingReceiptNotes.tsx
[hastener]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/dispatch/HastenerReport.tsx
[test]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/dispatch.spec.ts
[sent]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/dispatch/SentItems.tsx
[1137]: https://github.com/DeepBlueCLtd/RCO/issues/1137
