import re
from contextlib import closing

import duckdb
import pytest
from openpyxl import load_workbook

from public_finances import paths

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


@pytest.mark.data
def test_published_grouping_labels_are_canonical(
    results: duckdb.DuckDBPyConnection,
) -> None:
    functions = {
        name
        for (name,) in results.sql(
            "select distinct spending_function from spending_by_function"
        ).fetchall()
    }
    assert functions == {
        "1. General public services",
        "2. Defence",
        "3. Public order and safety",
        "4. Economic affairs",
        "5. Environment protection",
        "6. Housing and community amenities",
        "7. Health",
        "8. Recreation, culture and religion",
        "9. Education",
        "10. Social protection",
        "EU transactions",
        "Public sector",
    }
    assert results.sql("""
        select region, count(*), sum(amount_gbp) from regional_spending
        where region ilike '%humber%' group by region
    """).fetchall() == [("ENGLAND_Yorkshire and the Humber", 1558, 76_987_593_000)]


@pytest.mark.data
def test_parser_source_cells_match_workbooks(
    results: duckdb.DuckDBPyConnection,
) -> None:
    with (
        closing(load_workbook(paths.RAW / "annex.xlsx", data_only=True)) as annex_book,
        closing(
            load_workbook(paths.RAW / "chapter1.xlsx", data_only=True)
        ) as chapter_book,
    ):
        annex = annex_book["E_1"]
        chapter = chapter_book["Table_1_1"]
        rows = results.sql(
            "select department, budget, annex_cell, official_gbp, chapter_cell, chapter_gbp from pesa"
        ).fetchall()
        assert len(rows) == 100
        for (
            department,
            budget,
            annex_cell,
            official_gbp,
            chapter_cell,
            chapter_gbp,
        ) in rows:
            match = re.fullmatch(r"([A-Z]+)(\d+)", annex_cell)
            assert match
            letters, number = match.groups()
            row = int(number)
            assert annex[f"B{row}"].value == budget
            assert annex[f"{letters}3"].value == department
            assert annex[f"AA{row}"].value == chapter[chapter_cell].value
            value = annex[f"{letters}{row}"].value
            assert value == "-" or isinstance(value, int)
            expected_annex = None if value == "-" else int(str(value)) * 1_000_000
            expected_chapter = int(str(chapter[chapter_cell].value)) * 1_000_000
            assert official_gbp == expected_annex
            assert chapter_gbp == expected_chapter

    with closing(load_workbook(paths.RAW / "november.xlsx", data_only=True)) as book:
        rows = results.sql(
            "select department, source_cell, amount_gbp from november"
        ).fetchall()
        assert len(rows) == 97
        for department, source_cell, amount in rows:
            sheet_name, cell = source_cell.split("!")
            sheet = book[sheet_name]
            assert sheet["F4"].value == "2025-26"
            raw = sheet[cell].value
            expected = None if raw == "-" else int(str(raw)) * 1_000_000
            assert amount == expected
            if department != "Total for all departments":
                row = int(cell[1:])
                label = re.sub(r" \(\d+\)$", "", str(sheet[f"A{row}"].value).strip())
                if label.startswith("MHCLG - "):
                    label = "Housing, Communities and Local Government"
                assert department == label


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
