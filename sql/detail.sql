create table programmes as
select cofog_function, subfunction, department, organisation, segment_code, programme,
       spending_type, sector, sum(amount_gbp)::bigint as amount_gbp
from regional_spending group by all
order by abs(sum(amount_gbp)) desc, segment_code;

-- Keep gross accounting components together with their offsets, outside the CRA rollup.
create table programme_costs as
select department, budget, cofog_l0_long_name as spending_function,
       segment_l4_code, segment_l4_long_name as programme,
       economic_category_long_name as economic_category,
       chart_of_accounts_l5_long_name as account,
       sum(amount_gbp)::bigint as amount_gbp
from classified join oscar using(source_row)
where treatment='mapped' group by all
order by abs(sum(amount_gbp)) desc, segment_l4_code, account;

create unique index segment on programmes(segment_code);
create table programme_summary as
select cofog_function, subfunction, count(*) as segments,
       sum(amount_gbp)::bigint as amount_gbp
from programmes group by all order by abs(sum(amount_gbp)) desc;

create table financing as
select category, label, series, source_cell, amount_gbp,
       case when flow='debt' then 'stock' else 'flow' end as measure,
       source_cell in ('REC1!H64','REC2!H64','PSA8A_1!I63') as is_total
from observations where flow in ('financing','debt');

select error('CRA programme amounts disagree with Chapter A')
where abs((select sum(amount_gbp) from programmes) -
          (select amount_gbp from cra_controls where source_cell='A.1a!F28')) > 500000;
