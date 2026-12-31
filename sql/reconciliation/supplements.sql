create table supplements as
select 'Defence' as department, budget, 'operations' as basis, item,
       nullif(amount_thousands, '-')::bigint * 1000 as amount_gbp,
       'https://assets.publishing.service.gov.uk/media/6a5740ec2f6185941a9a650a/Ministry_of_Defence_annual_report_and_accounts_2025_to_2026.pdf#page=' || pdf_page as source_url,
       note || ' line ' || line as reference,
       'No operations segment identified in OSCAR Defence DEL' as reason
from read_csv('mappings/mod_operations_2025_26.csv', header=true, all_varchar=true)
union all
select department, budget, 'official aggregate', 'Single Intelligence Account', amount_gbp,
       'https://assets.publishing.service.gov.uk/media/6af47511a4004bdbe54e54fe/PSS_Nov_2026_Budgets.xlsx',
       source_cell, 'No mapped OSCAR counterpart; agency line detail restricted'
from november
where department='Single Intelligence Account' and amount_gbp is not null;

create unique index supplement_source on supplements(source_url, reference);

-- Stop if a later mapping introduces overlap with the published supplements.
select error('Review Defence or intelligence coverage before supplementing OSCAR')
from classified c join oscar using (source_row)
where c.budget is not null and (
    c.department='Single Intelligence Account'
    or (c.department='Defence' and c.budget like '% DEL'
        and segment_l4_long_name ilike '%operation%')
) limit 1;

create table supplemented as
with additions as (
    select case when grouping(department)=1 then 'Total for all departments'
                else department end as department,
           budget, sum(amount_gbp)::bigint as supplement_gbp,
           case when grouping(department)=1 then 'supplemented total'
                else min(basis) end as basis
    from supplements
    group by grouping sets ((department,budget), (budget))
), combined as (
    select department, budget, calculated_gbp as oscar_gbp, supplement_gbp,
           case when basis='official aggregate' then supplement_gbp
                else calculated_gbp + coalesce(supplement_gbp,0) end as combined_gbp,
           november_gbp, residual_gbp as original_residual_gbp, tolerance_gbp,
           coalesce(basis,'OSCAR') as basis
    from bridge left join additions using (department,budget)
)
select *, combined_gbp - november_gbp as residual_gbp,
       case when basis='official aggregate' then 'official aggregate only'
            when november_gbp is null then 'no November amount'
            when combined_gbp is null then 'missing OSCAR'
            when abs(combined_gbp - november_gbp)<=tolerance_gbp then 'within rounding'
            else 'unresolved' end as status
from combined order by department,budget;

alter table supplemented add column evidence varchar;
update supplemented set evidence = case
    when basis='official aggregate' then 'published_aggregate'
    when basis='operations' then 'reconstructed'
    when basis='supplemented total' then 'mixed'
    when combined_gbp is null then 'unavailable'
    else 'derived' end;
