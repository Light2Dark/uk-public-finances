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

-- Treasury splits MHCLG across two rows in the resource tables.
create table bridge as
with controls as (
    select lower(department) as key_name, budget,
           string_agg(source_cell, ', ' order by source_cell) as november_cells,
           sum(amount_gbp)::bigint as november_gbp,
           count(amount_gbp)*500000 as tolerance_gbp
    from november group by all
), confirmed as (
    select case when grouping(department)=1 then 'Total for all departments'
                else department end as department, budget,
           sum(amount_gbp) filter (status_code='Confirmed')::bigint as confirmed_gbp,
           sum(amount_gbp) filter (status_code='Submitted')::bigint as submitted_gbp
    from classified join oscar using (source_row)
    where budget is not null
    group by grouping sets ((department,budget), (budget))
), comparison as (
    select r.department, r.budget, confirmed_gbp, submitted_gbp, confirmed_gbp - november_gbp as confirmed_residual_gbp, annex_cell, november_cells,
           official_gbp as july_gbp, november_gbp, calculated_gbp,
           november_gbp - official_gbp as revision_gbp,
           calculated_gbp - november_gbp as residual_gbp, tolerance_gbp,
           status as july_status
    from reconciliation r left join confirmed using (department,budget) left join controls c
      on lower(r.department)=c.key_name and r.budget=c.budget
)
select *, case
    when calculated_gbp is null and november_gbp is null then 'no reported amount'
    when calculated_gbp is null then 'missing OSCAR'
    when november_gbp is null then 'missing November control'
    when abs(residual_gbp)>tolerance_gbp then 'unresolved'
    when july_status='unresolved' then 'matches after revision'
    else 'matches' end as november_status,
    case when submitted_gbp is null then 'unchanged'
         when confirmed_gbp is null or november_gbp is null then 'unavailable'
         when abs(confirmed_residual_gbp)<=tolerance_gbp then 'confirmed matches'
         else 'confirmed differs' end as confirmation_check
from comparison order by abs(residual_gbp) desc nulls last, department, budget;
