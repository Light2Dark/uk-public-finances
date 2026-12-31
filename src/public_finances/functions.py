from pathlib import Path

import duckdb
from openpyxl import load_workbook


def import_functions(db: duckdb.DuckDBPyConnection, source: Path) -> None:
    sheet = load_workbook(source, data_only=True)["5_2"]
    db.execute("""create table spending_by_function(
        spending_function varchar, label varchar, level varchar,
        source_cell varchar primary key, amount_gbp bigint)""")
    group = ""
    for row in range(7, 134):
        label = str(sheet[f"B{row}"].value).strip()
        if row in (7, 21, 28, 38, 57, 65, 75, 80, 88, 100, 122):
            group = label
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
