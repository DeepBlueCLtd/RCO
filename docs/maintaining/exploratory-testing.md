# Exploratory testing

The [automated tests](testing.md) check what somebody thought of. Exploratory
testing is using the app with the aim of finding what nobody did. Do it before
a [release](releases.md), after upgrading a library, and when you change a
process.

Take one [business process](../processes/index.md) at a time. Read its page,
follow its steps, then go through the checklist below. An hour on one process
finds more than an hour spread over all of them.

## Set up

Run the server and the app on the sample data, as in
[Development](development.md#set-up). Look at three things after every action:

1. **The screen.** Does it show the new state without a reload, and a message
   that is true?
2. **The database.** Did exactly the right rows change?
3. **The audit trail.** Is there an entry for each record involved, and does
   each link to the right record?

This shows the latest audit entries, with the SQLite command line tool:

```bash
sqlite3 -header -column db/RCO2.sqlite "
  SELECT resource, dataId, activityType, activityDetail,
    subjectResource, subjectId
  FROM audit ORDER BY id DESC LIMIT 10"
```

`dataId` is the subject and `subjectId` the object. Check the ids against the
records: an entry can look right and point at the wrong one.

Afterwards, put the sample data back:

```bash
git restore db/RCO2.sqlite db/Security.sqlite
```

## Checklist

Most lines are here because that kind of action has gone wrong in VAL.

### Lists and selection

- Tick several items, not one. Include items in different states.
- Tick items on two pages of the list, then act on them.
- Tick items, search or filter, then act. Leave the page and come back: what is
  still ticked?
- Add, combine and remove each filter. Search for part of a word, a phrase, and
  text with a comma.
- Click each column header once. Is the order by the name shown?
- Have more records than one page holds: 26 choices in a drop-down, 11 rows in a
  panel on the welcome page. Is anything missing without saying so?

### Forms

- Submit with nothing filled in or chosen. Is there a message?
- Empty a field that had a value, and save. Is it audited?
- Open a record whose optional fields are empty, change something else, and
  save.
- Use a name or number that is already taken.
- Change a field that a reference was built from, such as a batch's year.
- Save without changing anything. Nothing should be audited.

### Processes

- Do the steps in the wrong order: print, then add an item, then send.
- Do a step with no items.
- Undo each step, then do it again.
- Double-click each button that changes something.
- Open a record that is finished, such as a destroyed item, and try to change
  it. Try typing the address of its edit page too.

### People

- Repeat it as each [role](../architecture/roles.md): none, RCO User and RCO
  Power User. Look for buttons that are offered but refused.
- Open the same record in two windows, as two people. Change it in one, then act
  in the other without reloading.

### Around the app

- Go to a page by its menu, a link, a bookmark and the Back button.
- Stop the server, then act. Is there an error, and was anything half done?
- Try the built app (`yarn build`, then `PORT=8000 yarn serve`) as well as the
  development one, and the [demo](../gh-pages.md), which is served from a
  sub-folder.

## When you find something

1. Do it again from a fresh start, and write down the fewest steps that show it.
2. Check whether the process page describes it. If VAL and the page disagree,
   one of them needs changing.
3. Search the [issues][issues], then open one with the steps, what happened and
   what should have. Issues are public: use only sample data.
4. Fix it with a test that fails without the fix. If the bug is of a new kind,
   add a line to the checklist.

[issues]: https://github.com/DeepBlueCLtd/RCO/issues
