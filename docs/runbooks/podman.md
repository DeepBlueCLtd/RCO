# Running RCO with podman

Each release (`v*` tag) attaches an OCI image of RCO to its GitHub Release:

| File                                | What it is                                                   |
| ----------------------------------- | ------------------------------------------------------------ |
| `rco-<version>-amd64.tar.gz`        | the image (`podman save`/`docker save` archive), linux/amd64 |
| `rco-<version>-amd64.tar.gz.sha256` | its SHA-256                                                  |
| `rco-<version>-amd64.spdx.json`     | SBOM (SPDX), every package in the image                      |

The image holds the server, the built client and a demo copy of the
development databases. **Your databases stay outside the container**, in a
directory on the host. One image serves every client: per-site settings are
read when the container starts.

Written for RHEL-family hosts (RHEL 9, x86-64) with SELinux enforcing, and
rootless podman 4.4 or later (Quadlet). Examples use version `1.2.0` and a
service account `rco`; replace both.

## 1. Load and verify

On the host, as the account that will run RCO (not root):

```bash
sha256sum -c rco-1.2.0-amd64.tar.gz.sha256     # rco-1.2.0-amd64.tar.gz: OK
podman load -i rco-1.2.0-amd64.tar.gz          # Loaded image: docker.io/library/rco:1.2.0
podman image inspect docker.io/library/rco:1.2.0 \
  --format '{{index .Labels "org.opencontainers.image.version"}}'   # 1.2.0
```

## 2. Try it (demo mode)

With no database given, RCO starts on its bundled sample data:

```bash
podman run --rm -p 8000:8000 docker.io/library/rco:1.2.0
```

The log shows a warning and the demo logins (`demo`, `demo-user`,
`demo-viewer`), all with the password `demo`. Open `http://<host>:8000`: the
login page shows the same logins and password (click a username to fill in
the form). Set `RCO_DEMO_PASSWORD` to use another password; it is shown on
the login page too. Every page carries a "DEMO DATA — not for operational
use" banner, the tab title starts with "DEMO", and reports use the prefix
`DEMO-`. Changes are lost when the container is removed.

The demo password is not secret: anyone who can reach the port can log in.
That is accepted because demo mode only ever serves a throwaway copy of the
sample data, and never starts when real databases were meant (section 4).
Outside demo mode the login page never shows logins.

Demo mode only starts when nothing says data was meant: see the fail-safes
in section 4.

## 3. Production (rootless Quadlet unit)

### Data directory

Give RCO a **directory**, not single files: SQLite writes `-journal`/`-wal`
files beside each database, and a single-file mount loses them.

```bash
sudo mkdir -p /srv/rco/data
sudo chown rco:rco /srv/rco/data
# a new install: copy in the client's databases
cp RCO2.sqlite Security.sqlite /srv/rco/data/
```

### Token secret

`TOKEN_SECRET` signs logins. It is a podman secret, never in a file in the
unit. RCO refuses to start if it is missing, shorter than 32 characters, or
a value published in the RCO repository.

```bash
openssl rand -base64 48 | podman secret create rco_token -
```

Keep the same secret across upgrades (users stay logged in) or create a new
one (everyone logs in again).

### The unit

`~rco/.config/containers/systemd/rco.container`:

```ini
[Unit]
Description=RCO (VAL asset register)

[Container]
Image=docker.io/library/rco:1.2.0
ContainerName=rco
PublishPort=8000:8000
Volume=/srv/rco/data:/data:Z,U
Environment=RCO_DB_DIR=/data
# never fall back to demo data, even if this file is later edited wrongly
Environment=RCO_REQUIRE_DATA=1
Secret=rco_token,type=env,target=TOKEN_SECRET
ReadOnly=true
DropCapability=ALL
NoNewPrivileges=true
# no AutoUpdate=: upgrades are manual (section 5)

[Service]
Restart=on-failure
# configuration errors exit with 78: do not restart on those
RestartPreventExitStatus=78

[Install]
WantedBy=default.target
```

