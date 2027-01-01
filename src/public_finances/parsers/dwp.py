from decimal import Decimal
from pathlib import Path

import duckdb
from openpyxl import load_workbook


def import_benefits(db: duckdb.DuckDBPyConnection, raw: Path) -> None:
    book = load_workbook(raw / "dwp.xlsx", read_only=True, data_only=True)
    rows = list(book["Table 1a"].iter_rows(max_row=80, values_only=True))
    if rows[79][1] != "Total benefit expenditure":
        raise ValueError("Missing DWP benefit control")
    if (rows[1][80], rows[2][80]) != ("2025/26", "Outturn"):
        raise ValueError("Unexpected DWP period")
    db.execute(
        "create table benefits(benefit varchar,source_cell varchar,amount_gbp bigint,is_total boolean)"
    )
    for index, row in enumerate(rows[4:], 5):
        label = str(row[1]).strip()
        if label.lower().startswith("of which"):
            continue
        amount = None if row[80] is None else round(Decimal(str(row[80])) * 1000000)
        db.execute(
            "insert into benefits values (?,?,?,?)",
            [label, f"Table 1a!CC{index}", amount, index == 80],
        )
    book.close()
