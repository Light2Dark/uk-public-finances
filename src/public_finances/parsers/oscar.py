import csv
import tempfile
from pathlib import Path

import duckdb
from openpyxl import load_workbook

from public_finances.models import YEAR

OSCAR_COLUMNS = 91
OSCAR_AMOUNT_COLUMN = 89


def import_oscar(db: duckdb.DuckDBPyConnection, raw: Path) -> None:
    workbook = load_workbook(raw / "oscar.xlsx", read_only=True, data_only=True)
    try:
        with tempfile.NamedTemporaryFile(mode="w", newline="") as staging:
            writer = csv.writer(staging)
            rows = iter(workbook.worksheets[0].values)
            headers = next(rows)
            if (
                len(headers) != OSCAR_COLUMNS
                or len(set(headers)) != OSCAR_COLUMNS
                or headers[OSCAR_AMOUNT_COLUMN] != "AMOUNT"
                or headers[0] != "YEAR_NO"
            ):
                raise ValueError("Unexpected OSCAR columns")
            writer.writerow(["source_row", *headers])
            period = YEAR.replace("-", "")
            for index, row in enumerate(rows, 2):
                if (
                    len(row) != OSCAR_COLUMNS
                    or str(row[0]) != period
                    or str(row[1]) != period
                ):
                    raise ValueError("Unexpected OSCAR period or row width")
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
