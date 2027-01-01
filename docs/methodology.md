# UK public finances methodology

The repository describes the financial year from 1 April 2025 to 31 March 2026. Results are reproducible for the pinned editions. Different publishers can revise the same period independently.

## Choose a question before adding amounts

| Question | Starting point | Accounting rule |
|---|---|---|
| How much did government receive and spend? | ONS central and local accounts | Sum signed amounts by flow. Receipts plus borrowing equals spending. |
| What is the consolidated total? | ONS sector accounts | Use the total row or the component rows. Sector receipts are implied. |
| How was spending distributed? | Treasury CRA programmes | Aggregate by segment once. Join regional rows only to drill down. |
| What did departments report? | OSCAR classified records | Use mapped rows for departmental budgets. The raw workbook includes non-budget entries and transfers. |
| How do we compare with published controls? | Reconciliation, bridge, supplemented | Compare within the same budget and release. Exclude national totals from departmental sums. |
| Which taxes and benefits contributed? | HMRC cash and DWP benefits | Use tax rows and non-total benefits. They have different boundaries from the national accounts. |

A stock measures a balance at a point in time. A flow covers a period. Debt outstanding cannot be added to annual borrowing. Source dashes stay null. Values can be negative for offsetting income, reversals and transfers.

## Evidence and quality

The catalog describes the whole dataset. For mixed tables use the row-level basis and evidence fields where available. Observed figures are extracted directly. Derived figures use calculations. Reconstructed Defence amounts include separately published operations. The three intelligence amounts use official aggregates and cannot validate their own controls. Unresolved is a comparison status, independent of evidence. Hypothetical scenarios never enter baseline accounts.

The build fails on missing controls, duplicate keys, failed accounting identities and out-of-bounds rounding differences. It reports legitimate differences between publications without forcing them to zero. Each independently rounded £m observation contributes up to £500,000 of tolerance. Benefits are rounded to pounds. Row counts are edition-specific safeguards.

## Reproduction and changes

1. The CLI verifies the source registry and the SHA-256 archive in `data/archive/`. This archive is local. The November ONS workbook is also tracked because its public URL changes. Network access is needed for uncached Treasury, HMRC, DWP and September ONS files.
2. Source-specific parsers under `src/public_finances/parsers/` read the workbooks. The manual MOD extract, department mapping and Scottish reserve extract live under `mappings/`. The reserve comparison is built in `sql/reconciliation/scotland.sql`. See [research notes](uk-research.md) for its source.
3. SQL transformations produce separate accounting views. Reconciliation scripts compare them against appropriate controls. Validation runs before reports are staged and replaced. The quality report shows remaining differences.
4. When updating an edition, preserve the old hashes and files. Check column names, periods, signs, units, totals and source references before changing expected counts or tests. Never accept a new checksum just to clear a failure.
