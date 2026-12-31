import csv
import tempfile
from decimal import Decimal
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

import duckdb
from openpyxl import load_workbook
from openpyxl.utils import get_column_letter


def import_cra(db: duckdb.DuckDBPyConnection, raw: Path) -> None:
    book = load_workbook(raw / "cra.xlsx", read_only=True, data_only=True)
    rows = iter(book["CRA 2026 database"].values)
    if next(rows)[18] != "2025-26":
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
            writer.writerow([index, *row[:14], value * 1000])
        staging.flush()
        db.execute(
            "create table regional_spending as select * from read_csv(?,header=true)",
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


def import_benefits(db: duckdb.DuckDBPyConnection, raw: Path) -> None:
    book = load_workbook(raw / "dwp.xlsx", read_only=True, data_only=True)
    rows = list(book["Table 1a"].iter_rows(max_row=80, values_only=True))
    if (rows[1][80], rows[2][80]) != ("2025/26", "Outturn"):
        raise ValueError("Unexpected DWP period")
    db.execute(
        "create table benefits(benefit varchar,source_cell varchar,amount_gbp bigint,is_total boolean)"
    )
    for index, row in enumerate(rows[4:], 5):
        label = str(row[1]).strip()
        if label.lower().startswith("of which") or row[80] is None:
            continue
        amount = round(Decimal(str(row[80])) * 1000000)
        db.execute(
            "insert into benefits values (?,?,?,?)",
            [label, f"Table 1a!CC{index}", amount, index == 80],
        )
    book.close()


def import_hmrc(db: duckdb.DuckDBPyConnection, raw: Path) -> None:
    with ZipFile(raw / "hmrc.ods") as archive:
        root = ElementTree.fromstring(archive.read("content.xml"))
    ns = "{urn:oasis:names:tc:opendocument:xmlns:table:1.0}"
    sheet = next(
        t for t in root.iter(ns + "table") if t.get(ns + "name") == "Receipts_Annually"
    )
    rows = sheet.findall(".//{*}table-row")
    labels, values = (["".join(c.itertext()).strip() for c in rows[i]] for i in (5, 25))
    if values[0] != "2025 to 2026" or len(values) != 48:
        raise ValueError("Unexpected HMRC layout")
    db.execute(
        "create table tax_cash(tax varchar,level varchar,source_cell varchar,amount_gbp bigint)"
    )
    for index in range(2, 47):
        level = (
            "total"
            if index == 2
            else "detail"
            if index in (4, 5, 9, 10, 11, 14)
            else "tax"
        )
        value = values[index]
        amount = None if value == "[X]" else int(value.replace(",", "")) * 1000000
        db.execute(
            "insert into tax_cash values (?,?,?,?)",
            [
                labels[index],
                level,
                f"Receipts_Annually!{get_column_letter(index + 1)}26",
                amount,
            ],
        )
