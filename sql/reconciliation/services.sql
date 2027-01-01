-- Segment identifiers differ across publications. Compare at the shared subfunction.
create temp view cra_organisations as
select split_part(segment_code,'-',1) as org, min(department) as department
from programmes group by org;
select error('Ambiguous CRA organisation mapping') from programmes
group by split_part(segment_code,'-',1) having count(distinct department)>1;

create temp view service_rows as
select organisation_code as org, coalesce(d.department, department_group_long_name) as publisher_group,
       cofog_l0_long_name as spending_function, sub_function_code as subfunction_code,
       case tes_code when 'TES CURRENT' then 'TES_CUR' else 'TES_CAP' end as spending_type,
       segment_l4_code, segment_l4_long_name, economic_category_long_name,
       status_code, amount_gbp
from oscar join classified using(source_row)
left join cra_organisations d on organisation_code=d.org
where tes_code in ('TES CURRENT','TES CAPITAL');

create table service_comparison as
with a as (
    select org, publisher_group, spending_function, subfunction_code, spending_type,
           sum(amount_gbp)::bigint as oscar_gbp,
           sum(if(status_code='Confirmed',amount_gbp,0))::bigint as confirmed_gbp,
           string_agg(distinct segment_l4_long_name,' | ' order by segment_l4_long_name) as oscar_programmes
    from service_rows group by all
), b as (
    select split_part(segment_code,'-',1) as org, department as publisher_group,
           cofog_function as spending_function, right(segment_code,9) as subfunction_code,
           spending_type, sum(amount_gbp)::bigint as cra_gbp,
           string_agg(distinct programme,' | ' order by programme) as cra_programmes
    from programmes group by all
)
select org, publisher_group as department, spending_function, subfunction_code, spending_type,
       oscar_gbp, confirmed_gbp, cra_gbp,
       coalesce(oscar_gbp,0)-coalesce(cra_gbp,0) as difference_gbp,
       oscar_programmes, cra_programmes
from a full join b using(org,publisher_group,spending_function,subfunction_code,spending_type)
order by abs(difference_gbp) desc, org, spending_function, subfunction_code, spending_type;

create table service_economics as
select publisher_group as department, org, spending_function, spending_type,
       economic_category_long_name as economic_category,
       sum(amount_gbp)::bigint as oscar_gbp
from service_rows group by all
order by department, org, spending_function, spending_type, economic_category;
