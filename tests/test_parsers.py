from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

import duckdb
import pytest
from openpyxl import Workbook

from public_finances.parsers.cra import import_cra
from public_finances.parsers.dwp import import_benefits
from public_finances.parsers.hmrc import import_hmrc
from public_finances.parsers.oscar import import_oscar
from public_finances.parsers.pesa import import_functions, import_november

HMRC_DETAILS = {
    4: "Pay As You Earn Income Tax",
    5: "Self-Assessment Income Tax",
    9: "PAYE NIC1",
    10: "PAYE NIC1",
    11: "SA NIC2&4",
    14: "Offshore",
}


def hmrc_ods(
    path: Path,
    *,
    period: str = "2025 to 2026",
    total_label: str = "Total HMRC Receipts",
    values: list[str] | None = None,
) -> None:
    table_ns = "urn:oasis:names:tc:opendocument:xmlns:table:1.0"
    text_ns = "urn:oasis:names:tc:opendocument:xmlns:text:1.0"
    root = ElementTree.Element("document")
    table = ElementTree.SubElement(
        root, f"{{{table_ns}}}table", {f"{{{table_ns}}}name": "Receipts_Annually"}
    )

    def add_row(cells: list[str]) -> None:
        row = ElementTree.SubElement(table, f"{{{table_ns}}}table-row")
        for value in cells:
            cell = ElementTree.SubElement(row, f"{{{table_ns}}}table-cell")
            if value:
                ElementTree.SubElement(cell, f"{{{text_ns}}}p").text = value

    for index in range(26):
        if index == 5:
            cells = [""] * 48
            cells[2] = total_label
            for cell_index, label in HMRC_DETAILS.items():
                cells[cell_index] = label
            add_row(cells)
        elif index == 25:
            cells = list(values) if values is not None else ["1"] * 48
            cells[0] = period
            add_row(cells)
        else:
            add_row([])
    with ZipFile(path, "w") as archive:
        archive.writestr("content.xml", ElementTree.tostring(root))


def test_wrong_period(tmp_path: Path) -> None:
    book = Workbook()
    sheet = book.create_sheet("5_2")
    sheet["G5"] = "2024-25"
    path = tmp_path / "wrong.xlsx"
    book.save(path)
    with duckdb.connect() as db, pytest.raises(ValueError, match="2025-26"):
        import_functions(db, path)


def test_wrong_oscar_header_with_correct_width(tmp_path: Path) -> None:
    book = Workbook()
    book.worksheets[0].append(["YEAR_NO", *(str(i) for i in range(90))])
    book.save(tmp_path / "oscar.xlsx")
    with duckdb.connect() as db, pytest.raises(ValueError, match="OSCAR columns"):
        import_oscar(db, tmp_path)


def test_wrong_oscar_period(tmp_path: Path) -> None:
    book = Workbook()
    sheet = book.worksheets[0]
    sheet.append(
        [
            "YEAR_NO",
            "YEAR_SHORT_NAME",
            *(f"COL{i}" for i in range(2, 89)),
            "AMOUNT",
            "DATA_EFFECTIVE_DATETIME",
        ]
    )
    sheet.append(["202426", "202426", *(["x"] * 87), 123, ""])
    book.save(tmp_path / "oscar.xlsx")
    with (
        duckdb.connect() as db,
        pytest.raises(ValueError, match="Unexpected OSCAR period"),
    ):
        import_oscar(db, tmp_path)


def test_wrong_cra_period(tmp_path: Path) -> None:
    book = Workbook()
    sheet = book.create_sheet("CRA 2026 database")
    sheet.append(
        [
            "Department Name",
            "Organisation Name",
            "CRA Segment Code",
            "CRA Segment Name",
            "COFOG Level 0",
            "HMT Function",
            "COFOG Level 1",
            "HMT Subfunction",
            "ID/non-ID",
            "CAP or CUR",
            "CG, LG, PC, BOE, PSP",
            "Allocated by HMT or DEPT",
            "ITL Region",
            "Country",
            "",
            "",
            "",
            "",
            "2024-25",
        ]
    )
    book.save(tmp_path / "cra.xlsx")
    with (
        duckdb.connect() as db,
        pytest.raises(ValueError, match="Unexpected CRA period"),
    ):
        import_cra(db, tmp_path)


def test_wrong_dwp_period(tmp_path: Path) -> None:
    book = Workbook()
    sheet = book.create_sheet("Table 1a")
    sheet["B80"] = "Total benefit expenditure"
    sheet["CC2"] = "2024/25"
    sheet["CC3"] = "Outturn"
    book.save(tmp_path / "dwp.xlsx")
    with (
        duckdb.connect() as db,
        pytest.raises(ValueError, match="Unexpected DWP period"),
    ):
        import_benefits(db, tmp_path)


def test_missing_dwp_control(tmp_path: Path) -> None:
    book = Workbook()
    book.create_sheet("Table 1a")
    book.save(tmp_path / "dwp.xlsx")
    with (
        duckdb.connect() as db,
        pytest.raises(ValueError, match="Missing DWP benefit control"),
    ):
        import_benefits(db, tmp_path)


def test_wrong_november_period(tmp_path: Path) -> None:
    book = Workbook()
    sheet = book.create_sheet("Table_2")
    sheet["A31"] = "Total Resource DEL"
    sheet["F4"] = "2024-25"
    book.save(tmp_path / "november.xlsx")
    with duckdb.connect() as db, pytest.raises(ValueError, match="Unexpected period"):
        import_november(db, tmp_path)


def test_hmrc_maps_annual_cells(tmp_path: Path) -> None:
    values = ["2025 to 2026", *(str(i) for i in range(1, 48))]
    hmrc_ods(tmp_path / "hmrc.ods", values=values)
    with duckdb.connect() as db:
        import_hmrc(db, tmp_path)
        assert db.sql(
            "select level, source_cell, amount_gbp from tax_cash where tax='Total HMRC Receipts'"
        ).fetchall() == [("total", "Receipts_Annually!C26", 2_000_000)]
        assert db.sql(
            "select level, source_cell, amount_gbp from tax_cash where tax='Pay As You Earn Income Tax'"
        ).fetchall() == [("detail", "Receipts_Annually!E26", 4_000_000)]
        assert db.sql("select count(*) from tax_cash").fetchall() == [(45,)]


def test_wrong_hmrc_layout(tmp_path: Path) -> None:
    hmrc_ods(tmp_path / "hmrc.ods", period="2024 to 2025")
    with (
        duckdb.connect() as db,
        pytest.raises(ValueError, match="Unexpected HMRC layout"),
    ):
        import_hmrc(db, tmp_path)
