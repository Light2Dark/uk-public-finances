import re
from contextlib import closing
from decimal import Decimal
from xml.etree import ElementTree
from zipfile import ZipFile

import duckdb
import pytest
from openpyxl import load_workbook
from openpyxl.utils import column_index_from_string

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


def test_oscar_source_rows_match_workbook(
    results: duckdb.DuckDBPyConnection,
) -> None:
    rows = results.sql(
        "select source_row, year_no, amount from oscar order by source_row"
    ).fetchall()
    assert len(rows) == 30080
    with closing(
        load_workbook(paths.RAW / "oscar.xlsx", read_only=True, data_only=True)
    ) as book:
        workbook_rows = iter(book.worksheets[0].values)
        headers = next(workbook_rows)
        assert headers[89] == "AMOUNT"
        count = 0
        for index, raw in enumerate(workbook_rows, 2):
            source_row, year_no, amount = rows[count]
            assert source_row == index
            assert year_no == str(raw[0]) == "202526"
            assert amount == raw[89]
            count += 1
        assert count == len(rows)


def test_cra_source_rows_match_workbook(
    results: duckdb.DuckDBPyConnection,
) -> None:
    columns = (
        "source_row, department, organisation, segment_code, programme, "
        "cofog_function, hmt_function, cofog_subfunction, subfunction, "
        "identification, spending_type, sector, allocated_by, region, country, amount_gbp"
    )
    actual = {
        row[0]: row[1:]
        for row in results.sql(f"select {columns} from regional_spending").fetchall()
    }

    def text(value):
        return None if value is None or value == "" else str(value)

    expected = {}
    with closing(
        load_workbook(paths.RAW / "cra.xlsx", read_only=True, data_only=True)
    ) as book:
        workbook_rows = iter(book["CRA 2026 database"].values)
        headers = next(workbook_rows)
        assert headers[18] == "2025-26"
        for index, raw in enumerate(workbook_rows, 2):
            amount = raw[18]
            assert isinstance(amount, int)
            expected[index] = (
                text(raw[0]),
                text(raw[1]),
                text(raw[2]),
                text(raw[3]),
                text(raw[4]),
                text(raw[5]),
                text(raw[6]),
                text(raw[7]),
                text(raw[8]),
                text(raw[9]),
                text(raw[10]),
                text(raw[11]),
                text(raw[12]).replace("and The Humber", "and the Humber"),
                text(raw[13]),
                amount * 1000,
            )
    assert actual == expected
    assert len(actual) == 20864


def test_dwp_source_cells_match_workbook(
    results: duckdb.DuckDBPyConnection,
) -> None:
    expected = {}
    with closing(
        load_workbook(paths.RAW / "dwp.xlsx", read_only=True, data_only=True)
    ) as book:
        rows = list(book["Table 1a"].iter_rows(max_row=80, values_only=True))
    for index, row in enumerate(rows[4:], 5):
        label = str(row[1]).strip()
        if label.lower().startswith("of which"):
            continue
        amount = None if row[80] is None else round(Decimal(str(row[80])) * 1_000_000)
        expected[f"Table 1a!CC{index}"] = (label, amount, index == 80)
    actual = {
        source_cell: (benefit, amount, is_total)
        for source_cell, benefit, amount, is_total in results.sql(
            "select source_cell, benefit, amount_gbp, is_total from benefits"
        ).fetchall()
    }
    assert actual == expected
    assert len(actual) == 63


def test_hmrc_source_cells_match_ods(results: duckdb.DuckDBPyConnection) -> None:
    with ZipFile(paths.RAW / "hmrc.ods") as archive:
        root = ElementTree.fromstring(archive.read("content.xml"))
    ns = "{urn:oasis:names:tc:opendocument:xmlns:table:1.0}"
    sheet = next(
        table
        for table in root.iter(ns + "table")
        if table.get(ns + "name") == "Receipts_Annually"
    )
    rows = sheet.findall(".//{*}table-row")
    labels = ["".join(cell.itertext()).strip() for cell in rows[5]]
    values = ["".join(cell.itertext()).strip() for cell in rows[25]]
    assert values[0] == "2025 to 2026"
    assert len(labels) == len(values) == 48
    actual = results.sql("select tax, source_cell, amount_gbp from tax_cash").fetchall()
    assert len(actual) == 45
    for tax, source_cell, amount in actual:
        sheet_name, cell = source_cell.split("!")
        assert sheet_name == "Receipts_Annually"
        match = re.fullmatch(r"([A-Z]+)(\d+)", cell)
        assert match
        column, row = match.groups()
        assert int(row) == 26
        index = column_index_from_string(column) - 1
        raw = values[index]
        expected = None if raw == "[X]" else int(raw.replace(",", "")) * 1_000_000
        assert tax == labels[index]
        assert amount == expected


def test_function_source_cells_match_workbook(
    results: duckdb.DuckDBPyConnection,
) -> None:
    actual = results.sql(
        "select source_cell, label, amount_gbp from spending_by_function"
    ).fetchall()
    assert len(actual) == 115
    with closing(load_workbook(paths.RAW / "functions.xlsx", data_only=True)) as book:
        sheet = book["5_2"]
        for source_cell, label, amount in actual:
            row = int(source_cell.removeprefix("5_2!G"))
            raw = sheet[f"G{row}"].value
            expected = None if raw == "-" else int(str(raw)) * 1_000_000
            assert label == str(sheet[f"B{row}"].value).strip()
            assert amount == expected
