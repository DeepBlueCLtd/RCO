# Your first day

For somebody taking over VAL's maintenance. In order:

1. **See it.** Read [What VAL does](features.md), then take the
   [tour](tour.md). About 20 minutes.
2. **Learn the business.** Read [The life of an item](../processes/index.md),
   and skim the process pages. Keep the [glossary](glossary.md) open.
3. **Learn the system.** Read the [System overview](../architecture/index.md),
   then [The data provider](../architecture/data-provider.md): most of VAL's own
   logic is there.
4. **Run it.** Follow [Development](../maintaining/development.md), and sign in
   to your own copy.
5. **Follow one process through the code.** Take loans:
   - the buttons, [`LoanItemsListBulkActionButtons.tsx`][buttons];
   - the change itself, [`LoanCustomMethods.ts`][methods];
   - the browser test, [`loan.spec.ts`][test]. Run it, as
     [Testing](../maintaining/testing.md) describes.
6. **Make a small change** and open a pull request. GitHub adds a link to a
   working copy with your change in it.

## Before you need them

- **Access:** the GitHub repository, and the Heroku app `main-rco` for the
  hosted demo.
- **Why it is like this:** the [background](background.md), and the decision
  records on
  [the backend](../adr/0001-backend-platform.md) and
  [Node.js](../adr/0002-node-runtime-upgrade.md).
- **What is planned:** the [open issues][issues].
- **How clients run it:** the [podman runbook](../runbooks/podman.md).

[buttons]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/resources/items/LoanItemsListBulkActionButtons.tsx
[methods]: https://github.com/DeepBlueCLtd/RCO/blob/main/src/providers/dataProvider/resource-callbacks/LoanCustomMethods.ts
[test]: https://github.com/DeepBlueCLtd/RCO/blob/main/e2e/tests/loan.spec.ts
[issues]: https://github.com/DeepBlueCLtd/RCO/issues
