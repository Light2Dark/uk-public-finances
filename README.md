# Public finances

Reconstruct UK departmental budgets for 2025–26 from [OSCAR annual outturn](https://www.gov.uk/government/publications/oscar-annual-release-november-2026) and compare them with [PESA](https://www.gov.uk/government/statistics/public-expenditure-statistical-analyses-2026) Annex E and Table 1.1.
See [UK research notes](docs/uk-research.md) for reconciliation results, open questions and the next accounting checks.


## Run from the repository root

```sh
uv sync --locked
uv run finances run
```

Python 3.15 is pinned. The first run downloads four Treasury workbooks.
Use `uv run finances fetch` to verify or populate the cache separately.
The source registry pins URLs, publication months and SHA-256 hashes.
A changed file fails verification. Preserve the old cache before updating a release.
The local manifest records file sizes and save times. Raw and generated data stay out of Git.

## Inspect results

Open `data/uk/2025-26/reconciliation.csv` or query the Parquet files with DuckDB.

```sql
SELECT department, budget, difference_gbp, status
FROM 'data/uk/2025-26/reconciliation.parquet'
WHERE department <> 'Total for all departments'
ORDER BY abs(difference_gbp) DESC NULLS LAST;
```

- `oscar` preserves 91 source fields and the Excel row number. AMOUNT is in thousands of pounds.
- `classified` assigns each source row one treatment. Join on source_row to inspect the original record.
- `pesa` records Annex E cells and the corresponding Chapter 1 national control. The national control repeats across departments and must never be summed.
- `reconciliation` compares calculated minus official amounts in pounds. National totals and department details overlap. Exclude totals when aggregating departments.

## Accounting choices

The SQL combines DEL administration and programme spending and selects departmental AME separately. Resource and capital follow ECONOMIC_BUDGET_CODE. The spending review mapping combines SR_COM and SR_LGV under Housing, Communities and Local Government. Other AME and non-budget rows stay outside these four controls. Three rows lack a usable economic code and remain available for investigation.

PESA publishes whole millions. A difference up to £500,000 is flagged as within rounding tolerance. Dashes remain null. Missing counterparts never become zero. The Single Intelligence Account has no mapped OSCAR counterpart. November OSCAR and July PESA have different publication dates. A difference alone cannot establish a revision.

This first release covers departmental budgets only. It does not yet consolidate transfers, calculate total managed expenditure or ingest receipts.

## Verify

```sh
uv run ruff check
uv run ruff format --check
uv run pyrefly check
uv run pytest
```

Integration tests use the pinned workbooks and require network access on a cold cache.
They verify record conservation, published controls, rollups and missing data treatment.

## Comparing releases

`bridge.csv` joins the July baseline to [November Public Spending Statistics](https://www.gov.uk/government/statistics/public-spending-statistics-release-november-2026), budget tables 2–5. Both November releases cover 2025–26 but may have different data cutoffs. The source cells are recorded in the report and the individual observations in `november.parquet`.

For comparable rows, the July difference equals the published revision (November minus July) plus the remaining residual (OSCAR minus November). Allow £500,000 per independently rounded control, including both MHCLG resource rows. Exclude national totals when counting departments.

The confirmation check separately compares only Confirmed OSCAR entries. This is a sensitivity test. For example, omitting Submitted entries brings Welsh Government resource AME within rounding but moves Education resource DEL outside it. Do not choose a filter individually to force a match. No missing OSCAR amounts are imputed.

## Supplemented November comparison

`supplements.csv` records the source URL, line or cell, reason and signed GBP amount for each addition. `supplemented.csv` shows the original OSCAR figures alongside the combined amounts and November residuals. Both are also exported as Parquet. The original reconciliation and bridge remain unchanged.

- Defence operations were transcribed from [MOD SOPS 1.1 and 1.2](https://assets.publishing.service.gov.uk/media/6a5740ec2f6185941a9a650a/Ministry_of_Defence_annual_report_and_accounts_2025_to_2026.pdf#page=147) into `mod_operations_2025_26.csv` in £000. Line W offsets spending and the dash on Z remains null. The absence of operations labels and the resulting reconciliation support the mapping. The reason for omission is unverified.
- Single Intelligence Account figures come from November Treasury tables 2–4. They cannot independently validate those same controls. The [agencies’ statement, PDF page 13](https://assets.publishing.service.gov.uk/media/6accca28a57ddfe32196ab18/E03571176_Security_and_Intelligence_Agencies_Financial_Statement_2025-26_V01_ELAY__1__-_corrected2.pdf#page=13) explains the restriction on line detail.
- Scotland remains unchanged pending a full reconciliation. No confirmed-only filter is applied.

National totals already include each supplement once. Exclude them when summing departments. Recheck coverage before changing source releases because segment names alone cannot rule out overlap.

The [Scottish reconciliation](docs/uk-research.md#scottish-block-grants) produces `scotland.csv` and `scotland_offsets.csv` alongside the other reports. These diagnostics do not change the totals.
