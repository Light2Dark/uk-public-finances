with balances as (
    select 'Central government' as sector, flow, amount_gbp from central_accounts
    union all select 'Local government', flow, amount_gbp from local_accounts
)
select error('Statement disagrees with borrowing, receipts or expenditure')
from balances join sector_accounts using(sector)
group by sector
having sum(amount_gbp) filter(flow='spending') is distinct from max(spending_gbp)
    or sum(amount_gbp) filter(flow='receipts') is distinct from max(implied_receipts_gbp)
    or sum(amount_gbp) filter(flow='borrowing') is distinct from max(borrowing_gbp);

select error('Central statement disagrees with independent controls')
from observations c where flow='control' and amount_gbp is distinct from
    (select sum(a.amount_gbp) from central_accounts a where a.flow=c.category);

select error('Sector totals fail consolidation')
from sector_accounts
having sum(if(is_total,-1,1)*spending_gbp)<>0 or sum(if(is_total,-1,1)*borrowing_gbp)<>0;

select error('Financing components do not balance')
from financing group by category
having countif(is_total)<>1 or sum(if(is_total,-1,1)*amount_gbp)<>0;

select error('PESA functional totals disagree')
from spending_by_function
having countif(level='function')<>11 or countif(level='control')<>2
    or sum(amount_gbp) filter(level='function') is distinct from max(amount_gbp) filter(source_cell='5_2!G131')
    or sum(amount_gbp) filter(level in ('function','adjustment')) is distinct from max(amount_gbp) filter(source_cell='5_2!G133');

select error('Supplemented totals double count or omit amounts')
from supplemented group by budget
having sum(combined_gbp) filter(department<>'Total for all departments')
       is distinct from max(combined_gbp) filter(department='Total for all departments');

select error('DWP benefits exceed rounding tolerance')
from benefits having countif(is_total)<>1 or countif(is_total and amount_gbp is null)<>0
    or abs(sum(if(is_total,-1,1)*amount_gbp))>count(amount_gbp)/2;

select error('HMRC cash receipts exceed rounding tolerance')
from tax_cash having countif(level='total')<>1 or count(amount_gbp) filter(level='tax')<>35
    or abs(sum(amount_gbp) filter(level='tax')-max(amount_gbp) filter(level='total'))>18000000;

select error('CRA controls missing or inconsistent')
from cra_controls having count(amount_gbp)<>5 or count(distinct source_cell)<>5
    or sum(amount_gbp) filter(source_cell in ('A.1a!F26','A.1a!F27'))
       is distinct from max(amount_gbp) filter(source_cell='A.1a!F28')
    or sum(amount_gbp) filter(source_cell in ('A.1a!F28','A.1a!F29'))
       is distinct from max(amount_gbp) filter(source_cell='A.1a!F30');

select error('CRA programme amounts disagree with Chapter A')
where abs((select sum(amount_gbp) from programmes) -
          (select amount_gbp from cra_controls where source_cell='A.1a!F28')) > 500000;

select error('A function exceeds the combined rounding bounds of its children')
from spending_by_function where level in ('function','subfunction')
group by spending_function
having countif(level='function')<>1 or countif(level='subfunction')=0
    or abs(sum(if(level='function',-1,1)*amount_gbp)) > count(amount_gbp)*500000;

select error('Unbalanced current grant between government levels')
where (select amount_gbp from central_accounts where series='QYJR') is distinct from
      (select -amount_gbp from local_accounts where series='-QYJR');

select error('Programme costs fail OSCAR conservation')
where (select sum(amount_gbp) from programme_costs) is distinct from
      (select sum(amount_gbp) from classified where treatment='mapped');

select error('Missing or duplicated benefit, tax or financing total')
where (select count(distinct category) from financing)<>3
   or (select count(amount_gbp) from financing)<>22
   or (select count(amount_gbp) from tax_cash where level='total')<>1;

select error('Service comparison changed source totals')
where (select sum(oscar_gbp) from service_comparison) <>
      (select sum(amount_gbp) from classified join oscar using(source_row)
       where tes_code in ('TES CURRENT','TES CAPITAL'))
   or (select sum(cra_gbp) from service_comparison) <> (select sum(amount_gbp) from programmes);

select error('Economic detail does not reconcile to OSCAR services')
from (
    select department, org, spending_function, spending_type, sum(oscar_gbp) as total
    from service_comparison where oscar_gbp is not null group by all
) a full join (
    select department, org, spending_function, spending_type, sum(oscar_gbp) as total
    from service_economics group by all
) b using(department,org,spending_function,spending_type)
where a.total is distinct from b.total;
