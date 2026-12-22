# Databases

- `RCO2.sqlite`: the development and demo database (sample data)
- `RCO2-large.sqlite`: the same schema with a large volume of data. Rebuild it
  with `node db/Scripts/rebuild-large.js` after a schema change
- `Security.sqlite`: password history, kept apart from the main database
- `Scripts/`: migrations, and tools to apply them and check a database

The schema is described in
[docs/architecture/database.md](../docs/architecture/database.md), and how to
change it in
[docs/maintaining/database-changes.md](../docs/maintaining/database-changes.md).
