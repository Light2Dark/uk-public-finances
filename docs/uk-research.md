# UK public finances · 2025–26 research notes

The goal is to trace receipts and spending to the most detailed published lines while keeping totals reproducible. The pipeline currently covers departmental budgets. The wider public sector figures below are research findings from the named releases.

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

For receipts and borrowing, pin the November 2026 edition of [ONS Appendix A](https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance/datasets/publicsectorfinancesappendixatables110) before implementing the next checks. PSA1 and PSA6L imply £1,232.306bn receipts plus £130.691bn borrowing equals £1,362.997bn expenditure. PSA6D–F cover central government only. The live workbook changes monthly.
