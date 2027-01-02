# Dataset guide

## Where to start for 2025–26

[Build the datasets](../README.md#build-the-datasets) to create the reports in `data/uk/2025-26/`. Every report has a Parquet file. All except `oscar`, `classified`, `pesa` and `november` also have CSV files. Check `catalog.json` for units. Most reports use signed pounds, but raw OSCAR amounts use thousands of pounds.

| Question | Report | How to use it |
|---|---|---|
| How much came in, and how much did government borrow? | [Central, local and sector accounts](#receipts-and-spending) | Choose one scope. The public sector total already includes central and local government. |
| How closely do departments match Treasury totals? | [Reconciliation](#inspect-results), [bridge](#comparing-releases) and [supplemented](#supplemented-november-comparison) | Match the budget category. Use the bridge to separate July-to-November revisions from differences that remain in November. |
| Where did spending go? | `programme_summary` → `programmes` → `regional_spending` | Filter by function and subfunction, then use segment_code for the underlying country and regional estimates. Include non-identifiable rows for UK totals. |
| What did departments buy? | `programme_costs` | Departmental budget records (OSCAR) by segment, economic category and account. Include offsets. These codes have no assumed one-to-one link to CRA programmes. |
| Which benefits were paid? | `benefits` | [DWP Table 1a](https://www.gov.uk/government/publications/benefit-expenditure-and-caseload-tables-2026), nominal outturn. Exclude is_total. A zero for Child Benefit reflects DWP coverage. Rows starting "of which" are omitted; blank outturn rows remain present with null amounts. |
| What did HMRC collect? | `tax_cash` | [HMRC annual receipts](https://www.gov.uk/government/statistics/hmrc-tax-and-nics-receipts-for-the-uk). Sum level=tax only. Detail overlaps parents. The source's "Total Paid Over" column is not a tax receipt and is not exported. Blank amounts retain the source's [X] marker as null. |
| How was the deficit financed? | `financing` | ONS REC1 and REC2 reconcile borrowing to cash requirement. PSA8A_1 shows outstanding gross debt by instrument at year end. Exclude is_total and keep each category separate. |

The [Country and Regional Analysis (CRA) database](https://www.gov.uk/government/statistics/country-and-regional-analysis-2026) includes current and capital segments. Its national totals are in `cra_controls`. DWP, HMRC and OSCAR are separate cross-checks. Adding DWP benefits or OSCAR departmental costs to CRA would double count spending; HMRC cash receipts are a separate cash-basis revenue measure and must not be added to spending totals.

```sql
SELECT department, programme, sum(amount_gbp) AS gbp
FROM 'data/uk/2025-26/programmes.parquet'
WHERE cofog_function = '7. Health'
GROUP BY ALL ORDER BY gbp DESC LIMIT 15;
```

## Inspect results

To find the largest departmental differences against July Public Expenditure Statistical Analyses (PESA), open `reconciliation.csv` or run this DuckDB query.

```sql
SELECT department, budget, difference_gbp, status
FROM 'data/uk/2025-26/reconciliation.parquet'
WHERE department <> 'Total for all departments'
ORDER BY abs(difference_gbp) DESC NULLS LAST;
```

- `oscar` preserves 91 source fields and the Excel row number. AMOUNT is in thousands of pounds. Source columns that are blank in this edition remain present as null.
- `regional_spending` normalizes Treasury’s two Yorkshire-region spellings to `ENGLAND_Yorkshire and the Humber`.
- `spending_by_function` uses canonical function keys without PESA footnote markers; `label` preserves the published row label. The non-data "derived as:" row is omitted.
- `classified` assigns each source row one treatment. Join on source_row to inspect the original record.
- `pesa` records Annex E cells and the corresponding Chapter 1 national control. The national control repeats across departments and must never be summed.
- `reconciliation` compares calculated minus official amounts in pounds. National totals and department details overlap. Exclude totals when aggregating departments.
- In ONS-derived reports with a `series` column (`central_accounts`, `local_accounts`, `financing`), `series` is the dataset identifier code except on `REC1` and `REC2`, where the source row holds the transaction code (for example `-B.9g`, `F.4`).

## Accounting choices

Departmental expenditure limits (DEL) include administration and programme spending. The reports show departmental annually managed expenditure (AME) separately. Resource and capital follow ECONOMIC_BUDGET_CODE. The spending review mapping combines SR_COM and SR_LGV under Housing, Communities and Local Government. Other AME and non-budget rows stay outside these four controls. Three rows lack a usable economic code and remain available for investigation.

PESA publishes whole millions. A difference up to £500,000 is flagged as within rounding tolerance. Dashes remain null. Missing counterparts never become zero. The Single Intelligence Account has no mapped OSCAR counterpart. November OSCAR and July PESA have different publication dates. A difference alone cannot establish a revision.

## Receipts and spending

Start with these reports in `data/uk/2025-26/`. They are independent views. Never stack them into a single spending total.

- `central_accounts.csv` has 26 receipt lines, 23 expenditure lines and net borrowing. Sum signed GBP within each flow. These are accrual accounts including non-cash items. Borrowing finances the gap. It is not tax revenue.
- `local_accounts.csv` uses the ONS net presentation. Central grants appear as negative local spending. The £149.171bn current grant cancels when combining central and local figures. Do not add the sector totals again.
- `sector_accounts.csv` shows contributions to the consolidated public sector excluding public sector banks. Filter out `is_total` before summing sectors. Receipts are implied by spending less borrowing, not separately observed gross sector revenues.
- `spending_by_function.csv` uses July PESA Table 5.2. Sum only `level=function` for services, then add `adjustment` for total managed expenditure. Subfunctions sum £4m below the published services total at £1m source precision. Detail rows overlap their parents and sometimes cover multiple subfunctions.

The committed UK [ONS Appendix A](https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance/datasets/publicsectorfinancesappendixatables110) extract preserves November 2026 figures and series identifiers under the [Open Government Licence](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Each build verifies the [archived workbook](../sources/archive/ons-2026-11.xlsx) and regenerates the extract in a temporary directory. A difference from the tracked CSV stops publication. To explicitly regenerate the tracked file after reviewing the mappings, run `uv run python -m public_finances.parsers.ons` after fetching.

## Comparing releases

`bridge.csv` joins the July baseline to [November Public Spending Statistics](https://www.gov.uk/government/statistics/public-spending-statistics-release-november-2026), budget tables 2–5. Both November releases cover 2025–26 but may have different data cutoffs. The source cells are recorded in the report and the individual observations in `november.parquet`. The extract reads each table through its total row; post-total block grant memorandum rows and footnotes stay in the source workbook.

For comparable rows, the July difference equals the published revision (November minus July) plus the remaining residual (OSCAR minus November). Allow £500,000 per independently rounded control, including both MHCLG resource rows. Exclude national totals when counting departments.

The confirmation check separately compares only Confirmed OSCAR entries. This is a sensitivity test. For example, omitting Submitted entries brings Welsh Government resource AME within rounding but moves Education resource DEL outside it. Do not choose a filter individually to force a match. No missing OSCAR amounts are imputed.

## Supplemented November comparison

`supplements.csv` records the source URL, line or cell, reason and signed GBP amount for each addition. `supplemented.csv` shows the original OSCAR figures alongside the combined amounts and November residuals. Both are also exported as Parquet. The original reconciliation and bridge remain unchanged.

- Defence operations were transcribed from [MOD SOPS 1.1 and 1.2](https://assets.publishing.service.gov.uk/media/6a5740ec2f6185941a9a650a/Ministry_of_Defence_annual_report_and_accounts_2025_to_2026.pdf#page=147) into `mappings/mod_operations_2025_26.csv` in £000. Line W offsets spending and the dash on Z remains null. The absence of operations labels and the resulting reconciliation support the mapping. The reason for omission is unverified.
- Single Intelligence Account figures come from November Treasury tables 2–4. They cannot independently validate those same controls. The [agencies’ statement, PDF page 13](https://assets.publishing.service.gov.uk/media/6accca28a57ddfe32196ab18/E03571176_Security_and_Intelligence_Agencies_Financial_Statement_2025-26_V01_ELAY__1__-_corrected2.pdf#page=13) explains the restriction on line detail.
- Scotland remains unchanged pending a full reconciliation. No confirmed-only filter is applied.

National totals already include each supplement once. Exclude them when summing departments. Recheck coverage before changing source releases because segment names alone cannot rule out overlap.

The [Scottish reconciliation](research.md#scottish-block-grants) produces `scotland.csv` and `scotland_offsets.csv`. The [boundary checks](../sql/reconciliation/boundaries.sql) also produce `scotland_sensitivity.csv`. The [department boundary scenario](research.md#department-boundaries-and-unallocated-provision) produces `boundary_rows.csv` and `boundaries.csv`. These diagnostics do not change the totals.

## Service comparison exports

Use `service_comparison.csv` to compare OSCAR total expenditure on services (TES) with CRA programmes. Group by department and spending_function, or spending_function and spending_type. The signed difference is OSCAR less CRA. A blank source amount means no matching record. Only difference_gbp treats missing amounts as zero. confirmed_gbp is an alternative subtotal within oscar_gbp. Programme lists show source labels and do not define a one-to-one crosswalk. Department uses the CRA organisation mapping where available and the OSCAR group otherwise.

Use `service_economics.csv` for departmental spending by economic category. Filter by organisation, function or spending type. Only OSCAR provides economic categories. Both exports use the same department mapping.

Aggregate both exports to their shared dimensions before joining them. Adding the two reports together would double count spending.
