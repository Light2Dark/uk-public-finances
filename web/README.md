# Explorer development

[Run the explorer locally](../README.md#run-locally) with uv, Node.js 26 and pnpm 12. Run the [website checks](../CONTRIBUTING.md#work-on-the-website) from this directory. Warnings fail CI. Use `pnpm run fix` to apply automatic fixes. The static build goes to `web/dist/`.

## Change the diagram

Edit [the account catalogue](src/catalogue.ts) to change the order, hierarchy, titles or descriptions of the central and local government accounts.

- Use `line(series, name, description)` for a row in the [ONS extract](../ons_2025_26.csv). Keep any leading minus sign in the series code.
- Use `group(name, description, children)` for a subtotal with at least one child.

The extract supplies values, source cells and searchable labels at build time. Restart the dev server after changing it. Tests check that every central government series appears exactly once.

**View by** changes the whole diagram. **Breakdown by** regroups a single Treasury service branch. The URL preserves scope, classification, selection, expanded branches and focus. Zoom stays local.

Ribbons share a scale with a minimum visible width. Splits fit the net width of the parent. Use signed amounts for exact comparisons.

## Refresh spending snapshots

[Build the datasets](../README.md#build-the-datasets), then run these commands from the repository root.

```sh
uv run python -m public_finances.explorer
uv run python -m public_finances.service_history
(cd web && pnpm exec vp fmt src/spending/*.json)
```

Review and commit the updated [snapshots](src/spending/). The files `services.txt`, `budgets.txt` and `transactions.txt` store dimension dictionaries and rows. Each row contains dimension indices, the workbook row and signed pounds. The exporter omits zero amounts.

The diagram uses regional records to group spending. See the [classification research](../docs/research.md#connecting-function-and-economic-category) for limits on the seven-group comparison.

## Refresh source worksheets

The dev, test, check and build commands run `pnpm workbook` first. This verifies the registry and generates worksheet files. Uncached sources require network access.

After changing the exporter, remove the generated `web/public/source-data/` directory and run `pnpm workbook` from `web/` to rebuild the compressed sheets.

Worksheet views show cached values. They omit live formulas and embedded charts. The Scottish reserve, Defence and ONS time series downloads contain the CSV extracts used in calculations.

## Configure analytics

Production builds send pageviews to PostHog only when both `VITE_POSTHOG_PROJECT_TOKEN` and `VITE_POSTHOG_API_HOST` are set at build time. The visitor ID lives in memory and resets on reload, so repeat visits can inflate unique visitor counts. Local builds read `web/.env.local`. CI uses repository variables. The dev server sends no pageviews.
