<img src="brand/logo.svg" alt="UK Public Finances" height="48" />

# UK Public Finances

Explore UK government receipts, borrowing and expenditure for **April 2025 to March 2026**. Build 27 datasets from official publications and trace figures back to source cells, programme codes and accounting records.

This independent project compares published figures with reconstructions. It keeps unresolved differences visible. It cannot trace individual taxes to specific services.

## Run the interactive explorer

The Sankey opens on public sector spending by function. Switch to geography, department, sector, economic category or current and capital expenditure. Central and local government use ONS economic accounts. Search, the inspector and statement download follow the selected view. Methodology includes the reconciliation table.

After rebuilding the datasets, run `uv run python -m public_finances.explorer`, `uv run python -m public_finances.service_history` and `(cd web && pnpm exec vp fmt src/spending/*.json)` to refresh them. Each snapshot stores dimension dictionaries, then rows of dimension indices followed by the workbook row and signed pounds. Zero records are omitted. The Sankey uses the regional records for contextual grouping. See [classification research](docs/uk-research.md#connecting-function-and-economic-category) for coverage and limits on the seven-group comparison.

The React app in `web/` uses the tracked `ons_2025_26.csv` at build time. The Sources tab links each publication to its worksheets or selected records. Existing ONS workbook links still work. Inspector and statement links preserve the selection’s source filters. The statement CSV includes calculation descriptions and source URLs.

The dev, test, check and build commands use uv to verify the source registry and generate worksheet files. The first run needs network access for uncached sources. Subsequent runs reuse compressed sheets under `web/public/source-data`. Remove this generated directory to rebuild all sheets after changing the exporter. Spreadsheet views present cached values, not live formulas or embedded charts. The Scottish reserve, MOD and ONS time series downloads are the selected CSV extracts used in calculations. Use uv, Node.js 26 and pnpm 12.

```sh
cd web
pnpm install --frozen-lockfile
pnpm dev
```

Select a branch to expand it, choose **Focus** to isolate it, or use **Fit to screen** to see the full tree. Use **View by** for the whole diagram and **Breakdown by** in the inspector to regroup a single Treasury service branch. Follow the breadcrumbs to return to an ancestor. The URL preserves the scope, classification, selection, expanded branches and focus for this data release. Zoom stays local. Ribbon ends share a scale with a minimum visible width. Splits fit the net parent width, so use signed values for exact comparisons. Restart the dev server after changing the CSV.

Edit [the account catalogue](web/src/catalogue.ts) to change the diagram hierarchy, card titles or descriptions. The two trees follow the diagram order. Use `line(series, name, description)` for a CSV row, keeping any leading minus sign in the series code. Use `group(name, description, children)` for a subtotal with at least one child. Values, source cells and searchable ONS labels come from the CSV. The tests check that every central government series appears exactly once.

From `web/`, run `pnpm run check` for formatting, type-aware linting and TypeScript checks. Warnings fail CI. Use `pnpm run fix` to apply automatic fixes, including import and Tailwind class ordering. Run `pnpm test` for the test suite and `pnpm build` to produce the static site in `web/dist/`.

Production builds send anonymous pageviews to PostHog when `VITE_POSTHOG_PROJECT_TOKEN` and `VITE_POSTHOG_API_HOST` are set at build time. Local builds read them from `web/.env.local`; CI reads the `VITE_POSTHOG_*` repository variables. Dev builds and builds without both variables send nothing.

## Build the datasets

Install [uv](https://docs.astral.sh/uv/getting-started/installation/) and run these commands from the repository root. The project pins Python 3.15. The first run downloads fifteen government source files and reads the tracked November ONS archive, verifying all hashes. The November ONS workbook is included because the live download changes.

```sh
uv sync --locked
uv run finances run
```

Open `data/uk/2025-26/quality.md` for reconciliation results and `catalog.json` in the same directory for source editions, units and column types. All 27 tables are available in Parquet and 23 also have CSV exports.

## Explore the results

| Question | Start with |
|---|---|
| How much came in, how much was spent and what was borrowed? | `central_accounts.csv`, `local_accounts.csv`, `sector_accounts.csv` |
| What was funded? | `programme_summary.csv`, `programmes.csv`, `regional_spending.csv` |
| What did departments buy? | `programme_costs.csv` |
| Which taxes and benefits account for the largest amounts? | `tax_cash.csv`, `benefits.csv` |
| How closely do departmental records match Treasury figures? | `supplemented.csv`, `bridge.csv` |

For example, list the five largest health programmes in Treasury’s regional analysis, in £ millions.

```sh
uv run python - <<'PY'
import duckdb

duckdb.sql("""
    SELECT programme, round(sum(amount_gbp) / 1e6, 1) AS million_gbp
    FROM 'data/uk/2025-26/programmes.parquet'
    WHERE cofog_function = '7. Health'
    GROUP BY programme
    ORDER BY million_gbp DESC
    LIMIT 5
""").show()
PY
```

## Interpreting the figures

The tables describe overlapping views. Adding HMRC cash receipts to ONS national accounts or departmental costs to programme spending would double count. Sector receipts are derived from expenditure and borrowing. Regional allocations include estimates.

The supplemented departmental reconstruction exceeds the November Treasury controls by **£1.030187 billion net**. Some underlying differences offset one another. Intelligence amounts come directly from published aggregates. Scenario results are excluded from the baseline.

- [Dataset guide](docs/datasets.md) covers reports and aggregation rules.
- [Methodology](docs/methodology.md) explains validation and reproduction.
- [Research notes](docs/uk-research.md) document discrepancies and open questions.
- [Contributing](CONTRIBUTING.md) explains how to report errors and test changes.

## Licence

Original code and documentation are [MIT licensed](LICENSE). Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). See [data sources and attribution](DATA-LICENSE.md) for details.
