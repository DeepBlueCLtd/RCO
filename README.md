# VAL

Secure asset register (Vault Asset Log)

[Documentation](https://deepbluecltd.github.io/RCO/docs/) ·
[Demo in your browser](https://deepbluecltd.github.io/RCO/demo/)

# Production Installs

There are two ways to install VAL. The container image is usually the
easier one: it needs only podman (or Docker) on the host, with no Node,
yarn or build machine.

## Container image (recommended)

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

## Zip install

### Install dependencies

- Ensure build machine has Node v24.x and yarn v1.22.x installed
- Download a zip snapshot from GitHub (probably from the newest Release)
- run `yarn` command in root project folder to install/update dependencies

### Build production application

- run `yarn build:prod` to create production instance
- zip up whole folder and transfer to host device
- run `yarn serve` on host device

### Build test application

It is possible to produce a build of VAL that cosmetically changes the color scheme and application title to make it clear that this is a test instance, not a production instance.

- run `yarn build:test` to create test instance
- zip up whole folder and transfer to host device
- run `yarn serve` on host device

# New developers

## Setup project on local

- Clone the project form github
- run `yarn` command in root project folder

### Setup husky to install git hooks

- Run command `yarn prepare` in root project folder

### Build the application

- Run command `yarn build` in root project folder, this will create a deployment in the `dist` sub-folder

### Run the application (development)

- Run command `yarn dev` in root project folder

### Run the application (production)

- Run command `yarn serve:soul` in root project folder

## Note

When running the `serve` or `serve:dev` commands, `soul-cli` executes and passes
most of the keys to the `soul` commands,
such as `PORT`, `DB`, `TOKEN_EXPIRATION_TIME`, and others.
However, please note that, for security reasons, the `TOKEN_SECRET` key is extracted
from the environment variables, or the `.env` file in the VAL installation folder. An example of the `.env` file is provided [here](https://github.com/DeepBlueCLtd/RCO/blob/main/.env).
