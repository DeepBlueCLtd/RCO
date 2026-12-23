# Mustering

A muster checks the register against the real world: is every item where VAL
says it is? VAL prints the lists; the check itself is done by people, on paper.

```mermaid
flowchart TD
  start([Muster due]) --> which{Shelf or<br/>person?}
  which -- Shelf --> location["Vault Locations: tick,<br/>Location Muster List"]
  which -- Person --> user["Users: tick,<br/>User Muster List"]
  location --> print[Print the list]
  user --> print
  print --> check[Check every item against it]
  check --> match{All there?}
  match -- Yes --> sign[Two people sign the list]
  match -- No --> investigate[Find out why, starting<br/>from the item's history]
  investigate --> correct[Correct the register]
  correct --> print
```

Musters are spread over the year, so that every location and every holder is
checked at least once in it. VAL doesn't keep the schedule or remind anyone.

**Who:** anyone who can sign in can print the lists. Correcting the register
needs a user or power user.

## The two lists

|              | Location muster list                                     | User muster list                                |
| ------------ | -------------------------------------------------------- | ----------------------------------------------- |
| Answers      | Is everything on this shelf?                             | Does this person still have what they borrowed? |
| Contains     | Items kept there that are not on loan, sent or destroyed | Items on loan to that user                      |
| Printed from | Vault Locations                                          | Users                                           |
| Also shows   | Muster remarks, and a count for each protective marking  | Project and platform, and the date of each loan |

Tick several locations or users to print them together, one after another. Each
list ends with two signature blocks, for "The N items listed above have been
100% mustered by". A list has at most 1,000 items, and says so if there are
more.

Items waiting to be dispatched or destroyed are still on the shelf, so they are
on the location list.

**Muster remarks** on an item are printed on the location list, for anything
the person checking needs to know.

## What VAL doesn't do

VAL does not record that a muster took place, or its result: the signed paper is
the record. Bringing it into VAL is a feature idea ([issue 849][849]).

## For maintainers

| What                 | Where                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------- |
| Location muster list | [`VaultLocationReport.tsx`][location]. Its marking counts cover the first 1,000 items |
| User muster list     | [`UserMusterList.tsx`][user]                                                          |
| Signature blocks     | [`ReportSignature.tsx`][signature]                                                    |
| Header marking       | `headerMarking` in [`configData`](../architecture/database.md#configdata)             |
| Browser tests        | [`mustering.spec.ts`][test]                                                           |

[849]: https://github.com/DeepBlueCLtd/RCO/issues/849
[location]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/components/VaultLocationReport.tsx
[user]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/users/UserMusterList.tsx
[signature]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/components/ReportSignature.tsx
[test]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/mustering.spec.ts
