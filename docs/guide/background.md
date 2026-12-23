# Background and history

Why VAL exists, where its design came from, and how it reached its present
form. You don't need any of this to use VAL, but it explains choices that
otherwise look odd.

## Why VAL exists

Some organisations hold printed documents, disks and tapes that need special
security handling. Somebody has to know where each one is, who has it on loan,
and what became of it.

VAL replaced an older web app that did this job, called RCO (Records Control
Office). RCO was built on technology that could no longer be maintained.
Library and asset management software was the obvious alternative, and much of
the work is the same, but it didn't support the special handling procedures.
So a new app was written, as open source.

It was renamed VAL (Vault Asset Log) during development. By then the
repository was called RCO, and it still is.

## What the old system did

In December 2022 a workshop with the old system's users mapped what they did
with it. That map set the scope of VAL:

```mermaid
flowchart TB
  subgraph receipt["1. Receipt"]
    direction LR
    a1([Create a project]) --> a2[Generate its number]
    a2 --> a3[Add its details]
    a3 --> a4[(Project added)]
    b1([Register items]) --> b2[Add each record] --> b3[(Item added)]
    c1([Store in the vault]) --> c2[Give the item a place]
    c2 --> c3[(Location updated)]
  end
  subgraph loans["2. Loans"]
    direction LR
    d1([Lend an item]) --> d2[Choose the person]
    d2 --> d3[Record their receipt]
    d3 --> d4[(Location updated,<br/>loan added)]
    d4 --> d5[/Loan record card/]
    e1([Return a loan]) --> e2[Find the person]
    e2 --> e3[Tick off the items]
    e3 --> e4[(Loan cleared)]
  end
  subgraph transfer["3. External transfer"]
    direction LR
    f1([Send items out]) --> f2[Name the recipient]
    f2 --> f3[Add the items]
    f3 --> f4[/Receipt note/]
    f4 --> f5[(Location updated)]
    g1([Send a hastener]) --> g2[See what is pending] --> g3[/Hastener letter/]
    h1([Receipt note returned]) --> h2[See what is pending]
    h2 --> h3[Tick it off]
    h3 --> h4[(Marked as received)]
  end
  subgraph destroy["4. Destruction"]
    direction LR
    i1([Destroy items]) --> i2[Start a destruction]
    i2 --> i3[Assign the items]
    i3 --> i4[/Destruction certificate/]
    i4 --> i5[(Marked as destroyed)]
  end
  subgraph admin["5. Administration"]
    direction LR
    j1([Annual muster]) --> j2[Choose a location<br/>or a person]
    j2 --> j3[/Muster list/]
    k1([Look after the lists]) --> k2[Edit the drop-down lists]
  end
  receipt ~~~ loans ~~~ transfer ~~~ destroy ~~~ admin
```

Rounded boxes are the tasks, square ones the steps, cylinders the changes to
the register, and slanted ones the paperwork.

VAL does all of these tasks, though not every step: it prints no loan record
card, for example. The [business processes](../processes/index.md) describe how
each works now.

The users also said what they wanted to be better:

| They asked for                         | In VAL now                                                                                               |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Less effort to add items               | **Save / Clone** starts the next item [as a copy](../processes/receiving.md#items)                       |
| A way to retire old list entries       | Entries are made inactive: old records keep them, new ones can't use them                                |
| The same rights for all administrators | Rights come from a user's [role](../architecture/roles.md), so they are the same for everyone who has it |
| Approval of edits                      | Not built. Editing an item asks for remarks, and is [audited](../processes/audit.md) instead             |
| Electronic receipts for loans          | Not built: see [ideas](#ideas-for-the-future)                                                            |
| Barcodes on items                      | Not built: see [ideas](#ideas-for-the-future)                                                            |

## How it was built

| When          | What happened                                                                      |
| ------------- | ---------------------------------------------------------------------------------- |
| December 2022 | Requirements workshop, and a first plan                                            |
| April 2023    | Development starts                                                                 |
| June 2023     | First version online for users to try, with made-up data                           |
| Summer 2023   | Work starts on mapping the old system's data to VAL's tables, and moving it across |
| October 2023  | Users test VAL with a realistic copy of their data                                 |
| December 2023 | Formal system testing                                                              |
| January 2024  | Work starts on the faults it found. Some are put off until after version 1         |
| May 2024      | Version 1                                                                          |
| October 2025  | v1.0.2, the first release published on GitHub                                      |
| December 2026 | v1.1.0 moves to Node.js 24, and v1.2.0 adds the [container](../runbooks/podman.md) |

The features were planned in this order, so that each stage could be tried
before the next was built:

1. Access control, the audit trail, users and the drop-down lists.
2. Platforms, projects, batches and items, and location muster lists.
3. Loans, and muster lists for a person.
4. Destruction, and a trial move of the old data.
5. Dispatches, hasteners and receipt notes, then the final move of the data and
   going live.

For later changes, see the [releases][releases].

## Why it is like this

### Generic names

"Project", "code", "cave" and "handle" are deliberately generic. Each client
sets its own wording in the
[configuration table](../architecture/database.md#configdata), and its own
values in the lists. Keep it that way: a client's own terms don't belong in the
code, the sample data, an issue or this site.

### Power users

In the old system, anybody could add to the drop-down lists, and some filled up
with duplicates. VAL has a separate [role](../architecture/roles.md), the power
user, so that only people who know the lists well can change them.

### A matching test server

VAL was designed to be run as a pair: the real server and an identical one for
testing and training, in different colours so that nobody confuses them. The
test server can stay switched off until it is needed. Set `RCO_INSTANCE=test`
in the [container's settings](../runbooks/podman.md#settings), or use
`yarn build:test` for a [zip install](../runbooks/zip-install.md).

## Ideas for the future

Wanted at some point, but not promised:

- **Barcodes** on items.
- **Signing for loans electronically**, in place of paper ([issue 539][539]).
- **Requests from borrowers**, such as asking for a loan ([issue 172][172]),
  and letting them search the register and see new items as they are logged.
- **Signing in with an existing network account** ([issue 1210][1210]).
- **Shelf loading**: showing how full each shelf is ([issue 175][175]).
- **Several people adding to one batch** at the same time.
- **Less typing** when adding items.

The [open issues][issues] have the current list.

[releases]: https://github.com/DeepBlueCLtd/RCO/releases
[issues]: https://github.com/DeepBlueCLtd/RCO/issues
[539]: https://github.com/DeepBlueCLtd/RCO/issues/539
[172]: https://github.com/DeepBlueCLtd/RCO/issues/172
[1210]: https://github.com/DeepBlueCLtd/RCO/issues/1210
[175]: https://github.com/DeepBlueCLtd/RCO/issues/175
