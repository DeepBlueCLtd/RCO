# Roles and permissions

Each user has one role. What a role may do to each table is a row in
`_roles_permissions`, and soul checks it on every request to the table API. The
app reads the same rows to decide what to show.

```mermaid
flowchart LR
  user["_users"] --> link["_users_roles"] --> role["_roles"]
  role --> perm["_roles_permissions<br/>table, create, read,<br/>update, delete"]
  perm --> soul["soul allows<br/>or refuses"]
  perm --> app["App shows<br/>or hides"]
```

| Table                                                                                                                   | None (`default`) | RCO User (`rco-user`) | RCO Power User (`rco-power-user`) |
| ----------------------------------------------------------------------------------------------------------------------- | ---------------- | --------------------- | --------------------------------- |
| Items, batches, projects, dispatches, destructions, addresses                                                           | Read             | Read, create, update  | Read, create, update              |
| Users                                                                                                                   | Read             | Read, create, update  | Read, create, update              |
| An item's codes, caves and handles                                                                                      | Read             | Everything            | Everything                        |
| Platforms, media types, vaults, vault locations, departments, organisations, protective markings, codes, caves, handles | Read             | Read                  | Read, create, update              |
| Audit                                                                                                                   | Read, create     | Read, create          | Read, create                      |
| Configuration (`configData`)                                                                                            | Read             | Read                  | Read, create                      |
| Roles, and who has them                                                                                                 | Read             | Read                  | Read                              |

- **Nobody can delete a business record**, or change or delete an audit entry.
- **Everybody can add audit entries**, because the browser writes them.
- **Roles are set through an endpoint**, `/api/set-user-role`, not the table
  API. It lets you assign roles up to your own, to users at or below your own
  level.
- A **superuser** is a soul account with no restrictions. The app can't create
  one.

## Changing a permission

Permissions are data, so they live in each client's database. Changing one
means a [migration](../maintaining/database-changes.md), not only a change to
the sample database. `integration/permissions.int.test.js` checks the ones that
matter most against a real server.
