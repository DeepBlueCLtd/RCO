# What's new in VAL

The highlights of each version, newest first. Small fixes and work behind the
scenes are left out.

The numbers, such as (#1137), are for looking up more detail in the RCO project
of DeepBlueCLtd on GitHub. You need a computer with internet access for that.

## Next release

### New

- A dispatch that has been sent lists its items, including any that have come
  back since. For an old dispatch, the page says if the list may be incomplete
  (#844).
- A user guide, in the menu, with a search. It covers each job from receiving
  items to destroying them, and how to put mistakes right (#1242).
- Lists sort linked columns, such as Platform, Project and Batch, by the name
  you see (#994, #1213).
- The search box on the item lists also finds items by those names (#1213).
- The Remarks and Reference filters on the item lists match part of the text,
  and filters accept commas (#1214, #1215).
- The audit log can be filtered to changes to addresses (#1241).
- This page, in the user menu (#1243).
- The page of a vault location or platform lists its live items, and the page of
  a project lists its batches (#1253).
- An item's page links to its batch, project, platform and vault location
  (#1253).
- A grey button for ticked items says why it can't be used, when you hold the
  mouse over it (#1253).
- Pending Receipt Notes and Items on Loan, on the welcome page, say when there
  are more than the 10 shown, with a button to show them all (#1232).

### Changed

- The welcome page has three columns, so Pending Receipt Notes shows without
  scrolling (#1249).
- If items are added to or removed from a dispatch or destruction after its
  document is printed, the document must be printed again (#1233).
- A dispatch or destruction with no items can't be completed (#1233).
- A destroyed item, or a finalised destruction, can't be edited (#1234).
- A new password can't be the same as the one in use (#1240).
- In Live Items and All Items, the actions and the column headers stay in view
  as you scroll, so you can act on items ticked lower down (#1248).
- On the user page, the details panel is narrower, which gives the Loaned
  Items table more room (#1247).
- The form for adding or editing an item is more compact, and its save buttons
  stay in view. The Consec/Sheets notes are now on the right (#1250).
- The dispatch and destruction pages fit the window. Their details are in a
  narrow panel at the top, with the buttons that finish the job (#1251).
- The column headers and actions also stay in view on the dispatch, destruction,
  user and batch pages, and in the lists of users and vault locations (#1251).
- In Live Items and All Items, the search and filters also stay in view, so you
  can search again without scrolling up. If the filters need more than one line,
  the first line stays. Changing a filter takes you back to the top (#1257).
- Batch and item references have the letter of the vault in front everywhere,
  including on printed documents, such as V35/2026/1 (#1251).
- When you add items to a dispatch or destruction, you choose which one, unless
  only one is open. The button is now called Add (#1251).
- Pages no longer show columns that are always empty or the same on every row,
  or buttons that can't be used there. Columns brings a column back (#1251).
- The pages for an item, batch, user, project and vault location show their
  details as compact text, so they fit the window (#1253).
- Batches, projects, dispatches and destructions are listed newest first
  (#1253).
- Lists have headings, browser tabs are named after the page or record they
  show, and a History page says whose history it is (#1253).
- A user's page shows Depart Organisation or Return to Organisation,
  whichever applies, and not both (#PRNUM).

### Fixed

- The history on an item's page shows when it was added to a dispatch or
  destruction, or removed from one (#PRNUM).
- When you mark a user as departed, their page shows the new date at once
  (#PRNUM).
- The Location of an item is no longer sometimes blank in a list (#1253).
- The Asset Report on Live Items leaves out items that have been destroyed or
  dispatched, as the list does (#1251).
- Overdue receipt notes no longer drop off the welcome page when there are many
  newer dispatches (#1232).
- Items that a colleague has just loaned, dispatched or destroyed can't be taken
  by a dialog you already had open. VAL names them and changes nothing (#1236).
- Items that a colleague adds to a dispatch or destruction while you have it
  open are no longer left behind when you complete it (#1233).
- Two people creating a dispatch, destruction, batch or item at the same moment
  each get their own number (#1239).
- Changing a batch's year no longer lets the next batch reuse its number
  (#1231).
- A user's name and departure date can be edited again (#1235).
- A username that is already taken is refused, with a message (#1230).
- People whose username contains punctuation can sign in (#1240).
- The "On loan" filter shows every loaned item, not only the first 25 (#1219).
- The media type and code lists offer every entry, not only the first 25
  (#1238).
- A dispatch without remarks can be edited (#1234).
- A muster list, or other printed report, of more than 1,000 items says that it
  is not complete (#1241).
- The Created At filter shows when it is in force, and "Today" moves on to the
  current day (#1241).
- Save / Clone adds one to serial numbers of four or more digits (#1238).
- Audit trail: several entries for moving, editing, removing and destroying
  items, and for changing passwords, were missing or wrong. New entries are
  right. Older ones have not been changed (#1224, #1227, #1229, #1238, #1240).

## 1.2.0 (December 2026)

### New

- VAL can be installed as a single container file, with nothing to build
  (#1195).
- A demonstration mode, with sample data and a banner so that nobody mistakes it
  for the real register (#1195).

## 1.1.0 (December 2026)

### New

- You can give a user a role only up to your own level. Every change of role is
  in the audit trail (#1190).

### Changed

- VAL runs on newer versions of the software underneath it, which are still
  supported by their makers (#1191).

### Fixed

- An item's codes, caves and handles are saved for every user who can edit
  items. Before, some users' choices were lost without a message (#1187).
- A new destruction shows "Pending", not "Finalised" (#1179).
- List filters work with text that contains spaces (#1186).

## 1.0.3 (October 2025)

- Receipt notes and hasteners show today's date (#1153).
- Printing a hastener records the date it was sent, so you no longer record it
  yourself (#1153).
- Receipt notes print in one size of text (#1155).

## 1.0.2 (October 2025)

- Completing a dispatch or destruction of more than 25 items marks all of them
  as sent or destroyed. Before, only the last 25 were marked (#1137).

## August 2024

- Items open in a new tab, so you keep your place in the list (#1124).
- Ticked items are cleared when you leave the item list (#1125).
- Clearer messages about what a password must contain (#1122).

## Version 1 (May 2024)

The first full version, after formal testing.

- Staff can give somebody a temporary password, to be changed within an hour
  (#1056).
- People without a staff role can look, but not change anything (#1113, #1114).
- Removing an item from a destruction is in the audit trail (#1119).

## January to April 2024: fixes from formal testing

- "Restore default columns" and "Reset all filters" in the user menu (#991).
- The test server looks different from the real one (#1026).
- Clearer titles on lists and forms (#1033, #1036).

There were also many fixes to editing, filters, muster lists and the audit
trail.

## October to December 2023: testing with realistic data

- A search box on more of the lists (#784).
- Password rules, a limit on failed sign-ins, and a way to change your own
  password (#743, #919, #936).
- Staff can mark a user as departed, once their loans are returned (#818).
- Items can be removed from a dispatch (#844).
- Printed reports carry a header and footer (#848).

## July to September 2023: a real database

- The register moved from the browser to a database on the server, shared by
  everyone (#471).
- The app was renamed VAL, for Vault Asset Log (#635).
- Choose which columns to show in each list (#497).
- Keyboard shortcuts for saving and cloning items (#557).
- Muster lists laid out for printing (#485).
- Items can be removed from a destruction (#681).
- Only people who have signed in can see the register (#697).

## March to June 2023: the first versions

- Projects, platforms, batches and items, with numbers made for you
  (#6, #7, #8, #9, #50).
- Vault locations, and moving many items at once (#163, #171).
- Loans, and muster lists for a location or a person (#129, #136, #181).
- Destructions with a certificate, and dispatches with a receipt note and
  hastener (#269, #312).
- An audit trail, with a history for each item (#233, #234).
- Roles that decide who can change what (#173).
