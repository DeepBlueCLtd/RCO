# The web app

The app is written in TypeScript with [React](https://react.dev) and
[react-admin](https://marmelab.com/react-admin/), a framework for exactly this
kind of system: lists, forms and detail pages over a REST API. Most of what
looks like "VAL code" is react-admin's components with VAL's fields in them, so
its documentation is the first place to look.

[MUI](https://mui.com) provides the components, react-hook-form and yup the
forms and their validation, and Vite the build. The versions are in
[`package.json`][package].

## Start-up

```mermaid
flowchart TD
  main["main.tsx"] --> demo{Demo build?}
  demo -- Yes --> sql["Start the in-browser backend"]
  demo -- No --> config["Read /runtime-config.json"]
  sql --> app["App.tsx"]
  config --> app
  app --> dp["Create the data provider"]
  dp --> auth["Create the auth provider"]
  auth --> perms["Load the user's permissions"]
  perms --> admin["Admin: a resource for each<br/>table the user may read"]
```

`/runtime-config.json` lets one build serve every client. It says whether this
is a production, test or demo instance, and a label for the title bar. Test and
demo instances are red instead of blue.

## Pages

Each folder in `src/resources/` exports the list, show, create and edit pages
of one kind of record. [`App.tsx`][app] registers them, leaving out those the
user has no permission for (`protectedRoutes`).

- **Live Items** and **All Items** are the same pages over the same database
  view, `richItem`. Live Items adds a filter for items not dispatched or
  destroyed. Changes are saved to the `item` table.
- **Reference data**, such as media types and departments, shares one set of
  generic pages, `src/resources/reference-data/`.
- **Pages with a table of items**: dispatches, destructions and users put a
  narrow panel beside the table, with `src/components/RecordWithItems.tsx`. The
  table scrolls in its own box, so its headers and buttons stay in view. On the
  other lists, `DatagridConfigurableWithShow.tsx` makes them stick below the app
  bar as the page scrolls. Live Items and All Items also keep the first line of
  their search and filters in view, with `src/components/FiltersInView.tsx`.
  `hiddenColumns` and the `buttons` of `BulkActions`
  leave out what a page has no use for.
- **View pages** show text, not greyed-out inputs: a label and a value a line,
  with `src/components/DetailsTable.tsx`.
- **Titles**: `PageHeading` puts the heading on a list, and `RecordTitle` names
  a record's browser tab, both in `src/components/PageHeading.tsx`.
- **Grey buttons say why**: use `ActionButton` for the ticked items of a list,
  or `src/components/Reason.tsx` around any other button.
- **References** are always shown with the letter of the vault in front. Use
  `src/utils/reference.ts`, not `batchNumber` or `itemNumber`.
- **Welcome**, `src/pages/Welcome.tsx`, is the dashboard: recent batches, items
  on loan and pending receipt notes, in three columns. The columns wrap when the
  window is narrower than about 1,280 pixels with the menu open.
- **What's new**, `src/pages/WhatsNew.tsx`, shows `CHANGELOG.md`, which is built
  into the app.
- **Printed lists and certificates** are ordinary components shown in
  `src/components/Printable`, which hides everything else when printing.

## The user guide

**User guide** in the menu shows `docs/user-guide/`, the same files as this
site. The build puts the text and pictures into the app
(`src/userGuide/content.ts`), because clients' networks have no internet access.
`marked` reads the Markdown, and `GuideMarkdown.tsx` shows it as React elements.

The search is [MiniSearch](https://lucaong.github.io/minisearch/), in the
browser. It indexes each heading with the text below it, matches the start of a
word, and forgives small spelling mistakes.

## Useful to know

| Need                                       | Use                                                                   |
| ------------------------------------------ | --------------------------------------------------------------------- |
| May this user do something?                | `useCanAccess` (it only hides things: the [server](roles.md) decides) |
| Write an audit entry                       | `useAudit`                                                            |
| The client's own words for things          | `useConfigData`                                                       |
| The name of a table                        | The `R_` constants in `src/constants.ts`                              |
| Show a linked record's name                | `SourceField`, and `SourceInput` in forms                             |
| A drop-down that offers active values only | `ConditionalReferenceInput` in `src/resources/batches/BatchForm.tsx`  |

- Types for every table are in `src/types.d.ts`. They are global, so nothing
  imports them.
- An idle user is signed out after an hour (`App.tsx`).
- `VITE_APP_VERSION` in `.env` clears users' saved settings, such as columns and
  filters, when it changes. `VITE_DATA_VERSION` does the same for mock data.

[package]: https://github.com/DeepBlueCLtd/RCO/blob/main/package.json
[app]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/App.tsx
