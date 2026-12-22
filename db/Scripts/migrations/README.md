# Client database migrations

Every change that client databases need, oldest first. Update this list in
the same pull request as the migration. To apply them, see the
[podman](../../../docs/runbooks/podman.md) or
[zip install](../../../docs/runbooks/zip-install.md) runbook. To write one, see
[Database changes](../../../docs/maintaining/database-changes.md).

## Released

| Migration                                    | First release | What it does                                                                     |
| -------------------------------------------- | ------------- | -------------------------------------------------------------------------------- |
| `2026-11-19-item-protection-permissions.sql` | v1.1.0        | Lets users and power users add and remove an item's codes, caves and handles     |
| `2026-11-19-no-superuser-on-create.sql`      | v1.1.0        | Stops new accounts being created as superusers                                   |
| `2026-11-19-roles-tables-read-only.sql`      | v1.1.0        | Makes the role and permission tables read-only for power users                   |
| `2026-11-20-role-assignment-endpoint.sql`    | v1.1.0        | Removes direct writes to users' roles; they are set through `/api/set-user-role` |

v1.2.0 added no migrations.

## Not yet released

| Migration                        | What it does                                                                                                                                                                                                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `2026-12-22-rich-item-names.sql` | Adds name columns to the `richItem` view, so the Items list can sort by the name shown, not the id ([#1213](https://github.com/DeepBlueCLtd/RCO/issues/1213)). Without it, sorting the Items list by those columns fails. The Items search box also finds items by those names |
