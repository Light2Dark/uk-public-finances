# UK public finances · 2025–26 research notes

The goal is to trace receipts and spending to the most detailed published lines while keeping totals reproducible. The pipeline keeps national accounts, spending by function and departmental budgets separate.

## Where the reconciliation stands

Run `uv run finances run` and open `data/uk/2025-26/supplemented.csv`. A positive residual means reconstructed spending exceeds the November Treasury figure.

| National residual after supplements | Resource | Capital |
|---|---:|---:|
| Departmental expenditure limits (DEL) | +£450.766m | −£95.043m |
| Departmental annually managed expenditure (AME) | +£504.046m | +£170.418m |

- **Revisions.** Comparing November OSCAR with November Treasury figures resolves 14 departmental differences against July PESA, including Work and Pensions and Transport resource AME. See `bridge.csv`. Restricting OSCAR to confirmed entries resolves all four Welsh differences but worsens Education resource DEL. Keep that filter as a sensitivity check.
- **Defence and intelligence.** Adding MOD operations leaves Defence resource and capital DEL within £109,000 and £56,000 respectively. The reason for omission remains unverified. Intelligence contributes £5.759bn of Treasury aggregates with restricted underlying detail. These cannot independently validate the same totals. See the [source notes](../README.md#supplemented-november-comparison).

### Scottish block grants

Each of the five Scottish DEL allocation entries has an equal and opposite departmental AME entry in the same account. See `scotland_offsets.csv` for the workbook rows. Reclassifying the allocation changes both budgets and leaves their sum unchanged.

| £m above November Treasury figures | DEL | AME | Combined |
|---|---:|---:|---:|
| Resource | 312.375 | 7.991 | 320.366 |
| Capital | 71.045 | 167.188 | 238.233 |

[Scotland Reserve table 19](https://www.gov.scot/publications/fiscal-framework-outturn-report-2026/pages/10/) reports provisional additions of £312.0m resource, £42.1m capital and £4.0m financial transactions. Comparing additions with DEL leaves £0.375m and £24.945m respectively. This does not establish a common accounting boundary. No reserve amount is deducted. The next evidence needed is a breakdown of Treasury's combined controls against Scottish expenditure before the allocation offsets, including any revisions after the in-year returns.

## Moving from budgets to public spending

[July PESA](https://www.gov.uk/government/statistics/public-expenditure-statistical-analyses-2026) gives two routes from £1,246.848bn of departmental budgets.

- **Expenditure on services (£1,227.648bn).** Annex E removes transfers such as grants to councils and adds spending by the recipients. Chapter 5 breaks the result down by department and function. Its £407.270bn social protection total includes social care. Universal Credit sits under social exclusion. Use [DWP programme tables](https://www.gov.uk/government/publications/benefit-expenditure-and-caseload-tables-2026) as cross-checks to avoid counting benefits twice.
- **Total managed expenditure (£1,360.122bn).** Use Tables 1.1 and 1.13 together for other spending and national accounts adjustments. Applying these adjustments directly to prefiltered OSCAR records risks double counting.

Two pitfalls from the initial investigation matter for this next step.

1. OSCAR current expenditure of £1,080.375bn includes £179.556bn from local government. Comparing the central portion (£900.819bn) with ONS central current spending (£1,096.332bn) leaves £195.513bn. Setting aside ONS interest and depreciation leaves £54.251bn to investigate. This is a separate comparison from departmental DEL and AME.
2. The 6,898 OSCAR rows with `NA_AGGREGATE_LONG_NAME = 'n/a'` net to £331.239bn. They include devolved transfers, pension liabilities, revaluations and lending. Preserve them without treating the net amount as additional spending.

For receipts and borrowing, the pipeline uses a pinned extract of [ONS Appendix A](https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance/datasets/publicsectorfinancesappendixatables110). PSA1 and PSA6L imply £1,232.306bn receipts plus £130.691bn borrowing equals £1,362.997bn expenditure. PSA6D–F cover central government only. The live workbook changes monthly.

## Department boundaries and unallocated provision

Reversing £31.620m resource and £1.630m capital transfers from Cabinet Office against the net X086 central allocations brings all six departmental comparisons within £0.5m of November controls. Five previously differed. See `boundary_rows.csv` and `boundaries.csv`. Both budgets balance independently. The match supports a reporting boundary explanation, but does not establish the administrative cause. Do not combine with the confirmed-only scenario because some rows overlap.

[Budgeting guidance](https://www.gov.uk/government/publications/consolidated-budgeting-guidance-2025-to-2026/consolidated-budgeting-guidance-2025-26) describes voted DEL reserves. Scottish X075A523 is departmental AME. Its £785.775m cannot be removed by analogy. Excluding just goods and services and fixed investment would leave −£12.242m resource and +£30.613m capital. This is a sensitivity test only (`scotland_sensitivity.csv`).

The [monthly OSCAR returns](https://www.gov.uk/government/publications/oscar-annual-release-november-2026) changed materially from R12 to R13. Comparing R13 with annual outturn across 223 Scottish segment and economic budget combinations found no difference above £6,000. Revisit Scotland after final outturn, expected in [spring 2027](https://www.parliament.scot/-/media/files/committees/session-7/social-justice-housing-and-local-government-committee/correspondence/2026/publication-of-scotlands-economic-and-fiscal-forecasts--december-2026.pdf#page=32). Until then prioritise programme breakdowns over further speculative adjustments.

## Programme coverage and stopping point

November CRA is the preferred view for exploring spending by purpose. Its 20,864 rows give 2,428 segment codes (1,975 with nonzero net amounts). The sum is £1,231,973,883,000 against £1,231,974m in Chapter A table A.1a. Adding that table's £133,624m accounting adjustments gives £1,365,598m managed expenditure. Keep this release separate from July PESA and the later ONS statement. Even November Public Spending Statistics Table 10 splits the same managed total differently (£1,230,169m services and £135,429m adjustments).

The five CRA debt interest lines total £128.109bn. Health and education can be explored by organisation and programme. For an economic breakdown of NHS providers use OSCAR X0333012, which includes basic salaries, clinical purchases, pension costs and sales income. These are departmental accounting components. Do not apportion them to individual CRA services without a published mapping.

DWP's 30 nonzero benefit rows sum to within £2 of its published £310.600bn total after rounding to pounds. HMRC's 35 reported top-level cash amounts sum to £937.800bn against £937.797bn published at whole-million precision. Preserve both totals. HMRC cash receipts differ in timing and coverage from ONS accrual receipts.

This is sufficient for a national explorer. Larger gains now come from making alternative views navigable. Investigate trust, school or council accounts only for a specific local question. The outstanding reconciliation work is to explain release differences and identify reliable mappings between classifications.
