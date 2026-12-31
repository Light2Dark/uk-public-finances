from pathlib import Path

import duckdb
import pytest

from public_finances import pipeline


@pytest.fixture(scope="module")
def results(tmp_path_factory: pytest.TempPathFactory) -> duckdb.DuckDBPyConnection:
    output = tmp_path_factory.mktemp("results")
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(pipeline, "OUTPUT", output)
        patch.setattr(pipeline, "RAW", Path("data/raw"))
        pipeline.fetch()
        pipeline.build()
    db = duckdb.connect()
    for file in output.glob("*.parquet"):
        db.read_parquet(str(file)).create_view(file.stem)
    return db


def test_conservation(results: duckdb.DuckDBPyConnection) -> None:
    assert results.sql("""
        select count(*), count(distinct source_row),
               count(*) filter (where amount_gbp is distinct from amount*1000)
        from oscar full join classified using(source_row)
    """).fetchall()[0] == (30080, 30080, 0)
    assert results.sql(
        "select count(*) from classified where treatment='unmapped department'"
    ).fetchall()[0] == (0,)


def test_budget_controls(results: duckdb.DuckDBPyConnection) -> None:
    rows = results.sql("""
        select budget, max(official_gbp) filter(where department='Total for all departments'),
        sum(calculated_gbp) filter(where department!='Total for all departments'),
        max(calculated_gbp) filter(where department='Total for all departments')
        from reconciliation group by budget
    """).fetchall()
    assert {name: official for name, official, _, _ in rows} == {
        "Resource DEL": 496670000000,
        "Capital DEL": 127532000000,
        "Resource Departmental AME": 562894000000,
        "Capital Departmental AME": 59752000000,
    }
    assert all(detail == total for _, _, detail, total in rows)


def test_missing_is_not_zero(results: duckdb.DuckDBPyConnection) -> None:
    assert results.sql("""
        select status, calculated_gbp, difference_gbp from reconciliation
        where department='Single Intelligence Account' and budget='Resource DEL'
    """).fetchall()[0] == ("missing OSCAR", None, None)


def test_release_bridge(results: duckdb.DuckDBPyConnection) -> None:
    assert results.sql("""
        select count(*), count(distinct (department, budget)),
            count(*) filter (where november_cells is null and (july_gbp is not null or calculated_gbp is not null)),
            count(*) filter (where calculated_gbp - july_gbp is distinct from revision_gbp + residual_gbp)
        from bridge
    """).fetchall() == [(100, 100, 0, 0)]
    assert results.sql("""
        select revision_gbp, residual_gbp from bridge
        where department='Work and Pensions' and budget='Resource Departmental AME'
    """).fetchall() == [(1401000000, -298000)]


def test_confirmation_is_a_separate_scenario(
    results: duckdb.DuckDBPyConnection,
) -> None:
    assert results.sql("""
        select residual_gbp, confirmed_residual_gbp from bridge
        where department='Welsh Government' and budget='Resource Departmental AME'
    """).fetchall() == [(504756000, -227000)]


def test_operations_reconcile_without_changing_oscar(
    results: duckdb.DuckDBPyConnection,
) -> None:
    assert results.sql("""
        select budget, supplement_gbp, residual_gbp, status from supplemented
        where department='Defence' and basis='operations' order by budget
    """).fetchall() == [
        ("Capital DEL", 1916655000, -56000, "within rounding"),
        ("Resource DEL", 2041115000, -109000, "within rounding"),
    ]


def test_intelligence_is_disclosed_as_imported(
    results: duckdb.DuckDBPyConnection,
) -> None:
    assert results.sql("""
        select count(*), sum(combined_gbp), count(oscar_gbp) from supplemented
        where department='Single Intelligence Account' and status='official aggregate only'
    """).fetchall() == [(3, 5759000000, 0)]


def test_supplements_count_once(results: duckdb.DuckDBPyConnection) -> None:
    assert (
        results.sql("""
        select budget from supplemented group by budget
        having sum(combined_gbp) filter (department!='Total for all departments')
            is distinct from max(combined_gbp) filter (department='Total for all departments')
    """).fetchall()
        == []
    )


