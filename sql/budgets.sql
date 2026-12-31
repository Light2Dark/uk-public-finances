create table classified as
with mapped as (
    select source_row, amount * 1000 as amount_gbp, sr_group_code,
        case control_budget_l0_long_name
            when 'DEL ADMIN' then 'DEL'
            when 'DEL PROG' then 'DEL'
            when 'DEPT AME' then 'Departmental AME'
        end as regime,
        case economic_budget_code
            when 'CAPITAL' then 'Capital'
            when 'RESOURCE' then 'Resource'
        end as kind
    from oscar
)
select source_row, amount_gbp, sr_group_code, department, kind || ' ' || regime as budget,
    case when regime is null then 'outside departmental budgets'
         when kind is null then 'unknown economic budget'
         when department is null then 'unmapped department'
         else 'mapped' end as treatment
from mapped left join read_csv('departments.csv', header=true) using (sr_group_code);

create table reconciliation as
with actual as (
    select case when grouping(department)=1 then 'Total for all departments'
                else coalesce(department, 'Unmapped') end as department,
           budget, sum(amount_gbp)::bigint as calculated_gbp, count(*) as records
    from classified where budget is not null
    group by grouping sets ((department,budget), (budget))
), compared as (
    select *, calculated_gbp - official_gbp as difference_gbp
    from pesa full join actual using (department, budget)
)
select *, case
    when calculated_gbp is null and official_gbp is null then 'no reported amount'
    when calculated_gbp is null then 'missing OSCAR'
    when official_gbp is null then 'missing PESA'
    when difference_gbp=0 then 'exact'
    when abs(difference_gbp)<=500000 then 'within rounding'
    else 'unresolved' end as status
from compared order by budget, department;

-- Reject fan-out even when duplicated amounts would cancel.
create unique index classified_source on classified(source_row);
