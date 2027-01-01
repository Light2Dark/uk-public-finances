-- Match the two sides by accounting category, not by the size of the gap.
create table scotland_offsets as
with allocations as (
    select source_row, budget, amount_gbp, chart_of_accounts_l5_long_name as account,
           segment_l4_code as segment
    from classified join oscar using (source_row)
    where department='Scottish Government'
      and segment_l4_code between 'X075A401' and 'X075A406'
), del as (
    select * from allocations where budget like '% DEL'
), ame as (
    select * from allocations where budget like '% AME'
)
select account, del.budget as del_budget, ame.budget as ame_budget,
       del.source_row as del_row, ame.source_row as ame_row,
       del.amount_gbp as del_gbp, ame.amount_gbp as ame_gbp
from del full join ame using (account)
order by del_row;

create unique index scotland_account on scotland_offsets(account);
select error('Review Scottish block grant offsets')
where exists (select 1 from scotland_offsets
              where del_gbp is null or ame_gbp is null or del_gbp + ame_gbp <> 0
                 or split_part(del_budget,' ',1) <> split_part(ame_budget,' ',1))
   or (select sum(del_gbp) from scotland_offsets) is distinct from
      (select sum(amount_gbp) from classified
       where department='Scottish Government' and budget like '% DEL')
   or exists (
       select 1 from classified join oscar using(source_row)
       where department='Scottish Government'
         and chart_of_accounts_l5_long_name in (select account from scotland_offsets)
         and coalesce(segment_l4_code,'') not between 'X075A401' and 'X075A406'
   );

-- Scottish Fiscal Framework Outturn Report 2026, table 19, additions only.
-- Financial transactions sit inside Capital DEL, so the capital comparison includes them.
create table scotland as
with reserve(del_budget, additions_gbp) as (
    select case "Table 19 provisional additions"
               when 'Resource' then 'Resource DEL'
               when 'Capital' then 'Capital DEL'
               when 'Financial transactions' then 'Capital DEL'
           end, sum(GBP)::bigint
    from read_csv('mappings/scotland_reserve.csv', header=true) group by 1
), offsets as (
    select del_budget, ame_budget, sum(ame_gbp)::bigint as ame_offset_gbp
    from scotland_offsets group by all
)
select o.del_budget, o.ame_budget, d.calculated_gbp as allocation_gbp,
       ame_offset_gbp, d.residual_gbp as del_gap_gbp, a.residual_gbp as ame_gap_gbp,
       additions_gbp as provisional_reserve_gbp,
       d.residual_gbp - additions_gbp as del_less_reserve_gap_gbp,
       a.calculated_gbp - ame_offset_gbp as oscar_before_offset_gbp,
       d.november_gbp + a.november_gbp as treasury_combined_gbp,
       d.residual_gbp + a.residual_gbp as combined_gap_gbp
from offsets o join reserve using (del_budget)
join bridge d on d.department='Scottish Government' and d.budget=o.del_budget
join bridge a on a.department=d.department and a.budget=o.ame_budget
order by o.del_budget;

select error('Unknown or incomplete Scottish reserve categories')
where (select count(*) from read_csv('mappings/scotland_reserve.csv', header=true)) <> 3
   or exists (
       select 1 from read_csv('mappings/scotland_reserve.csv', header=true)
       where "Table 19 provisional additions" not in ('Resource','Capital','Financial transactions')
   );
