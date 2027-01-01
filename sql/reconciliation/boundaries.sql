-- Only reverse matched net movements. X086 includes offsetting Education transfers.
create table boundary_rows as
select source_row, department, budget, segment_l4_code, type_long_name, status_code, amount_gbp
from classified join oscar using(source_row)
where budget in ('Resource DEL','Capital DEL') and (
    (department='Cabinet Office' and type_long_name='MACHINERY OF GOVERNMENT')
    or (segment_l4_code in ('X086A002','X086A003')
        and psat_long_name in ('PSCE UNALLOCATED PROVISION','PSGI UNALLOCATED PROVISION'))
);
select error('Unbalanced boundary scenario') where exists (
    select budget from boundary_rows group by budget having sum(amount_gbp)<>0
);
create table boundaries as
with movements as (
    select department,budget,sum(amount_gbp)::bigint as movement_gbp
    from boundary_rows group by all
)
select department,budget,calculated_gbp,movement_gbp,calculated_gbp-movement_gbp as scenario_gbp,
       november_gbp,residual_gbp,residual_gbp-movement_gbp as scenario_residual_gbp
from bridge join movements using(department,budget) order by department,budget;

create table scotland_sensitivity as
with provisions as (
    select budget,sum(amount_gbp)::bigint as provision_gbp,
           sum(amount_gbp) filter (psat_long_name in
               ('CURRENT EXPENDITURE ON GOODS AND SERVICES','GROSS DOMESTIC FIXED CAPITAL FORMATION'))::bigint as selected_gbp
    from classified join oscar using(source_row)
    where department='Scottish Government' and segment_l4_code='X075A523' group by budget
)
select budget,combined_gap_gbp,provision_gbp,selected_gbp,
       combined_gap_gbp-selected_gbp as hypothetical_gap_gbp
from scotland join provisions on ame_budget=budget order by budget;
