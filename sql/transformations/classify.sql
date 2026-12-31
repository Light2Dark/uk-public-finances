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
from mapped left join read_csv('mappings/departments.csv', header=true, all_varchar=true) using (sr_group_code);
