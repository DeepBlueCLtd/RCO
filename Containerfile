# RCO server and client in one image, for podman on RHEL-family hosts.
# Databases live outside the container; see docs/runbooks/podman.md.
#
# Build with scripts/container/build.sh (it passes the VITE_* values from
# .env, which stays out of the build context: .containerignore).

# node:24-bookworm-slim (linux/amd64 and arm64 index), pinned by digest only.
# To update: docker buildx imagetools inspect node:24-bookworm-slim
ARG NODE_IMAGE=docker.io/library/node@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f

# --- 1. Build the client (dist/) -------------------------------------------
FROM ${NODE_IMAGE} AS build
WORKDIR /src
COPY package.json yarn.lock ./
# --ignore-scripts: the native modules (better-sqlite3, bcrypt) ship
# prebuilt binaries in their packages, so no compiler and no downloads
# beyond the package registry are needed
RUN yarn install --frozen-lockfile --non-interactive --ignore-scripts
COPY . .
ARG VITE_DATA_VERSION
ARG VITE_APP_VERSION
RUN VITE_DATA_VERSION="${VITE_DATA_VERSION}" VITE_APP_VERSION="${VITE_APP_VERSION}" \
      yarn build \
 && node scripts/container/runtime-package.js > /tmp/runtime-package.json

# --- 2. The server's runtime packages only, versions from yarn.lock --------
FROM ${NODE_IMAGE} AS runtime-deps
WORKDIR /runtime
COPY --from=build /tmp/runtime-package.json ./package.json
COPY yarn.lock ./
RUN yarn install --production --frozen-lockfile --non-interactive --ignore-scripts \
 && yarn cache clean \
 && node -e "new (require('better-sqlite3'))(':memory:'); require('bcrypt')" 

# --- 3. Runtime image --------------------------------------------------------
FROM ${NODE_IMAGE}
ARG VERSION=dev
ARG REVISION=unknown
LABEL org.opencontainers.image.title="RCO" \
      org.opencontainers.image.description="VAL (Vault Asset Log): server, client and demo data" \
      org.opencontainers.image.version="${VERSION}" \
      org.opencontainers.image.revision="${REVISION}" \
      org.opencontainers.image.source="https://github.com/DeepBlueCLtd/RCO"

ENV NODE_ENV=production \
    PORT=8000
WORKDIR /app

COPY --from=runtime-deps /runtime/node_modules ./node_modules
COPY --from=runtime-deps /runtime/package.json ./package.json
COPY --from=build /src/dist ./dist
COPY _extensions ./_extensions
COPY _devExtensions ./_devExtensions
COPY db/Scripts ./db/Scripts
COPY scripts/container-start.js ./scripts/container-start.js
COPY scripts/container ./scripts/container
COPY src/demo/demo-users.json ./src/demo/demo-users.json
# Demo databases: copied to /tmp at start, never served in place
COPY db/RCO2.sqlite db/Security.sqlite ./demo-db/

# Everything in /app is read-only to the server's user. The data directory
# (a volume) and /tmp are the only places it writes.
RUN chmod -R a-w /app \
 && mkdir /data \
 && chown node:node /data
USER node

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 8000) + '/').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

# CMD, not ENTRYPOINT, so that `podman run rco:<v> node db/Scripts/...` runs
# the database scripts instead of the server
CMD ["node", "/app/scripts/container-start.js"]
