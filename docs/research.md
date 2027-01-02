# UK public finances · 2025–26 research notes

The goal is to trace receipts and spending to the most detailed published lines while keeping totals reproducible. The pipeline keeps national accounts, spending by function and departmental budgets separate.

The reconstructed departmental budgets exceed the four published November Treasury total rows by **£1.030187 billion net** after supplements. Summing the 87 comparable departmental control residuals instead gives **£1.029187 billion**; the **£1 million** difference reflects published total rows not equalling the sum of rounded departmental rows. Differences in opposite directions partly cancel. The table below separates the four budgets.

- [Department boundaries](#department-boundaries-and-unallocated-provision) and [programme coverage](#programme-coverage-and-stopping-point)
- [Spending classifications](#connecting-function-and-economic-category) and [explorer checks](#explorer-accuracy-checks)
- [Publication revisions](#release-comparisons-for-202526) and the [current capital calculation](#revised-capital-comparison-and-coverage-sensitivity)
- [Service comparisons](#service-comparison-results), [five-year adjustments](#five-year-service-adjustments) and [reproducing external checks](#reproducing-external-checks)

## Where the reconciliation stands

Run `uv run finances run` and open `data/uk/2025-26/supplemented.csv`. A positive residual means reconstructed spending exceeds the November Treasury figure.

| National residual after supplements | Resource | Capital |
|---|---:|---:|
| Departmental expenditure limits (DEL) | +£450.766m | −£95.043m |
| Departmental annually managed expenditure (AME) | +£504.046m | +£170.418m |

The table uses the four published total-row controls. Summing the 87 comparable department controls gives Capital DEL −£94.043m, Capital departmental AME +£169.418m, Resource DEL +£451.766m and Resource departmental AME +£502.046m: +£1.029187bn net. The £1m difference is within the combined rounding bounds of the departmental rows.

- **Revisions.** Comparing November OSCAR with November Treasury figures resolves 14 departmental differences against July PESA, including Work and Pensions and Transport resource AME. See `bridge.csv`. Restricting OSCAR to confirmed entries resolves all four Welsh differences but worsens Education resource DEL. Keep that filter as a sensitivity check.
- **Defence and intelligence.** Adding MOD operations leaves Defence resource and capital DEL within £109,000 and £56,000 respectively. The reason for omission remains unverified. Intelligence contributes £5.759bn of Treasury aggregates with restricted underlying detail. These cannot independently validate the same totals. See the [source notes](datasets.md#supplemented-november-comparison).

### Scottish block grants

Each of the five Scottish DEL allocation entries has an equal and opposite departmental AME entry in the same account. See `scotland_offsets.csv` for the workbook rows. Reclassifying the allocation changes both budgets and leaves their sum unchanged.

| £m above November Treasury figures | DEL | AME | Combined |
|---|---:|---:|---:|
| Resource | 312.375 | 7.991 | 320.366 |
| Capital | 71.045 | 167.188 | 238.233 |

[Scotland Reserve table 19](https://www.gov.scot/publications/fiscal-framework-outturn-report-2026/pages/10/) reports provisional additions of £312.0m resource, £42.1m capital and £4.0m financial transactions. Comparing resource DEL with resource additions leaves £0.375m; comparing capital DEL with the combined £46.1m capital and financial-transactions additions leaves £24.945m. This does not establish a common accounting boundary. No reserve amount is deducted. The next evidence needed is a breakdown of Treasury's combined controls against Scottish expenditure before the allocation offsets, including any revisions after the in-year returns.

## Moving from budgets to public spending

[July PESA](https://www.gov.uk/government/statistics/public-expenditure-statistical-analyses-2026) gives two routes from £1,246.848bn of departmental budgets.

- **Expenditure on services (£1,227.648bn).** Annex E removes transfers such as grants to councils and adds spending by the recipients. Chapter 5 breaks the result down by department and function. Its £407.270bn social protection total includes social care. Universal Credit sits under social exclusion. Use [DWP programme tables](https://www.gov.uk/government/publications/benefit-expenditure-and-caseload-tables-2026) as cross-checks to avoid counting benefits twice.
- **Total managed expenditure (£1,360.122bn).** Use Tables 1.1 and 1.13 together for other spending and national accounts adjustments. Applying these adjustments directly to prefiltered OSCAR records risks double counting.

Two pitfalls from the initial investigation matter for this next step.

1. OSCAR current expenditure of £1,080.375bn includes £179.556bn from local government. Comparing the central portion (£900.819bn) with ONS central current spending (£1,096.332bn) leaves £195.513bn. Setting aside ONS interest and depreciation leaves £54.251bn to investigate. This is a separate comparison from departmental DEL and AME.
2. The 6,898 OSCAR rows with `NA_AGGREGATE_LONG_NAME = 'n/a'` net to £331.239bn. They include devolved transfers, pension liabilities, revaluations and lending. Preserve them without treating the net amount as additional spending.

For receipts and borrowing, the pipeline uses a pinned extract of [ONS Appendix A](https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance/datasets/publicsectorfinancesappendixatables110). PSA1 and PSA6L imply £1,232.306bn receipts plus £130.691bn borrowing equals £1,362.997bn expenditure. PSA6D–F cover central government only. The live workbook changes monthly; on 2 January 2027 it matched the registry's recorded SHA-256 (see [Reproducing external checks](#reproducing-external-checks)).

## Department boundaries and unallocated provision

Reversing £31.620m resource and £1.630m capital transfers from Cabinet Office against the net X086 central allocations brings all six departmental comparisons within £0.5m of November controls. Five previously differed. See `boundary_rows.csv` and `boundaries.csv`. Both budgets balance independently. The match supports a reporting boundary explanation, but does not establish the administrative cause. Do not combine with the confirmed-only scenario because some rows overlap.

[Budgeting guidance](https://www.gov.uk/government/publications/consolidated-budgeting-guidance-2025-to-2026/consolidated-budgeting-guidance-2025-26) describes voted DEL reserves. Scottish X075A523 is departmental AME. Its £785.775m cannot be removed by analogy. Excluding just goods and services and fixed investment would leave −£12.242m resource and +£30.613m capital. This is a sensitivity test only (`scotland_sensitivity.csv`).

The [monthly OSCAR returns](https://www.gov.uk/government/publications/oscar-annual-release-november-2026) changed materially from R12 to R13. Summing SCT075 months P01–P12 by `(SEGMENT_L4_CODE, ECONOMIC_BUDGET_CODE)` and comparing with annual outturn, R12 differs on 195 of 241 combinations by up to £191,107,000 (net −£39,172,000), while R13 differs on 18 of 239 by at most £6,000 (net −£1,000); 221 of 239 R13 combinations match exactly. See [Reproducing external checks](#reproducing-external-checks). Revisit Scotland after final outturn, expected in [spring 2027](https://www.parliament.scot/-/media/files/committees/session-7/social-justice-housing-and-local-government-committee/correspondence/2026/publication-of-scotlands-economic-and-fiscal-forecasts--december-2026.pdf#page=32). Until then prioritise programme breakdowns over further speculative adjustments.

## Programme coverage and stopping point

November CRA is the preferred view for exploring spending by purpose. Its 20,864 rows give 2,428 segment codes (1,975 with nonzero net amounts). The sum is £1,231,973,883,000 against £1,231,974m in Chapter A table A.1a. Adding that table's £133,624m accounting adjustments gives £1,365,598m managed expenditure. Keep this release separate from July PESA and the later ONS statement. Even November Public Spending Statistics Table 10 splits the same managed total differently (£1,230,169m services and £135,429m adjustments).

The five CRA debt interest lines total £128.109bn. Health and education can be explored by organisation and programme. For an economic breakdown of NHS providers use OSCAR X0333012, which includes basic salaries, clinical purchases, pension costs and sales income. These are departmental accounting components. Do not apportion them to individual CRA services without a published mapping.

DWP's 30 nonzero benefit rows sum to within £2 of its published £310.600bn total after rounding to pounds. HMRC's 35 reported top-level cash amounts sum to £937.800bn against £937.797bn published at whole-million precision. Preserve both totals. HMRC cash receipts differ in timing and coverage from ONS accrual receipts.

This is sufficient for a national explorer. Larger gains now come from making alternative views navigable. Investigate trust, school or council accounts only for a specific local question. The outstanding reconciliation work is to explain release differences and identify reliable mappings between classifications.

## Connecting function and economic category

Use the classification that answers the question. For 2025–26, [Treasury CRA](../sources/2025-26.toml) gives a whole-public-sector function → subfunction → programme view of expenditure on services. Keep accounting adjustments outside the functions. Debt interest is already inside general public services. Subtract it from that parent if showing it separately. Keep signed offsets, including EU transactions.

[July PESA chapter 5](https://www.gov.uk/government/statistics/public-expenditure-statistical-analyses-2026) directly cross-tabulates function with current and capital spending (5.4) and gross current and capital procurement (5.5 and 5.6). Across the ten functions the procurement controls are £344.254bn current and £117.018bn capital. The ten displayed functions sum to £344.253bn and £117.019bn, each £1m from its control at published precision. Health has £136.163bn and £14.234bn respectively. These are gross measures. Defence capital procurement (£23.873bn) exceeds net capital spending (£23.391bn). A positive-only breakdown of the net figure would misrepresent it. Use the July controls for this view.

[ONS central government ESA Table 11](https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicspending/datasets/esatable11annualexpenditureofcentralgovernment) directly cross-tabulates COFOG and national accounts transactions, including D1 compensation. In the edition checked on 2 January 2027 (published 23 April 2026), the latest sheet covers calendar 2024. Use it for historical comparisons only. Applying its proportions to financial year 2025–26 would introduce estimates. See [Reproducing external checks](#reproducing-external-checks).

For an observed 2025–26 breakdown, group raw OSCAR rows by COFOG_L0_LONG_NAME and ESA_CODE or PESA_ECONOMIC_GROUP_CODE. Retain the organisation type, counterparty sector, accounting boundary and unmatched codes. For example, agency staff (£4.575bn) sit in departmental PAY but ESA-P2 intermediate consumption. Use ESA-D11 plus ESA-D121 for compensation. Do not join OSCAR X segments to CRA S programmes by amount or similar names. These records are accounting aggregates, not individual payments.

### Central government comparison with November Table 8

This is a diagnostic comparison, not a balancing entry. Use the mapped departmental rows from [classify.sql](../sql/transformations/classify.sql), without the TES filter. Restrict ORGANISATION_TYPE_LONG_NAME to CENTRAL GOVERNMENT and SECTOR_CODE to CG. Sum signed amounts by PSAT_CODE. Add the central government adjustments from [November Public Spending Statistics](https://www.gov.uk/government/statistics/public-spending-statistics-release-november-2026), budget Table 8, column F. Compare with the signed series in central_accounts.csv. All amounts below are £bn. Residual = OSCAR + adjustment − ONS.

| PSAT group | ONS series | OSCAR | Table 8 cell | Adjustment | ONS | Residual |
|---|---|---:|---|---:|---:|---:|
| CEGS (consumption) | NMBG − MUT5 + MF76 + NSRN | 395.477 | b F7 | 66.5 | 462.222 | −0.245 |
| Net social benefits | QYRJ + NZGO + MF77 − MF6Q | 325.610 | b F14 | 0.7 | 326.394 | −0.084 |
| Current grants abroad | NMDZ − NMDL | 8.307 | b F17 | −1.0 | 7.331 | −0.024 |
| Other current grants | NMFC | 18.167 | b F21 | 5.1 | 23.300 | −0.033 |
| Subsidies | NMCD | 14.839 | b F27 | 16.5 | 31.076 | +0.263 |
| GDFCF + inventories | MS5Z | 75.912 | c F33 | 0.4 | 78.425 | −2.113 |
| Capital grants to and from the private sector | ANNI − ANNN | 27.277 | c F37 | 8.8 | 35.159 | +0.918 |

The seven ONS groups total £963.907bn of £1,249.185bn. On unrounded inputs the sum of absolute group differences falls from £100.271bn to £3.678bn (net −£1.318bn). Including non-budget rows as in the earlier ESA comparison gives £4.972bn absolute after adjustments. The mapped scope is appropriate for testing a budget bridge. Neither variant includes an allocation of missing defence and intelligence budgets. Interest, transfers within the public sector and other lines outside these groups remain separate. Table 8 rounds to £0.1bn, so residuals below £50m can arise from rounding alone.

Table 8(b) F7 includes VAT refunds (£15.7bn), capital consumption (£38.2bn), Network Rail (£1.0bn) and other adjustments (£11.6bn). It does not split the adjustment across staff costs, purchases, output and depreciation by function. F27 includes £10.9bn for Renewable Obligation Certificates. Table 8(c) F37 includes £8.1bn of student loan adjustments. F33 addresses fixed capital formation alone. Inventories are included in the OSCAR comparator because MS5Z covers gross formation. Table 8(a) and the first part of 8(c) also replace or remove budget items. Do not add all Table 8 rows to ESA-filtered records, apply the parent and its components twice, or allocate the remaining gaps proportionately.

### Testing OSCAR against CRA by function

Use all OSCAR rows with TES_CODE in ('TES CURRENT', 'TES CAPITAL'), including non-budget organisations. This gives £1,094.052291bn. Adding CRA debt interest (£128.109bn), SIA (£4.942237bn) and operations and peacekeeping (£3.958797bn) gives £1,231.062325bn. Against CRA programme rows the net difference is −£0.911558bn. Absolute differences sum to £13.497bn by function including unknowns and EU transactions, or £17.960bn by organisation and function. Compare ORGANISATION_CODE to the first component of CRA segment_code. Matching totals can conceal different programmes.

- English local authorities (ELA101) account for £3.751bn less education and £2.505bn less social protection in OSCAR. OSCAR local government current and capital totals for education, social protection and public order each agree with July PESA 5.1a/b to £1m precision. This supports a release difference but does not identify each revision.
- Home Office public order exceeds CRA by £3.191320bn. Visa income row 29204 is −£3.191318bn, classified ESA-D29 and outside TES. Electricity Settlements Company exceeds CRA by £1.611693bn, exactly the net of OSCAR purchases 10607 and 24521. Both are candidate explanations only. Keep the source classifications.
- DWP Universal Credit gives £80.015731bn on TES rows X032A171 and X032A189 versus £79.335550bn in CRA S032A086 and £80.408301bn in DWP Table 1a. Report the source with the figure.
- Adding CRA EU transactions (−£0.166171bn), including the visa receipt and excluding the two purchases would reduce absolute function differences to £8.855bn but worsen the net to −£5.881bn. Replacing ELA101 with CRA as well gives £2.987bn absolute and −£0.738bn net. This reuses the target data and cannot validate the reconstruction independently. None of these scenarios changes the baseline.

The CRA State Pension segment `S032A044` totals £146,005.027m, £149.415m below DWP Table 1a's State Pension outturn of £146,154.442m and £61.186m above the OSCAR TES rows (`X032A090`, `X032A210`, `X032A211`, £145,943.841m). CRA starts from the OSCAR data used in July PESA and adds departmental revisions on an accruals basis; DWP Table 1a uses a Resource Accounting and Budgeting basis and treats non-contributory State Pension and Christmas Bonus separately. CRA minus DWP differences vary in sign and size across 2021–22 to 2025–26 (−£541m, −£744m, +£53m, +£1,087m and −£149m), so report each source's figure rather than forcing a reconciliation.

## Explorer accuracy checks

The browser export uses the registered November TES workbook for Table 10. Its thirteen signed spending components total £1,230.168bn, £1m below the published services figure. The CRA programme shortfall is £117,000. Keep each difference visible before adding the corresponding accounting adjustments. The £2.601bn release difference then applies once to either Treasury presentation. Sector contributions already use ONS totals.

The snapshot test rebuilds the browser inputs from the pipeline and compares them with the shipped files. Chapter A tables A.5–A.14 provide a separate check on the nine English regions, three devolved nations, outside UK, non-identifiable amounts and national totals for each of ten functions. All 150 comparisons are within £500,000 of the published whole-million amounts. This is internal consistency with Treasury publications, not an audit of the underlying transactions.

Mapped OSCAR budgets include 212 submitted records netting £488.188m alongside confirmed records. The signed amount remains in the budget view. Comparisons omit zero source rows and distinguish an absent combination from a zero net sum of nonzero rows. For statement CSVs, aggregate by Flow first. Receipts plus borrowing equals expenditure. Adding both sides counts the same total twice.

## Release comparisons for 2025–26

[ONS Appendix A, September edition](https://www.ons.gov.uk/file?uri=/economy/governmentpublicsectorandtaxes/publicsectorfinance/datasets/publicsectorfinancesappendixatables110/current/previous/v145/publicsectorfinancessummarytablesappendixafinal.xlsx) was published on 21 October 2026. PSA6L H63 matches Treasury A.1a F30 at £1,365.598bn. In the November edition published on 22 December the same year totals £1,362.997bn. Subtracting the earlier PSA6L row 63 from the later one gives central government −£883m (B), local government −£1,143m (C), public corporations −£846m (E), funded pension schemes +£271m (F) and Bank of England £0 (G). These explain the entire −£2,601m change by sector. They do not identify which programmes changed.

For the seven central government groups, holding OSCAR and Table 8 constant, the sum of absolute differences falls from £3,678.066m to £2,936.066m when using September. The signed sum (ONS less adjusted budgets) rises from £1,317.858m to £2,199.858m. The largest change is private capital grants, from −£917.572m to −£57.572m. Matching the national total does not prove a common cut-off for each line. These seven groups overlap with the public sector accounts and their differences must never be added to the release change.

### Capital formation (historical mixed-budget calculation)

The December [ONS public sector finances time series](https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance/datasets/publicsectorfinances) split MS5Z exactly in every quarter. Sum unadjusted current prices in £m for 2025 Q2 through 2026 Q1. The table below includes resource disposal entries and is superseded by the corrected capital-only calculation in [the revised comparison](#revised-capital-comparison-and-coverage-sensitivity).

| Component | Q2 | Q3 | Q4 | Q1 | ONS | Mapped OSCAR | Table 8(c) | ONS less adjusted OSCAR |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| ANPI fixed formation and K2 | 14,119 | 15,431 | 19,533 | 29,358 | 78,441 | 74,764.007 | 400 | +3,276.993 |
| ANMY inventories and valuables | −9 | 2 | −24 | 15 | −16 | 699.232 | 0 | −715.232 |
| MS5Z | 14,110 | 15,433 | 19,509 | 29,373 | 78,425 | 75,463.239 | 400 | +2,561.761 |

PSA6F note 50 includes valuables. OSCAR uses GDFCF and INVENTORIES here, with no separate valuables line. F33 applies only to fixed investment. The offset locates the discrepancy but cannot establish that inventory records are erroneous. The [UK Economic Accounts](https://www.ons.gov.uk/economy/grossdomesticproductgdp/datasets/unitedkingdomeconomicaccounts) (release of 22 December 2026) give NMER £78,200m (NMES £78,002m, NMFE £135m, NPPD £63m) across 2025 Q2 to 2026 Q1. Adding NMFG £91m still leaves £134m against MS5Z. Do not mix those series with the public finance components or apply K2 again. See [Reproducing external checks](#reproducing-external-checks).

### Scottish outturn

The [Scottish consolidated accounts](https://www.gov.scot/publications/scottish-government-consolidated-accounts-year-ended-31-march-2026/) report underspends of £350m resource and £241m capital on page 13 (operating budget £61,156m; capital budget £3,024m). These compare expenditure with authorised budgets inside the consolidation boundary. The provisional reserve calculation covers a different set of bodies and excludes AME and ring-fenced non-cash items. Neither measure reconciles OSCAR with Treasury controls. The combined differences remain £320.366m resource and £238.233m capital. The £25m opposite entries in X075A501 and X075A400 (rows 13409 and 13291) involve a non-budget reserve and do not justify reducing DEL. A matching breakdown by budget boundary is still needed. See [Reproducing external checks](#reproducing-external-checks).

### Revised capital comparison and coverage sensitivity

This supersedes the mixed-budget MS5Z calculation above. Restrict GDFCF and INVENTORIES to mapped central government capital DEL and departmental capital AME. The excluded resource entries are disposal profits and losses totalling −£449.251m. F33 already includes F34 for resource disposal results. Do not apply F34 again. The corrected £75,912.490m base includes £699.232m of ESA-P52 and £26.852m of ESA-P53A (inside GDFCF). Adding F33 leaves ONS £2,112.510m higher. The seven absolute differences now sum to £2,936.066m for September and £3,678.066m for November.

The separate December publication scenario uses MOD SOPS 1.2 X–Z (£1,916.655m), Treasury Table 4 F13 (£1,675m), Table 8(c) F33 (+£400m) and ANMY (−£16m). The quarterly extract in mappings/ons_capital_2025_26.csv comes from the 22 December 2026 PUSF release in £m. ANPI plus ANMY must equal MS5Z each quarter and the annual sum must match the workbook.

The scenario removes the mapped budget inventories and valuables actually included in the base: £699.232m of ESA-P52 plus £26.852m of ESA-P53A, totalling £726.084m. Table 8(c) F10 reports −£1,200m for budget inventories and valuables, which exceeds those mapped items by £473.916m. Applying F10 to this central-government base would over-remove £473.916m, so the scenario removes the mapped amount instead. Full supplement eligibility remains an assumption. The estimate exceeds ONS by £737.061m. F33 is rounded to £100m; exact arithmetic does not imply precision in the underlying estimates.

The following checks hold the published adjustments and supplements constant. Signs are ONS less estimate. Excluding Welsh submitted rows also removes the −£3.029m submitted inventory from the base, so the removal step changes to −£729.113m and the sensitivity moves by £81.302m.

| Sensitivity | Residual £m |
|---|---:|
| Full coverage assumption | −737.061 |
| Exclude Welsh submitted final outturn capital rows only | −655.759 |
| Exclude Scottish X075A523 fixed investment only | −529.441 |
| Exclude both | −448.139 |

Welsh submitted FINAL OUTTURN capital includes £81.302m GDFCF and −£3.029m inventories. Excluding all Welsh submitted entries leaves the Welsh capital DEL control £0.168m high and also moves the September private capital grants residual from −£57.572m to −£3.678m and subsidies from −£310.532m to +£30.468m. These are cross-checks on release timing. The inventory removal may itself depend on which returns were used. No publication cut-off has been established.

Scottish OSCAR row 1473 is a confirmed IN-YEAR RETURN for £207.620m coded TES CAPITAL and ESA-P511CA (existing buildings), despite its unallocated provision label. Removing it would also reduce the combined Scottish capital gap to £30.613m. No evidence establishes that it was cancelled or excluded from national accounts. Neither sensitivity changes the shipped totals. The near match cannot validate both exclusions.

### Testing the Welsh and Scottish exclusions against Treasury services

Compare the [November OSCAR release](https://www.gov.uk/government/publications/oscar-annual-release-november-2026) with [CRA 2026](https://www.gov.uk/government/statistics/country-and-regional-analysis-2026) at organisation, spending type and subfunction. Match ORGANISATION_CODE to the first segment_code component, SUB_FUNCTION_CODE to the last, and TES CURRENT/CAPITAL to TES_CUR/CAP. Segment numbers alone are not interchangeable across releases.

For WAG090, restrict to subfunction and spending type pairs where submitted records change the net amount. All 36 have CRA counterparts. Including submissions matches 14 of 19 current and 15 of 17 capital amounts exactly, compared with zero in either group using confirmed rows alone. Absolute differences fall from £311.177m to £39.868m current and £153.117m to £11.782m capital. Rail (SUB040504) alone changes from −£3.004m capital to the published £132.719m. Conversely, excluding submitted final outturn leaves all four Welsh November budget controls within £0.25m. The OSCAR effective dates are blank for these entries. This supports testing a different budget perimeter without inferring a universal status rule or a specific cut-off.

For SCT075, CRA capital totals £4,900.469m including £796.655m of public corporations. Compare only the £4,103.814m central government amount with £4,339.648m OSCAR TES CAPITAL. SUBUN0100 has no CRA match. Omitting its £207.620m reduces the excess to £28.214m. This strengthens the sensitivity case, but CRA may redistribute unallocated expenditure and its spending on services differs from ONS formation. Neither check proves exclusion from MS5Z.

The About page offers independent tests across all seven groups and the separate capital estimate. Both start off. The Welsh filter uses department, Submitted status and FINAL OUTTURN type. The Scottish test is limited to X075A523 capital departmental AME GDFCF. Source records, Sankey flows and Treasury adjustments remain unchanged.

## Current spending and publication rules

[OSCAR reporting guidance](https://www.gov.uk/government/publications/oscar-guidance-for-budgeting-plans-and-outturn/how-to-analyse-budgeting-data-and-download-reports) describes separate confirmed and confirmed-plus-submitted views. Submitted adjustments await spending team confirmation. The guidance discusses Estimates reports and does not specify a universal November outturn filter. [CRA methodology](https://www.gov.uk/government/statistics/country-and-regional-analysis-2026/country-and-regional-analysis-2026-explanatory-notes-including-significant-methodological-updates-and-data-revisions) confirms July PESA as the starting point, with departmental, debt interest and local revisions. It uses the pre-July reorganisation structure. A shared publication date does not imply identical inputs. No finer public Table 8 control or record-level freeze date was established.

For September ONS PSA6E_1 C63:F63 the following is a diagnostic comparison in £m. It pairs broad economic concepts and does not allocate the Treasury adjustment.

| Component | Mapped OSCAR CEGS | ONS | ONS less OSCAR |
|---|---:|---:|---:|
| Staff (D11 and D121) | 224,663.382 | 229,369 | 4,705.618 |
| Output (P11 and P131) | −41,205.503 | −35,445 | 5,760.503 |
| Purchases (P2) | 212,018.671 | 223,975 | 11,956.329 |
| Depreciation (outside selected CEGS codes) | — | 44,455 | 44,455 |
| Total | 395,476.550 | 462,354 | 66,877.450 |

F7 covers £66,500m including £15,700m VAT refunds, £38,200m capital consumption, £1,000m Network Rail and £11,600m other. F10 is an adjustment, not the ONS depreciation level. Table 8(a) also removes budget capital consumption. Adding the gross ONS amount or all missing operations and intelligence resource budgets would mix bases. The £377.450m remains unresolved. Excluding Welsh submitted entries reduces it to £282.173m. Dropping Scotland’s £332.608m resource provision instead would increase it to £710.058m.

The £341m Welsh subsidy submission is rail transport X090A071. Removing it moves the September subsidy gap to +£30.468m, but the CRA rail total matches including submissions. September benefits, grants abroad and other grants are within the £50m rounding interval for a single Table 8 control. Private capital grants exceed that interval by £7.572m before the Welsh test. The £213.491m resource entries in private capital grants have no identified matching disposal adjustment like F34. Retain them. Rounding compatibility is not proof of reconciliation.

## Service comparison results

Unadjusted inputs produce 1,187 organisation, function, subfunction and spending type combinations. 1,028 appear on both sides, 644 match at a non-zero amount and eight match at zero. 125 occur only in CRA and 34 only in OSCAR. The raw £137.921592bn CRA excess includes the major coverage omissions discussed above. Do not add these discrepancies to the central government residuals.

At department and function level, 178 groups have £154.663906bn of absolute differences before supplements. English local government education accounts for −£3,750.547m and social protection −£2,505.027m (OSCAR less CRA). Across all organisations education current spending differs by −£3,590.211m. At HOF034 SUB030101 TES_CUR the excess is exactly £3,191.318m, matching the magnitude of excluded visa income. ESC066 SUB040300 TES_CUR differs by £1,611.693m, matching the purchases above. Neither equality establishes a reclassification. Programme names are shown side by side because a common organisation and subfunction can contain different programme boundaries.

## Five-year service adjustments

Run `uv run finances fetch` then `uv run python -m public_finances.service_history` to rebuild the comparison from the November 2026 OSCAR and CRA workbooks. This uses revised history from one release, not five contemporaneous vintages. The About page lists the contributing rows, signed changes and workbook links. OSCAR less CRA is positive when OSCAR is higher. No adjustments feed the Sankey or the seven-group national accounts comparison.

| Year | Electricity gap £m | Remaining £m | Immigration gap £m | Remaining £m |
|---|---:|---:|---:|---:|
| 2021–22 | 859.950 | 3.785 | 2,643.291 | 0 |
| 2022–23 | 683.804 | 3.289 | 0 | 0 |
| 2023–24 | 1,030.679 | 6.015 | 3,918.743 | 20.721 |
| 2024–25 | 1,247.614 | 1.202 | 4,778.947 | 0 |
| 2025–26 | 1,611.693 | 0 | 3,191.318 | 0 |

ESC066 SUB040300 removes the signed net of X066A099 ESA-P2 other purchases. Other P2 purchases left in OSCAR total £3.785m, £5.244m, £6.015m, £4.400m and £4.632m respectively. Only the last matches CRA exactly. Removing all purchases would overcorrect years where CRA shows spending.

HOF034 SUB030101 adds selected X034A149 income excluded from current services. Use P131 in 2021–22, no change in 2022–23, D59 and D61R in the next two years and D29 row 29204 only in 2025–26. Another D29 entry on row 19771 would overcorrect by £26.258m. No single 2023–24 record in this subfunction matches the remaining £20.721m in magnitude. The [ONS classification](https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance/bulletins/publicsectorfinances/august2020) distinguishes compulsory taxes, premium service fees and health contributions. It does not document these specific CRA adjustments.

Across the ten observations the absolute gap falls from £19,966.039m to £35.012m. Treat these as retrospective comparisons. Revisit when a fresh release or direct Treasury reconciliation is available.

## Reproducing external checks

The external research sources used in these notes are pinned separately from the build sources in [sources/research-2025-26.toml](../sources/research-2025-26.toml). The registry records the exact URL, filename, byte count, SHA-256 checksum and retrieval date for each file. From the repository root:

```sh
uv sync --locked
uv run finances fetch
uv run python -m public_finances.research
```

The command downloads missing files into `data/research/`, verifies every pinned checksum, and checks the research claims against the raw inputs. It does not change any build output. The checks are:

- **Monthly OSCAR R12 and R13** (`MFO_R12_25-26.xlsx`, `MFO_R13_25-26.xlsx`): filter `ORGANISATION_CODE = SCT075`, sum `AMOUNT` (thousands of pounds) by `(SEGMENT_L4_CODE, ECONOMIC_BUDGET_CODE)` across all monthly rows, and compare with the annual `P00` outturn workbook. R12 differs on 195 of 241 combinations by up to £191,107,000 (net −£39,172,000); R13 differs on 18 of 239 by at most £6,000 (net −£1,000), with 221 exact matches.
- **Scottish consolidated accounts** (`scottish-government-consolidated-accounts-2025-26.pdf`): page 13 reports an operating budget of £61,156m, a capital budget of £3,024m, an underspend of £350m against the resource budget and an underspend of £241m against the capital budget. The £591m total underspend equals the sum of the two. If the server returns an empty HTTP 202 response, open the registry URL in a browser and save the PDF under the listed filename in `data/research/`. Rerun the command to verify the file size and checksum before extraction.
- **UK Economic Accounts** (`ukea.csv`, release date 22 December 2026): the `CDID` columns NMER, NMES, NMFE, NPPD and NMFG summed over `2025 Q2` to `2026 Q1` equal £78,200m, £78,002m, £135m, £63m and £91m respectively. NMER equals NMES + NMFE + NPPD, and adding NMFG leaves a £134m residual against MS5Z (£78,425m) in [ons_2025_26.csv](../ons_2025_26.csv).
- **ONS ESA Table 11** (`esatable11centralgovernment.xlsx`, published 23 April 2026): the workbook contains calendar-year sheets 1995 to 2024, and the 2024 sheet is labelled as calendar-year data. This is the edition checked on 2 January 2027; the "latest" claim is point-in-time.
- **Live ONS workbook** (optional): `uv run python -m public_finances.research --live` downloads the URL in [sources/2025-26.toml](../sources/2025-26.toml) and compares its SHA-256 with the recorded `sha256`. On 2 January 2027 it matched (`ab921c83329b0dc1168fa48e282052606826a6cbea237a9ecd0be4601a509340`, 1,710,758 bytes). The live URL changes monthly, so this check is expected to fail after a new ONS edition; the pinned archive remains the reproducible input for the build.
