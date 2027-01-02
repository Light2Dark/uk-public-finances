import duckdb
import pytest

pytestmark = pytest.mark.data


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
    assert results.sql("""
        select count(*) from spending_by_function
        where spending_function ~ '\\(\\d+\\)$'
    """).fetchall() == [(0,)]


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
