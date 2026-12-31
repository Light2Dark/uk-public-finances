from pathlib import Path

import duckdb
import pytest
from openpyxl import Workbook

from public_finances.parsers.oscar import import_oscar
from public_finances.parsers.pesa import import_functions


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
