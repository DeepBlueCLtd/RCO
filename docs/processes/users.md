# Users

A user in VAL is either somebody who runs the vault, or somebody who borrows
from it. Both have the same kind of account; the **role** says what it can do.

```mermaid
stateDiagram-v2
  state "Temporary password" as temporary
  state "Active" as active
  state "Departed" as departed

  [*] --> temporary: Account created
  temporary --> active: Changes the password within an hour
  active --> temporary: Password reset by staff
  active --> departed: Depart Organisation
  departed --> active: Return to Organisation
```

**Who:** users and power users manage accounts.

## Roles

| Role in the app | Can                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------- |
| None            | Sign in and look, but change nothing                                                        |
| RCO User        | Run every process on these pages, and manage accounts                                       |
| RCO Power User  | The same, and edit the lists behind the drop-downs, such as media types and vault locations |

You can give somebody a role up to your own, and can't change the role of
somebody above you. The [full table](../architecture/roles.md) is in the
architecture pages.

## Joining

1. Create the user, with a username, a role and a temporary password.
   No two accounts can have the same username, including people who have left.
2. Give them the password. They must sign in and change it within 60 minutes, or
   they need a new one.

New accounts get a departure date ten years ahead.

## Passwords

- At least 10 characters, with upper and lower case letters, a digit and a
  special character.
- Not the current or temporary one, or one of the last five.
- Changed as often as you like. VAL asks for a new one after 120 days.

Anyone can change their own from the menu at the top right. If somebody has
forgotten theirs, staff choose **Edit Password** on that user's page and give
them a new temporary one. You can't do that for yourself.

## Leaving and coming back

**Depart Organisation** on a user's page sets their departure date to now. They
can no longer sign in, or be chosen for a [loan](loans.md). It is disabled while
they still have items on loan, so nobody leaves without returning them. The
**Edit** page has the date too, for somebody who is due to leave later.

The account is kept, because the audit trail and the items refer to it. If the
person comes back, **Return to Organisation** sets the departure date ten years
ahead again. The page shows only the button that applies.

## For maintainers

- Pages: [`src/resources/users/`][users]. Password and role changes go to
  [`_devExtensions/`][extensions] on the server, not to the ordinary table API.
- Changes to an account are marked security related in the
  [audit trail](audit.md).
- Browser tests: [`users.spec.ts`][t-users], [`login.spec.ts`][t-login],
  [`read-only.spec.ts`][t-readonly].

[users]: https://github.com/DeepBlueCLtd/RCO/tree/main/src/resources/users
[extensions]: https://github.com/DeepBlueCLtd/RCO/tree/main/_devExtensions
[t-users]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/users.spec.ts
[t-login]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/login.spec.ts
[t-readonly]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/read-only.spec.ts
