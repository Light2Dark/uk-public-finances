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
