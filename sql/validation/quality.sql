select 'DWP' as dataset,sum(if(is_total,-1,1)*amount_gbp) as difference from benefits
union all
select 'HMRC',sum(if(level='total',-1,1)*amount_gbp) from tax_cash where level!='detail'
union all
select 'CRA',sum(amount_gbp)-(select amount_gbp from cra_controls where source_cell='A.1a!F28') from programmes
union all
select 'PESA subfunctions',sum(if(level='function',-1,1)*amount_gbp)
from spending_by_function where level in ('subfunction','function')
order by dataset;
