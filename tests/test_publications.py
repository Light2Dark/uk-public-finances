import duckdb
import pytest

pytestmark = pytest.mark.data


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
        select sum(amount_gbp) filter(not is_total), max(amount_gbp) filter(is_total),
               count(*), count(amount_gbp), count(*) filter(where amount_gbp is null)
        from benefits
    """).fetchall() == [(310599768747, 310599768749, 63, 58, 5)]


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
