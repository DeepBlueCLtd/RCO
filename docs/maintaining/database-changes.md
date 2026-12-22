# Database changes

Every client has their own database, and a release never replaces it. So any
change they need, to the schema or to data such as permissions, has to be a
**migration**: a SQL file that each client applies when they upgrade.

```mermaid
flowchart TD
  write["Write the migration<br/>db/Scripts/migrations/"] --> sample["Apply it to<br/>RCO2.sqlite"]
  sample --> large["Rebuild<br/>RCO2-large.sqlite"]
  large --> list["List it in the<br/>migrations README"]
  list --> pr["Pull request"]
  pr --> release["Release"]
  release --> client["Client backs up,<br/>then migrates"]
```

## Writing one

1. Create `db/Scripts/migrations/YYYY-MM-DD-description.sql`. They are applied
   in date order.
2. Make it safe to run twice, because it will be: `CREATE TABLE IF NOT EXISTS`,
   `UPDATE ... SET`, `DROP VIEW IF EXISTS` before `CREATE VIEW`.
3. Apply it to the sample database:

   ```bash
   node db/Scripts/migrate.js
   ```

4. Rebuild the large one:

   ```bash
   node db/Scripts/rebuild-large.js
   ```

5. Update `src/types.d.ts`, the [schema page](../architecture/database.md), and
   any lifecycle callback the change affects.
6. List it in the [migrations README][migrations], and mention it in the pull
   request and the release notes.
7. If mock mode's data changes, increase `VITE_DATA_VERSION` in `.env`.

Commit both databases. `yarn test` fails if a migration hasn't been applied to
the sample database, or if the large one is out of date.

The sample database is public, and is also the demo's data. Never put real data
in it.

## Applying them for a client

`migrate.js` applies every migration, oldest first. The
[podman](../runbooks/podman.md) and [zip install](../runbooks/zip-install.md)
runbooks give the steps, including the backup before and the check after.

[migrations]: https://github.com/DeepBlueCLtd/RCO/blob/main/db/Scripts/migrations/README.md
