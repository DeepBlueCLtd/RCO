# What VAL does

VAL is the register of a vault that holds media: disks, tapes, documents. It
answers three questions at any moment. What do we have? Where is it, or who has
it? And how did it get there?

![The welcome page: recent batches, items on loan and shortcuts](../images/welcome.png)

## Keep a register

- Record items as they arrive, in numbered **batches** linked to a project and
  a platform. Runs of similar items are quick: save one and start the next as a
  copy.
- Give each item its protective marking, and its codes, handles and caves.
- Know the shelf each item belongs on, and move many at once.

[Receiving items](../processes/receiving.md)

## Find things

- Search and filter every list, by project, date, marking, location, holder and
  more. Choose which columns to see.
- Open any item to see where it is now and everywhere it has been.
- Print an asset report of what a list shows.

![An item's page, with its history](../images/item.png)

## Lend and check

- **Loans** record who has each item, and when they took it.
- **Muster lists**, for a shelf or a person, are printed to check the register
  against reality, and signed.

[Loans](../processes/loans.md) · [Mustering](../processes/mustering.md)

## Send and destroy

- **Dispatches** come with a receipt note to sign and return. The welcome page
  shows which are overdue, and VAL prints the reminder.
- **Destructions** come with a certificate for the witnesses to sign.

Neither can be completed until its paperwork is printed.

[Dispatch](../processes/dispatch.md) · [Destruction](../processes/destruction.md)

## Stay accountable

- Every change is in the **audit trail**: who, what, when, and the previous
  values.
- Nothing is ever deleted.
- Three **roles**: look only, run the vault, and also manage the drop-down
  lists.

[The audit trail](../processes/audit.md) · [Users](../processes/users.md)

## Help its users

- The [user guide](../user-guide/index.md) is in the menu, with its own search.
  It needs no internet access.

## Fit the client

- It runs on one machine with no internet access, from a
  [container](../runbooks/podman.md) or a [zip](../runbooks/zip-install.md).
- Its data is a single SQLite file, easy to back up.
- Clients choose their own words for projects and protection, and the address
  and marking on printed reports, in the
  [configuration table](../architecture/database.md#configdata).
- Test and demo copies are a different colour from the real one.

## Try it

Take the [ten minute tour](tour.md) in the demo.
