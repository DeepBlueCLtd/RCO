# Destruction

When items are no longer needed they are destroyed, and a signed certificate is
kept as proof. This is the one step in an item's life that can't be undone.

```mermaid
flowchart TD
  create[Create the destruction] --> add[Add items from any item list]
  add --> print[Print the destruction certificate]
  print --> confirm["Destroy, and confirm the count"]
  confirm --> physical[Destroy the items,<br/>witnessed by two people]
  physical --> done([Sign and keep the certificate])
  add -. Changed your mind .-> remove[Remove the item]
  remove -.-> add
```

**Who:** users and power users.

## Step by step

1. **Create the destruction.** Remarks help to tell it apart when adding items.
   VAL numbers it, such as `VAULT/2/2026`.
2. **Add the items.** Tick them in any item list, choose **Destroy**, then pick
   the destruction. Nothing is destroyed yet: they show as `DEST (PENDING)`.
3. **Check the list.** **Remove** on the destruction's page takes items out.
4. **Print the certificate.** The **Destroy** button on the page stays disabled
   until this is done. If items are added or removed afterwards, by anyone, the
   certificate must be printed again.
5. **Choose Destroy as the items leave the vault.** VAL asks you to confirm the
   number of items. The destruction becomes Finalised, and its items leave the
   Live Items list.
6. **Destroy the items, and sign.** Two people watch, sign the certificate, and
   it is kept.

So `DESTROYED` in VAL, and its date, mean that an item left the vault for
destruction. The signed certificate is the proof that it was destroyed. VAL
can't undo step 5, so check the count before the items go. After it, neither the
destruction nor its items can be edited.

![The destruction certificate, listing three items](../images/destruction-certificate.png)

## The certificate

It lists every item with its media type, serial or pages, protective marking
and platform. Two people sign to certify that the items were destroyed in their
presence. If neither has the authority to order the destruction, whoever does
signs at the foot, or the document that authorises it is named there.

The signatures are on paper only. VAL records who chose **Destroy** and when,
not who signed.

## What is recorded

| Step                  | In the database                                                     | In the audit trail                       |
| --------------------- | ------------------------------------------------------------------- | ---------------------------------------- |
| Add or remove an item | `item.destruction`                                                  | `EDIT`, on the item and the destruction  |
| Print the certificate | `destruction.reportPrintedAt`                                       | Nothing                                  |
| Change items after it | `destruction.reportPrintedAt` cleared                               | `EDIT`, on the destruction               |
| Destroy               | `destruction.finalisedAt` and `finalisedBy`, `item.destructionDate` | `DEST`, on the destruction and each item |

## For maintainers

- The steps are in [`destruction-operations.ts`][operations] and
  [`item-operations.ts`][item-operations], with unit tests beside them. The page
  is [`DestructionShow.tsx`][show].
- [`job-operations.ts`][job] reads the items again when they are destroyed, and
  refuses an empty destruction, or one of more than 1,000 items. It also clears
  `reportPrintedAt` when the items change.
- Browser test: [`destruction.spec.ts`][test].

[operations]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/destruction/destruction-operations.ts
[item-operations]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/items/item-operations.ts
[job]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/items/job-operations.ts
[show]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/destruction/DestructionShow.tsx
[test]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/destruction.spec.ts
