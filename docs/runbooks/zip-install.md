# Installing from a zip

For a host that can't run containers. Everywhere else, the
[container](podman.md) is easier: it needs no build machine, and no Node.js on
the host.

You build VAL on one machine and carry it to another, so the two must match:

- the same operating system, because some packages contain compiled code;
- Node.js 24 on both, for the same reason;
- yarn 1 on both.

## On the build machine

1. Download the release's source code from [GitHub][releases] and unpack it.
2. Install the packages and build the app:

   ```bash
   yarn install --frozen-lockfile
   yarn build
   ```

   For a test instance, use `yarn build:test` instead. It is red, so nobody
   mistakes it for the real one.

3. Zip these:

   | Path                     | What it is                                             |
   | ------------------------ | ------------------------------------------------------ |
   | `dist/`                  | The built app                                          |
   | `_extensions/`           | Server extensions                                      |
   | `_devExtensions/`        | Login and password endpoints, needed by `_extensions/` |
   | `node_modules/`          | Packages, including compiled ones                      |
   | `package.json`           | The commands                                           |
   | `db/Scripts/migrations/` | Database changes                                       |
   | `db/Scripts/migrate.js`  | Applies them                                           |
   | `db/Scripts/check-db.js` | Reports on a database, without changing it             |

**Never copy the databases or `.env`.** On the build machine, `db/*.sqlite` and
`.env` hold sample data and placeholders. Copied over the target's, they would
replace its real data.

## On the target server

1. Stop VAL if it is running, and unpack the zip.
2. Check that `.env` is there and sets `TOKEN_SECRET`, and that `db/` holds
   `RCO2.sqlite` and `Security.sqlite`. Any new settings in the release notes
   have to be added to `.env` by hand.
3. Back up `db/RCO2.sqlite` and `db/Security.sqlite`.
4. Report on the database, migrate it, and report again. A new version of VAL
   brings new code only: this step is what changes the client's database.

   ```bash
   node db/Scripts/check-db.js db/RCO2.sqlite
   node db/Scripts/migrate.js
   node db/Scripts/check-db.js db/RCO2.sqlite
   ```

   `migrate.js` applies every migration, oldest first. Applying one again does
   no harm.

5. Start VAL. `PORT` sets the port:

   ```bash
   PORT=8000 yarn serve
   ```

To copy a database while VAL is running, use SQLite's backup, never `cp`: a
plain copy can miss the latest changes. The
[v1.1.0 pilot runbook](v1.1.0-dev-pilot.md) shows how, along with a systemd
service to run VAL.

## Back up every night

Schedule a backup, so that a fault costs a day's work at most. Save this as
`rco-backup`, outside the VAL folder so that an upgrade doesn't lose it, and
make it executable. Set the three paths to suit:

```bash
#!/bin/bash
set -euo pipefail
export PATH=/opt/node24/bin:$PATH   # where Node.js is
cd /opt/rco-1.2.0                   # the VAL folder
out=/srv/rco-backups                # where to put the copies

mkdir -p "$out"
day=$(date +%Y%m%d)
for f in RCO2 Security; do
  node -e "
    const [, src, dest] = process.argv
    new (require('better-sqlite3'))(src, { readonly: true })
      .backup(dest)
      .then(() => console.log('copied', src))
      .catch((e) => { console.error(e.message); process.exit(1) })
  " "db/$f.sqlite" "$out/$f-$day.sqlite"
done
find "$out" -name '*.sqlite' -mtime +30 -delete
```

Run it once by hand, then nightly from the crontab (`crontab -e`) of the account
that runs VAL:

```text
0 2 * * * /opt/rco-tools/rco-backup
```

It keeps 30 days of copies. Have the site's own backup system collect that
folder, because copies on the same disk are lost with it. They hold everything
the originals do, so protect them the same way. From time to time, check that
one works by opening it on a test server.

[releases]: https://github.com/DeepBlueCLtd/RCO/releases
