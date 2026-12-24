# Receiving items

Items arrive in groups. VAL records each group as a **batch**, then each piece
of media in it as an **item**. A batch says what the items have in common:
which platform and project they came from, which organisation sent them, and the
year they were received.

```mermaid
flowchart TD
  arrive([Media arrives]) --> project{Project<br/>in VAL?}
  project -- No --> newProject[Create the project]
  project -- Yes --> batch[Create the batch]
  newProject --> batch
  batch --> item[Add an item]
  item --> more{More<br/>items?}
  more -- "Similar: Save / Clone" --> item
  more -- "Different: Save / New" --> item
  more -- No --> shelf([Shelve the items])
```

**Who:** users and power users.

## Projects

A project is the piece of work the media belongs to. Each has a name and start
and end dates. Clients can call it something else: the sample data calls it a
"Projekt" (see [configuration](../architecture/database.md#configdata)).

Some work never ends, such as recycling media. Tick **Enduring** for these and
give them a long date range, so that one project serves for years instead of
being created again each time. Only projects marked **Active** are offered when
adding a batch, with the enduring ones in a group of their own.

## Batches

A batch needs a year of receipt and a vault. When it is saved, VAL gives it the
next number for that year, such as `35/2026`. Users see it with the first
letter of the vault in front, on every page and document: `V35/2026`. Only the
number is stored; `src/utils/reference.ts` adds the letter.

A batch keeps its number if its year is corrected later, because its items and
their labels carry it. That number is not given to another batch.

**Receipt notes** on a batch is free text about how it arrived. It has nothing
to do with the receipt note printed for a [dispatch](dispatch.md).

## Items

Items are added from their batch. Each needs a media type, a protective marking
and a vault location. VAL numbers them within the batch, so the first item of
batch `35/2026` is `35/2026/1`.

- **Save / Clone** saves the item and starts the next one as a copy. It moves
  the dates on, and adds one to the serial or sheet number: made for a run of
  similar media.
- **Save / New** saves the item and starts a blank one.
- **Consec/Sheets** holds one of: the originator's serial for magnetic media,
  `LEP` if the document has a list of effective pages, or the number of sheets.
  Otherwise it is left blank.
- **Protection** is the protective marking plus any number of codes, handles
  and caves. These names are the client's to set, and the sample values are
  made up.

## Changing an item later

- **Editing** an item asks for remarks. The old values and the remarks go in
  the [audit trail](audit.md), and a change of protection is marked as security
  related. A new vault location is recorded as a move as well.
- **Change Location**, on ticked items in a list, moves several at once. The
  audit trail records the move against the item, the old location and the new
  one.

## For maintainers

| What                        | Where                                                                                                                                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Batch numbering             | `generateBatchId` in [`BatchLifeCycle.ts`][batch-lifecycle], run after the batch is created                                                                                                 |
| Item numbering              | [`ItemLifeCycle.ts`][item-lifecycle]: the batch's number, then the count of items in it                                                                                                     |
| Forms                       | [`BatchForm.tsx`][batch-form], [`ItemForm/`][item-form], [`ProjectForm.tsx`][project-form]                                                                                                  |
| Codes, handles and caves    | Rows in `itemCode`, `itemHandle` and `itemCave`; a text copy in `item.protectionString` saves lists a join                                                                                  |
| Location moves in the audit | [`location-audit.ts`][location-audit], from the item form through `ItemLifeCycle.ts` and from lists through `useVaultLocationAudit`                                                         |
| Browser tests               | [`batches-items.spec.ts`][t-batches], [`item-codes.spec.ts`][t-codes], [`projects-addresses.spec.ts`][t-projects], [`change-location.spec.ts`][t-location], [`item-audit.spec.ts`][t-audit] |

[batch-lifecycle]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/providers/dataProvider/resource-callbacks/BatchLifeCycle.ts
[item-lifecycle]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/providers/dataProvider/resource-callbacks/ItemLifeCycle.ts
[batch-form]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/batches/BatchForm.tsx
[item-form]: https://github.com/DeepBlueCLtd/RCO/tree/main/src/resources/items/ItemForm
[project-form]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/projects/ProjectForm.tsx
[location-audit]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/utils/location-audit.ts
[t-batches]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/batches-items.spec.ts
[t-codes]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/item-codes.spec.ts
[t-projects]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/projects-addresses.spec.ts
[t-location]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/change-location.spec.ts
[t-audit]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/item-audit.spec.ts
