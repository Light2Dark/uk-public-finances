from contextlib import closing

import duckdb
import pytest
from openpyxl import load_workbook

from public_finances import paths

pytestmark = pytest.mark.data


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
        select budget, max(official_gbp) filter(where department='Total for all departments')
        from reconciliation group by budget
    """).fetchall()
    expected = {
        "Resource DEL": 496670000000,
        "Capital DEL": 127532000000,
        "Resource Departmental AME": 562894000000,
        "Capital Departmental AME": 59752000000,
    }
    assert {name: official for name, official in rows} == expected
    assert results.sql("""
        with detail as (
            select budget, sum(amount_gbp) as total
            from classified where budget is not null group by budget
        ), totals as (
            select budget, calculated_gbp from reconciliation
            where department = 'Total for all departments'
        )
        select count(*) from detail full join totals using (budget)
        where detail.total is distinct from totals.calculated_gbp
    """).fetchall() == [(0,)]
    assert results.sql("""
        select count(*), count(distinct (department, budget))
        from reconciliation
    """).fetchall() == [(100, 100)]
    controls = {
        "Resource DEL": 8,
        "Capital DEL": 30,
        "Resource Departmental AME": 19,
        "Capital Departmental AME": 37,
    }
    with closing(load_workbook(paths.RAW / "chapter1.xlsx", data_only=True)) as book:
        sheet = book["Table_1_1"]
        workbook_controls = {
            budget: int(str(sheet[f"F{row}"].value)) * 1_000_000
            for budget, row in controls.items()
        }
    assert {name: official for name, official in rows} == workbook_controls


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
    assert results.sql("""
        select count(*) from bridge where confirmation_check='unavailable'
    """).fetchall() == [(9,)]
    assert results.sql("""
        select count(*) from bridge
        where confirmation_check='unchanged' and confirmed_gbp is null
    """).fetchall() == [(0,)]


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
