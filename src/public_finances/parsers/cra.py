import csv
import tempfile
from pathlib import Path

import duckdb
from openpyxl import load_workbook

from public_finances.models import YEAR


def import_cra(db: duckdb.DuckDBPyConnection, raw: Path) -> None:
    book = load_workbook(raw / "cra.xlsx", read_only=True, data_only=True)
    rows = iter(book["CRA 2026 database"].values)
    headers = next(rows)
    if headers[18] != YEAR or headers[:14] != (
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
    ):
        raise ValueError("Unexpected CRA period")
    with tempfile.NamedTemporaryFile(mode="w", newline="") as staging:
        writer = csv.writer(staging)
        writer.writerow(
            [
                "source_row",
                "department",
                "organisation",
                "segment_code",
                "programme",
                "cofog_function",
                "hmt_function",
                "cofog_subfunction",
                "subfunction",
                "identification",
                "spending_type",
                "sector",
                "allocated_by",
                "region",
                "country",
                "amount_gbp",
            ]
        )
        for index, row in enumerate(rows, 2):
            value = row[18]
            if not isinstance(value, int):
                raise TypeError(f"Invalid CRA amount in S{index}")
            dimensions = list(row[:14])
            dimensions[12] = str(dimensions[12]).replace(
                "and The Humber", "and the Humber"
            )
            writer.writerow([index, *dimensions, value * 1000])
        staging.flush()
        db.execute(
            "create table regional_spending as select * replace(source_row::bigint as source_row,amount_gbp::bigint as amount_gbp) from read_csv(?,header=true,all_varchar=true)",
            [staging.name],
        )
    book.close()
    controls = load_workbook(raw / "regions.xlsx", data_only=True)["A.1a"]
    db.execute(
        "create table cra_controls(label varchar,source_cell varchar,amount_gbp bigint)"
    )
    for row in range(26, 31):
        db.execute(
            "insert into cra_controls values (?,?,?)",
            [
                controls[f"A{row}"].value,
                f"A.1a!F{row}",
                int(str(controls[f"F{row}"].value)) * 1000000,
            ],
        )
