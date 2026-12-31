create table observations as from read_csv('ons_2025_26.csv', header=true);
create table central_accounts as
select * from observations where flow in ('receipts','spending','borrowing');

select error('Central government statement fails ONS controls')
where exists (
    select category from observations where flow='control'
    group by category having max(amount_gbp) is distinct from
        (select sum(a.amount_gbp) from central_accounts a where a.flow=observations.category)
) or (select sum(case when flow='spending' then -amount_gbp else amount_gbp end)
      from central_accounts) <> 0;

-- PSA6L presents contributions to consolidated expenditure, not gross local budgets.
create table sector_accounts as
select s.label as sector, s.amount_gbp as spending_gbp, b.amount_gbp as borrowing_gbp,
       s.amount_gbp-b.amount_gbp as implied_receipts_gbp,
       s.source_cell as spending_cell, b.source_cell as borrowing_cell,
       s.series='KX5Q' as is_total
from (values ('ECOD','-NMFJ'),('ECOC','-NMOE'),('ECOE','-CPCM'),
             ('CWT8','-CWNY'),('A7QL','-JW2H'),('KX5Q','-J5II')) m(spend,borrow)
join observations s on s.series=m.spend and s.flow='sector'
join observations b on b.series=m.borrow and b.flow='sector'
order by is_total, spending_cell;

create table local_accounts as
select * replace (replace(flow,'local ','') as flow)
from observations where starts_with(flow,'local ');

select error('Local statement fails sector controls')
from sector_accounts where sector='Local government' and (
    spending_gbp is distinct from (select sum(amount_gbp) from local_accounts where flow='spending')
    or borrowing_gbp is distinct from (select sum(amount_gbp) from local_accounts where flow='borrowing')
    or implied_receipts_gbp is distinct from (select sum(amount_gbp) from local_accounts where flow='receipts')
);
