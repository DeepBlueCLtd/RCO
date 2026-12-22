# VAL

Secure asset register (Vault Asset Log)

[Documentation](https://deepbluecltd.github.io/RCO/docs/) ·
[Demo in your browser](https://deepbluecltd.github.io/RCO/demo/) ·
[Demo on a server](https://main-rco.herokuapp.com/)

## Production Installs

There are two ways to install VAL. The container image is usually the
easier one: it needs only podman (or Docker) on the host, with no Node,
yarn or build machine.

### Container image (recommended)

Since v1.2.0, each [GitHub Release](https://github.com/DeepBlueCLtd/RCO/releases)
attaches an image of VAL for linux/amd64. It is built for hosts without a
registry, such as RHEL 9 with podman, so it can travel on media:

- `rco-<version>-amd64.tar.gz`: the image (a `podman save` archive, in Docker
  image format)
- `rco-<version>-amd64.tar.gz.sha256`: its SHA-256
- `rco-<version>-amd64.spdx.json`: SBOM (SPDX)

Quick start, on the host, as the account that will run VAL (not root):

```bash
# 1. Check the tarball arrived intact
sha256sum -c rco-1.2.0-amd64.tar.gz.sha256       # rco-1.2.0-amd64.tar.gz: OK

# 2. Load it
podman load -i rco-1.2.0-amd64.tar.gz            # Loaded image: docker.io/library/rco:1.2.0

# 3. Try it on the bundled sample data (password `demo`)
podman run --rm -p 8000:8000 docker.io/library/rco:1.2.0
```

Then open `http://<host>:8000`. Demo mode uses a throwaway copy of the sample
data and is not for operational use.

For production, your databases stay outside the container in a directory on
the host, and `TOKEN_SECRET` is a podman secret:

```bash
openssl rand -base64 48 | podman secret create rco_token -
podman run -d --name rco -p 8000:8000 \
  -v /srv/rco/data:/data:Z,U -e RCO_DB_DIR=/data -e RCO_REQUIRE_DATA=1 \
  --secret rco_token,type=env,target=TOKEN_SECRET \
  docker.io/library/rco:1.2.0
```

`/srv/rco/data` holds `RCO2.sqlite` and `Security.sqlite`. Use the
[podman runbook](docs/runbooks/podman.md) for a real install: it covers the
systemd (Quadlet) unit, settings, SELinux, backups, migrations, upgrades,
rollback and moving from a zip install.

### Zip install

For a host that can't run containers: build VAL on a machine with the same
operating system and Node 24, and carry it across. Follow the
[zip install runbook](docs/runbooks/zip-install.md).

## New developers

You need Node 24 and yarn 1.

```bash
yarn              # install packages
yarn serve:dev    # the server, in one terminal
yarn dev          # the app, in another: http://localhost:5173
```

Sign in as `20300`, password `admin`. Then read:

- [Your first day](docs/guide/first-day.md): what to read and try, in order
- [Development](docs/maintaining/development.md): commands and conventions
- [System overview](docs/architecture/index.md): how it is put together