`:Z` labels the directory for this container (SELinux); `:U` gives it to
the container's user. Then:

```bash
sudo loginctl enable-linger rco          # keep the service after logout
systemctl --user daemon-reload
systemctl --user start rco
journalctl --user -u rco -n 20           # "Mode: production (databases from RCO_DB_DIR)"
podman healthcheck run rco && echo healthy
```

### Settings

| Variable                    | Meaning                                                                                                                                   |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `RCO_DB_DIR`                | Directory holding `RCO2.sqlite` and `Security.sqlite` (recommended: `/data`)                                                              |
| `RCO_DB`, `RCO_SECURITY_DB` | Explicit file paths instead, both together, for other names or places                                                                     |
| `RCO_REQUIRE_DATA=1`        | Never start in demo mode                                                                                                                  |
| `TOKEN_SECRET`              | Required in production; podman secret (above)                                                                                             |
| `RCO_INSTANCE`              | `production` (default), `test` (test colours) or `demo`                                                                                   |
| `RCO_INSTANCE_LABEL`        | Text shown in the app bar beside the title, e.g. the site name                                                                            |
| `RCO_DEMO_PASSWORD`         | Demo mode only: password of the demo logins (default `demo`), shown on the login page                                                     |
| `PORT`                      | Port inside the container (default `8000`)                                                                                                |
| `RCO_CORS_ORIGINS`          | Comma-separated origins allowed to call the API from another site (default: localhost only; the app itself is same-origin and needs none) |

Labels such as the project name, cat codes, header marking and report
prefix are not variables: they are in each client's database (`configData`).

`VITE_KEY` is built into the client and is not a security control: anything
the browser gets, a user can read.

## 4. What RCO refuses at start

Each of these stops the container with a message starting `Refusing to
start:` (exit code 78). None ever falls back to demo data.

- Any database variable is set, but a file is missing, unreadable, not
  writable, fails `PRAGMA quick_check`, or lacks RCO's tables (a wrong or
  swapped file).
- `/data` is a mount point: it is used as the data directory, and the same
  checks apply, so an empty mount fails. Without `RCO_DB_DIR`, every start
  logs a warning that the directory was inferred from the mount.
- `RCO_DB` without `RCO_SECURITY_DB`, or both styles set at once.
- `RCO_REQUIRE_DATA=1` with no database given.
- In production, a missing, short or published `TOKEN_SECRET`.
- An unknown `RCO_INSTANCE`.

## 5. Back up, migrate, upgrade, roll back

**Back up** with RCO stopped:

```bash
systemctl --user stop rco
cp -a /srv/rco/data /srv/rco/data.backup-$(date +%Y%m%d)
```

Or while it runs, with SQLite's backup (never `cp` a database in use):

```bash
podman exec rco node -e "
  new (require('better-sqlite3'))('/data/RCO2.sqlite', { readonly: true })
    .backup('/data/RCO2.backup-$(date +%Y%m%d).sqlite')
    .then(() => console.log('done'))"
```

**Every night:** schedule a backup, so that a fault costs a day's work at most.
As the account that runs RCO, create `~/bin/rco-backup` and make it executable
(`chmod +x ~/bin/rco-backup`). It copies both databases to
`/srv/rco/data/backups` and deletes copies more than 30 days old:

```bash
#!/bin/bash
exec podman exec -i rco sh -eu <<'EOF'
mkdir -p /data/backups
day=$(date +%Y%m%d)
for f in RCO2 Security; do
  node -e "
    const [, src, dest] = process.argv
    new (require('better-sqlite3'))(src, { readonly: true })
      .backup(dest)
      .then(() => console.log('copied', src))
      .catch((e) => { console.error(e.message); process.exit(1) })
  " "/data/$f.sqlite" "/data/backups/$f-$day.sqlite"
done
find /data/backups -name '*.sqlite' -mtime +30 -delete
EOF
```

