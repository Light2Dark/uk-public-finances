select error('ONS observations incomplete or duplicated')
from observations
having count(*) <> 109 or count(distinct source_cell) <> 109 or count(amount_gbp) <> 109
    or countif(flow='control') <> 2
    or countif(flow='control' and category='receipts' and series='ANBV') <> 1
    or countif(flow='control' and category='spending' and series='DU3N') <> 1;

select error('ONS sector series missing or duplicated')
from sector_accounts
having count(*) <> count(distinct sector) or count(distinct sector) <> 6
    or countif(is_total) <> 1
    or count(spending_gbp) <> count(*) or count(borrowing_gbp) <> count(*);

select error('OSCAR row missing, duplicated or misclassified')
from oscar full join classified using(source_row)
having count(distinct source_row) <> count(*)
    or count(amount) <> count(*) or countif(amount_gbp is distinct from amount * 1000) <> 0
    or countif(treatment='unmapped department') <> 0
    or countif(treatment='unknown economic budget') <> 3
    or countif(control_budget_l0_long_name is null or control_budget_l0_long_name not in
        ('DEL ADMIN','DEL PROG','DEPT AME','NON-DEPT AME','NON-BUDGET')) <> 0
    or countif(status_code is null or status_code not in ('Confirmed','Submitted')) <> 0;

select error('Missing or duplicated budget control')
from bridge
having count(*) <> count(distinct (department,budget))
    or countif(department='Total for all departments' and november_gbp is not null
               and july_gbp is not null) <> 4
    or countif(july_gbp is not null and november_gbp is null) <> 0;

select error('Incomplete CRA source')
from regional_spending
having count(distinct source_row) <> count(*) or count(amount_gbp) <> count(*)
    or count(distinct segment_code) <> 2428;

select error('Unknown evidence or reconciliation status')
from supplemented where evidence is null or status is null
   or evidence not in ('derived','reconstructed','mixed','unavailable','published_aggregate')
   or status not in ('within rounding','unresolved','no November amount','missing OSCAR','official aggregate only')
   or (basis='official aggregate' and status<>'official aggregate only');

select error('Confirmed and submitted OSCAR amounts do not cover calculated budgets')
from bridge
where calculated_gbp is not null
  and coalesce(confirmed_gbp,0) + coalesce(submitted_gbp,0) is distinct from calculated_gbp;

select error('Unknown confirmation check status')
from bridge
where confirmation_check not in
    ('unchanged','unavailable','confirmed matches','confirmed differs');
