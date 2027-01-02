# UK public finances methodology

The accounts cover 1 April 2025 to 31 March 2026. Publishers can revise the same period independently. The [source registry](../sources/2025-26.toml) records the exact editions used here; manual extracts are pinned in the [manual source registry](../sources/manual-2025-26.toml).

## Choose a question before adding amounts

| Question | Starting point | Accounting rule |
|---|---|---|
| How much did government receive and spend? | Office for National Statistics (ONS) central and local accounts | Sum signed amounts by flow. Receipts plus borrowing equals spending. |
| What is the consolidated total? | ONS sector accounts | Use the total row or the component rows. Sector receipts are implied. |
| How was spending distributed? | Treasury Country and Regional Analysis (CRA) | Aggregate by segment once. Join regional rows only to drill down. |
| What did departments report? | Departmental budget records (OSCAR) | Use mapped rows for departmental budgets. The raw workbook includes non-budget entries and transfers. |
| How do we compare with published controls? | Reconciliation, bridge, supplemented | Compare within the same budget and release. Exclude national totals from departmental sums. |
| Which taxes and benefits contributed? | HMRC cash and DWP benefits | Use tax rows and non-total benefits. They have different boundaries from the national accounts. |

A stock measures a balance at a point in time. A flow covers a period. Debt outstanding cannot be added to annual borrowing. Source dashes stay null. Values can be negative for offsetting income, reversals and transfers.

## Evidence and quality

The [dataset guide](datasets.md) explains how to query each report. For tables that mix types of evidence, check the basis and evidence fields on each row.

- **Observed** figures come directly from a publication.
- **Derived** figures come from calculations. For example, sector receipts equal spending less borrowing.
- **Reconstructed** figures combine records. Defence includes separately published operations.
- **Published aggregates** (`published_aggregate`) include the three intelligence amounts. They come directly from Treasury totals and cannot independently verify them.

An unresolved difference describes the comparison. It can occur with any type of evidence. Hypothetical scenarios stay outside the baseline accounts.

The build fails on missing controls, duplicate keys, failed accounting identities and out-of-bounds rounding differences. It reports legitimate differences between publications without forcing them to zero. Each independently rounded £m observation contributes up to £500,000 of tolerance. Benefits are rounded to pounds. Row counts are edition-specific safeguards.

## Approved mapping decisions

These classifications and assumptions were reviewed for the 2025–26 build:

- OSCAR `DEL ADMIN` and `DEL PROG` map to DEL, and `DEPT AME` to Departmental AME. `NON-BUDGET` and `NON-DEPT AME` remain outside departmental budgets. The three rows with economic code `n/a` remain `unknown economic budget`.
- Department mappings in `mappings/departments.csv` keep the PESA labels; `SR_COM` and `SR_LGV` combine under Housing, Communities and Local Government.
- Defence operations lines from MOD SOPS 1.1 and 1.2 enter as a reconstructed supplement, with line W negative and the dash on Z null. Single Intelligence Account amounts remain published aggregates.
- Unresolved departmental differences remain visible; no additional adjustments are introduced.
- Scotland reserve additions map Resource to Resource DEL and Capital and financial transactions to Capital DEL. The reserve stays outside the baseline; Scottish block grant offsets reclassify DEL and AME in equal and opposite amounts.
- The ONS quarterly capital series remain a labelled sensitivity outside the baseline, including the Welsh-submitted variant.
- Service comparisons use the CRA organisation mapping where an OSCAR organisation matches and the OSCAR department group otherwise; unmatched rows are retained.

## Reproduction and changes

1. The CLI verifies the source registry and the SHA-256 archive in `data/archive/`. This archive is local. The November ONS workbook is also tracked because its public URL changes. Network access is needed for uncached Treasury, HMRC, DWP and September ONS files.
2. Source-specific parsers under `src/public_finances/parsers/` read the workbooks. The manual MOD extract, capital and department mappings, and Scottish reserve extract live under `mappings/`; their source editions, URLs, checksums and references are recorded in `sources/manual-2025-26.toml`. The reserve comparison is built in `sql/reconciliation/scotland.sql`. See [research notes](research.md) for its source.
3. SQL transformations produce separate accounting views. Reconciliation scripts compare them against appropriate controls. Validation runs before reports are staged and replaced. The quality report shows remaining differences.
4. When updating an edition, preserve the old hashes and files. Check column names, periods, signs, units, totals and source references before changing expected counts or tests. Never accept a new checksum just to clear a failure.
