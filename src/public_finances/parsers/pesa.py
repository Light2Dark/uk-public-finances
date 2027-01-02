import re
from contextlib import closing
from pathlib import Path

import duckdb
from openpyxl import load_workbook
from openpyxl.utils import get_column_letter

from public_finances.models import YEAR, Budget

BUDGETS: dict[int, tuple[Budget, int]] = {
    5: ("Resource DEL", 8),
    6: ("Capital DEL", 30),
    7: ("Resource Departmental AME", 19),
    8: ("Capital Departmental AME", 37),
}


def import_pesa(db: duckdb.DuckDBPyConnection, raw: Path) -> None:
    with (
        closing(load_workbook(raw / "annex.xlsx", data_only=True)) as annex_book,
        closing(load_workbook(raw / "chapter1.xlsx", data_only=True)) as chapter_book,
    ):
        annex = annex_book["E_1"]
        chapter = chapter_book["Table_1_1"]
        if chapter["F4"].value != YEAR:
            raise ValueError("Unexpected Chapter 1 period")
        db.execute("""create table pesa(department varchar, budget varchar, annex_cell varchar,
            official_gbp bigint, chapter_cell varchar, chapter_gbp bigint)""")
        for row, (budget, control) in BUDGETS.items():
            if (
                annex[f"B{row}"].value != budget
                or annex[f"AA{row}"].value != chapter[f"F{control}"].value
            ):
                raise ValueError(f"Inconsistent PESA tables for {budget}")
            for col in range(3, 28):
                letter = get_column_letter(col)
                value = annex[f"{letter}{row}"].value
                if value != "-" and not isinstance(value, int):
                    raise ValueError(f"Unexpected amount at {letter}{row}")
                db.execute(
                    "insert into pesa values (?,?,?,?,?,?)",
                    [
                        annex[f"{letter}3"].value,
                        budget,
                        f"{letter}{row}",
                        None if value == "-" else int(str(value)) * 1_000_000,
                        f"F{control}",
                        int(str(chapter[f"F{control}"].value)) * 1_000_000,
                    ],
                )


def import_november(db: duckdb.DuckDBPyConnection, raw: Path) -> None:
    with closing(load_workbook(raw / "november.xlsx", data_only=True)) as book:
        db.execute("""create table november(department varchar, budget varchar,
            source_cell varchar, amount_gbp bigint)""")
        for number, total_row in [(2, 31), (3, 31), (4, 30), (5, 29)]:
            sheet = book[f"Table_{number}"]
            total = str(sheet[f"A{total_row}"].value)
            budget = next(
                name
                for name, _ in BUDGETS.values()
                if total.casefold() == f"total {name}".casefold()
            )
            if sheet["F4"].value != YEAR:
                raise ValueError(f"Unexpected period in {sheet.title}")
            for row in range(7, total_row + 1):
                label = re.sub(r" \(\d+\)$", "", str(sheet[f"A{row}"].value).strip())
                if row == total_row:
                    label = "Total for all departments"
                elif label.startswith("MHCLG - "):
                    label = "Housing, Communities and Local Government"
                value = sheet[f"F{row}"].value
                if value != "-" and not isinstance(value, int):
                    raise ValueError(f"Unexpected amount in {sheet.title}!F{row}")
                db.execute(
                    "insert into november values (?,?,?,?)",
                    [
                        label,
                        budget,
                        f"{sheet.title}!F{row}",
                        None if value == "-" else int(str(value)) * 1_000_000,
                    ],
                )


def import_functions(db: duckdb.DuckDBPyConnection, source: Path) -> None:
    with closing(load_workbook(source, data_only=True)) as book:
        sheet = book["5_2"]
        if sheet["G5"].value != YEAR or sheet["G6"].value != "outturn":
            raise ValueError(f"Expected {YEAR} outturn in PESA 5.2")
        db.execute("""create table spending_by_function(
            spending_function varchar, label varchar, level varchar,
            source_cell varchar primary key, amount_gbp bigint)""")
        group = ""
        headers = dict(
            zip(
                (7, 21, 28, 38, 57, 65, 75, 80, 88, 100, 122),
                (
                    "1.",
                    "2.",
                    "3.",
                    "4.",
                    "5.",
                    "6.",
                    "7.",
                    "8.",
                    "9.",
                    "10.",
                    "EU transactions",
                ),
                strict=True,
            )
        )
        for row in range(7, 134):
            label = str(sheet[f"B{row}"].value).strip()
            if row in headers:
                if not label.startswith(headers[row]):
                    raise ValueError(f"Unexpected function at B{row}")
                group = re.sub(r"\s*\(\d+\)$", "", label).strip()
                continue
            if row == 124:
                continue
            if row >= 131:
                group = "Public sector"
                level = "adjustment" if row == 132 else "control"
            elif label.startswith("Total"):
                level = "function"
            elif label.lower().startswith("of which") or row in (125, 126, 127):
                level = "detail"
            else:
                level = "subfunction"
            value = sheet[f"G{row}"].value
            if value != "-" and not isinstance(value, int):
                raise ValueError(f"Unexpected PESA value at G{row}")
            db.execute(
                "insert into spending_by_function values (?,?,?,?,?)",
                [
                    group,
                    label,
                    level,
                    f"5_2!G{row}",
                    None if value == "-" else int(str(value)) * 1000000,
                ],
            )
