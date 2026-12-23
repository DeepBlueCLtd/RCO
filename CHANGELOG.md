# What's new in VAL

The highlights of each version, newest first. Small fixes and work behind the
scenes are left out.

## Next release

### New

- Lists sort linked columns, such as Platform, Project and Batch, by the name
  you see.
- The search box on the item lists also finds items by those names.
- The Remarks and Reference filters on the item lists match part of the text,
  and filters accept commas.
- The audit log can be filtered to changes to addresses.
- This page, in the user menu.
- Pending Receipt Notes and Items on Loan, on the welcome page, say when there
  are more than the 10 shown, with a button to show them all.

### Changed

- If items are added to or removed from a dispatch or destruction after its
  document is printed, the document must be printed again.
- A dispatch or destruction with no items can't be completed.
- A destroyed item, or a finalised destruction, can't be edited.
- A new password can't be the same as the one in use.

### Fixed

- Overdue receipt notes no longer drop off the welcome page when there are many
  newer dispatches.
- Items that a colleague has just loaned, dispatched or destroyed can't be
  taken by a dialog you already had open. VAL names them and changes nothing.
- Items that a colleague adds to a dispatch or destruction while you have it
  open are no longer left behind when you complete it.
- Two people creating a dispatch, destruction, batch or item at the same moment
  each get their own number.
- Changing a batch's year no longer lets the next batch reuse its number.
- A user's name and departure date can be edited again.
- A username that is already taken is refused, with a message.
- People whose username contains punctuation can sign in.
- The "On loan" filter shows every loaned item, not only the first 25.
- The media type and code lists offer every entry, not only the first 25.
- A dispatch without remarks can be edited.
- A muster list, or other printed report, of more than 1,000 items says that it
  is not complete.
- The Created At filter shows when it is in force, and "Today" moves on to the
  current day.
- Save / Clone adds one to serial numbers of four or more digits.
- Audit trail: several entries for moving, editing, removing and destroying
  items, and for changing passwords, were missing or wrong. New entries are
  right. Older ones have not been changed.

## 1.2.0 (December 2026)

### New

- VAL can be installed as a single container file, with nothing to build.
- A demonstration mode, with sample data and a banner so that nobody mistakes
  it for the real register.

## 1.1.0 (December 2026)

### New

- You can give a user a role only up to your own level. Every change of role is
  in the audit trail.

### Changed

- VAL runs on newer versions of the software underneath it, which are still
  supported by their makers.

### Fixed

- An item's codes, caves and handles are saved for every user who can edit
  items. Before, some users' choices were lost without a message.
- A new destruction shows "Pending", not "Finalised".
- List filters work with text that contains spaces.

## 1.0.3 (October 2025)

- Receipt notes and hasteners show today's date.
- Printing a hastener records the date it was sent, so you no longer record it
  yourself.
- Receipt notes print in one size of text.

## 1.0.2 (October 2025)

- Completing a dispatch or destruction of more than 25 items marks all of them
  as sent or destroyed. Before, only the last 25 were marked.

## August 2024

- Items open in a new tab, so you keep your place in the list.
- Ticked items are cleared when you leave the item list.
- Clearer messages about what a password must contain.

## Version 1 (May 2024)

The first full version, after formal testing.

- Staff can give somebody a temporary password, to be changed within an hour.
- People without a staff role can look, but not change anything.
- Removing an item from a destruction is in the audit trail.

## January to April 2024: fixes from formal testing

- "Restore default columns" and "Reset all filters" in the user menu.
- The test server looks different from the real one.
- Clearer titles on lists and forms.
- Many fixes to editing, filters, muster lists and the audit trail.

## October to December 2023: testing with realistic data

- A search box on more of the lists.
- Password rules, a limit on failed sign-ins, and a way to change your own
  password.
- Staff can mark a user as departed, once their loans are returned.
- Items can be removed from a dispatch or destruction.
- Printed reports carry a header and footer.

## July to September 2023: a real database

- The register moved from the browser to a database on the server, shared by
  everyone.
- The app was renamed VAL, for Vault Asset Log.
- Choose which columns to show in each list.
- Keyboard shortcuts for saving and cloning items.
- Muster lists laid out for printing.
- Only people who have signed in can see the register.

## March to June 2023: the first versions

- Projects, platforms, batches and items, with numbers made for you.
- Vault locations, and moving many items at once.
- Loans, and muster lists for a location or a person.
- Destructions with a certificate, and dispatches with a receipt note and
  hastener.
- An audit trail, with a history for each item.
- Roles that decide who can change what.
