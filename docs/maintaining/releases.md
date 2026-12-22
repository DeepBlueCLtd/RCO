# Releases

A release is a git tag. Pushing one does the rest:

```bash
git tag v1.0.2
git push origin v1.0.2
```

```mermaid
flowchart TD
  tag["Push a tag, v*"] --> test["Test and build"]
  test --> gh["GitHub release<br/>with notes"]
  gh --> image["Build the container image<br/>and smoke test it"]
  image --> attach["Attach image, checksum<br/>and SBOM to the release"]
  attach --> client(["Client installs it"])
```

The version comes from the tag. The one in `package.json` is a placeholder, so
leave it alone.

## Before you tag

- `main` is green, and the demo looks right.
- Every migration since the last release is listed under "Not yet released" in
  the [migrations README][migrations]. Move them to "Released" with the new
  version.

## After

- Read the generated notes, and add any migrations and anything a client must do.
- Check that the image, its `.sha256` and the SBOM are attached. The image is
  built after the release appears, so it takes a few minutes more.

## How a client installs it

| Way                                | Suits                                                    |
| ---------------------------------- | -------------------------------------------------------- |
| [Container](../runbooks/podman.md) | Nearly everyone: one file to carry, and nothing to build |
| [Zip](../runbooks/zip-install.md)  | Hosts that can't run podman or Docker                    |

To try the image locally, `scripts/container/build.sh` builds it and
`scripts/container/smoke-test.sh <image>` runs the checks GitHub does.

## Public copies

| Copy                                             | Updated by                    | Runs                                   |
| ------------------------------------------------ | ----------------------------- | -------------------------------------- |
| [Demo](https://deepbluecltd.github.io/RCO/demo/) | Every push to `main`          | In the browser ([how](../gh-pages.md)) |
| [Hosted copy](https://main-rco.herokuapp.com/)   | A Heroku deploy of `main-rco` | A real server, on the sample databases |

On Heroku, the Node.js buildpack runs `yarn build`, then `Procfile` runs
`yarn serve`. It uses the committed `db/` and `.env`, so keep `Procfile` and
`.env` in git. Set `TOKEN_SECRET` in Heroku's settings, never in `.env`.

[migrations]: https://github.com/DeepBlueCLtd/RCO/blob/main/db/Scripts/migrations/README.md
