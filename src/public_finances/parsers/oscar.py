import csv
import tempfile
from pathlib import Path

import duckdb
from openpyxl import load_workbook


def import_oscar(db: duckdb.DuckDBPyConnection, raw: Path) -> None:
    workbook = load_workbook(raw / "oscar.xlsx", read_only=True, data_only=True)
    try:
        with tempfile.NamedTemporaryFile(mode="w", newline="") as staging:
            writer = csv.writer(staging)
            rows = iter(workbook.worksheets[0].values)
            headers = next(rows)
            if (
                len(headers) != 91
                or len(set(headers)) != 91
                or headers[89] != "AMOUNT"
                or headers[0] != "YEAR_NO"
            ):
                raise ValueError("Unexpected OSCAR columns")
            writer.writerow(["source_row", *headers])
            for index, row in enumerate(rows, 2):
                writer.writerow([index, *row])
            staging.flush()
            db.execute(
                """create table oscar as
                select * replace (source_row::integer as source_row, amount::bigint as amount)
                from read_csv(?, header=true, all_varchar=true, parallel=false)""",
                [staging.name],
            )
    finally:
        workbook.close()