In `~/.config/systemd/user/`, create `rco-backup.service`:

```ini
[Unit]
Description=Back up the RCO databases

[Service]
Type=oneshot
ExecStart=%h/bin/rco-backup
```

and `rco-backup.timer`:

```ini
[Unit]
Description=Back up the RCO databases every night

[Timer]
OnCalendar=*-*-* 02:00
Persistent=true

[Install]
WantedBy=timers.target
```

Then start the timer, and run the backup once to check it:

```bash
systemctl --user daemon-reload
systemctl --user enable --now rco-backup.timer
systemctl --user start rco-backup
journalctl --user -u rco-backup -n 5     # "copied /data/RCO2.sqlite", and Security
ls -l /srv/rco/data/backups
```

These copies are on the same disk as the originals. Have the site's own backup
system collect `/srv/rco/data/backups`, not the live files beside it. The copies
hold everything the originals do, so protect them the same way. From time to
time, check that one works by opening it on a test server.

**Migrate** with the new image, and no Node on the host. Migrations never
run at start: back up, check, migrate, check again.

```bash
podman load -i rco-1.3.0-amd64.tar.gz
systemctl --user stop rco
cp -a /srv/rco/data /srv/rco/data.backup-$(date +%Y%m%d)
podman run --rm -v /srv/rco/data:/data:Z,U -e RCO_DB_DIR=/data \
  docker.io/library/rco:1.3.0 node db/Scripts/check-db.js RCO2.sqlite | tee ~/before.txt
podman run --rm -v /srv/rco/data:/data:Z,U -e RCO_DB_DIR=/data \
  docker.io/library/rco:1.3.0 node db/Scripts/migrate.js
podman run --rm -v /srv/rco/data:/data:Z,U -e RCO_DB_DIR=/data \
  docker.io/library/rco:1.3.0 node db/Scripts/check-db.js RCO2.sqlite | tee ~/after.txt
diff ~/before.txt ~/after.txt
```

`migrate.js` applies every migration in date order and stops at the first
failure. Applying one again does no harm. The release notes say what the
differences should be.

**Upgrade:** change `Image=` in the unit to the new tag, then
`systemctl --user daemon-reload && systemctl --user start rco`.

**Roll back:** stop RCO, restore the data backup if a migration ran, set
`Image=` back to the previous tag, reload and start. The previous image
stays loaded until you remove it (`podman image rm`).

## 6. Moving from a zip install

1. Stop the zip install (`systemctl stop rco`, `pm2 stop rco` or Ctrl+C).
2. Copy its databases into the data directory:
   `cp $RCO_OLD/db/RCO2.sqlite $RCO_OLD/db/Security.sqlite /srv/rco/data/`
3. Reuse its `TOKEN_SECRET` (from `$RCO_OLD/.env`) as the podman secret, or
   make a new one.
4. Migrate (section 5) if the image is a newer release, then start the unit.
5. Keep the zip install, untouched, as the rollback until the container has
   run for a few weeks.

## 7. Troubleshooting

| Symptom                                                                     | Fix                                                                                                  |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `Permission denied` on `/data`, or `not readable and writable by this user` | Add `:U` to the volume, or run with `--userns=keep-id` (`UserNS=keep-id` in the unit)                |
| AVC denials in `ausearch -m avc -ts recent`                                 | Add `:Z` to the volume. Do not disable SELinux                                                       |
| `address already in use`                                                    | Another service (or the zip install) has the port: stop it, or change the host side of `PublishPort` |
| Starts in demo mode unexpectedly                                            | The unit lacks `RCO_REQUIRE_DATA=1` and the volume: compare with section 3                           |
| `Refusing to start: TOKEN_SECRET ...`                                       | `podman secret ls` shows `rco_token`, and the unit has the `Secret=` line                            |
| Signed out after a restart in demo mode                                     | Expected: demo mode makes a new token secret at each start; log in again                             |
