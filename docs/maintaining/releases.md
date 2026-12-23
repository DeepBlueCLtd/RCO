# Releases

A release is a git tag. Pushing one does the rest:

```bash
git tag v1.0.2
git push origin v1.0.2
```

```mermaid
flowchart TD
  tag["Push a tag, v*"] --> notes{"Version in<br/>the changelog?"}
  notes -- No --> stop(["Release stops"])
  notes -- Yes --> test["Test and build"]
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

- [`CHANGELOG.md`][changelog] has a heading for the version. Rename "Next
  release" to the version and month, such as `## 1.3.0 (January 2027)`, and
  read the entries through. The release stops if the heading is missing.

If you tagged too soon, delete the tag, correct the changelog on `main`, and tag
again.

## The changelog

VAL shows [`CHANGELOG.md`][changelog] to its users, as **What's new** in the
user menu. It is part of the build, so it needs no network. Write it for vault
staff:

- Say what they will notice, not how it was done. Leave out work behind the
  scenes.
- End each entry with the number of its issue, or of its pull request if it has
  none, such as `(#1137)`, so that a reader can look it up.
- No links: the clients' networks have no internet access. Web addresses fail
  the unit tests.
- The page understands only headings (`##`, `###`), paragraphs and `-` lists.
- Leave out security faults, and anything that identifies a client.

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

[changelog]: https://github.com/DeepBlueCLtd/RCO/blob/main/CHANGELOG.md
[migrations]: https://github.com/DeepBlueCLtd/RCO/blob/main/db/Scripts/migrations/README.md