def test_scottish_block_grants_cancel(results: duckdb.DuckDBPyConnection) -> None:
    assert results.sql("""
        select count(*), count(distinct del_row), count(distinct ame_row),
               sum(abs(del_gbp + ame_gbp)) from scotland_offsets
    """).fetchall() == [(5, 5, 5, 0)]
    assert results.sql("""
        select del_budget, oscar_before_offset_gbp - treasury_combined_gbp,
               combined_gap_gbp, del_less_reserve_gap_gbp
        from scotland order by del_budget
    """).fetchall() == [
        ("Capital DEL", 238233000, 238233000, 24945000),
        ("Resource DEL", 320366000, 320366000, 375000),
    ]


def test_accounts_balance(results: duckdb.DuckDBPyConnection) -> None:
    assert dict(
        results.sql(
            "select flow,sum(amount_gbp) from central_accounts group by flow"
        ).fetchall()
    ) == {
        "receipts": 1124007000000,
        "borrowing": 125178000000,
        "spending": 1249185000000,
    }
    assert results.sql("""
        select count(*),sum(if(is_total,-1,1)*spending_gbp),
          sum(if(is_total,-1,1)*borrowing_gbp) from sector_accounts
    """).fetchall() == [(6, 0, 0)]


def test_function_controls(results: duckdb.DuckDBPyConnection) -> None:
    assert results.sql("""
        select sum(amount_gbp) filter (level='function'),
               sum(amount_gbp) filter (level in ('function','adjustment'))
        from spending_by_function
    """).fetchall() == [(1227648000000, 1360122000000)]


def test_boundary_scenario(results: duckdb.DuckDBPyConnection) -> None:
    assert results.sql("""
        select count(*),sum(movement_gbp),sum(abs(movement_gbp)),
               max(abs(scenario_residual_gbp)) from boundaries
    """).fetchall() == [(6, 0, 66500000, 483000)]


def test_central_grants_cancel(results: duckdb.DuckDBPyConnection) -> None:
    assert results.sql("""
        select amount_gbp from central_accounts where source_cell like 'PSA6E_2!M%'
        union all
        select amount_gbp from local_accounts where source_cell like 'PSA6J_2!F%'
        order by amount_gbp
    """).fetchall() == [(-149171000000,), (149171000000,)]


def test_programme_rollups(results: duckdb.DuckDBPyConnection) -> None:
    assert results.sql("""
        select count(*),sum(amount_gbp) from regional_spending
    """).fetchall() == [(20864, 1231973883000)]
    assert results.sql("""
        select sum(segments),sum(amount_gbp) from programme_summary
    """).fetchall() == [(2428, 1231973883000)]
    assert results.sql("""
        select sum(amount_gbp) from programmes where subfunction like '1.7 %'
    """).fetchall() == [(128109000000,)]
    assert results.sql("""
        select (select sum(amount_gbp) from programme_costs) -
               (select sum(amount_gbp) from classified where treatment='mapped')
    """).fetchall() == [(0,)]


def test_cash_and_benefit_controls(results: duckdb.DuckDBPyConnection) -> None:
    assert results.sql("""
        select sum(amount_gbp) filter(level='tax'),max(amount_gbp) filter(level='total')
        from tax_cash
    """).fetchall() == [(937800000000, 937797000000)]
    assert results.sql("""
        select sum(amount_gbp) filter(not is_total), max(amount_gbp) filter(is_total)
        from benefits
    """).fetchall() == [(310599768747, 310599768749)]


def test_financing_components(results: duckdb.DuckDBPyConnection) -> None:
    assert results.sql("""
        select count(distinct category),countif(is_total) from financing
    """).fetchall() == [(3, 3)]
    assert (
        results.sql("""
        select category from financing group by category
        having sum(if(is_total,-amount_gbp,amount_gbp))<>0
    """).fetchall()
        == []
    )
