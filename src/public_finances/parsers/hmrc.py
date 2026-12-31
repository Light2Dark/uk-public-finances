from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

import duckdb
from openpyxl.utils import get_column_letter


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
    detail = {
        4: "Pay As You Earn Income Tax",
        5: "Self-Assessment Income Tax",
        9: "PAYE NIC1",
        10: "PAYE NIC1",
        11: "SA NIC2&4",
        14: "Offshore",
    }
    if labels[2] != "Total HMRC Receipts" or any(
        not labels[i].startswith(label) for i, label in detail.items()
    ):
        raise ValueError("Unexpected HMRC subtotal labels")
    db.execute(
        "create table tax_cash(tax varchar,level varchar,source_cell varchar,amount_gbp bigint)"
    )
    for index in range(2, 47):
        level = "total" if index == 2 else "detail" if index in detail else "tax"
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
