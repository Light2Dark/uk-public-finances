import argparse
import csv
import hashlib
import json
import re
import tempfile
import tomllib
from datetime import UTC, datetime
from pathlib import Path
from urllib.request import urlopen

import duckdb
from openpyxl import load_workbook
from openpyxl.utils import get_column_letter

from public_finances.detail import import_benefits, import_cra, import_hmrc
from public_finances.functions import import_functions

RAW = Path("data/raw")
OUTPUT = Path("data/uk/2025-26")
BUDGETS = {
    5: ("Resource DEL", 8),
    6: ("Capital DEL", 30),
    7: ("Resource Departmental AME", 19),
    8: ("Capital Departmental AME", 37),
}


def fetch() -> None:
    RAW.mkdir(parents=True, exist_ok=True)
    sources = tomllib.loads(Path("sources.toml").read_text())
    for name, source in sources.items():
        path = RAW / (name + Path(source["url"]).suffix)
        if not path.exists():
            with urlopen(source["url"], timeout=60) as response:
                content = response.read()
            if hashlib.sha256(content).hexdigest() != source["sha256"]:
                raise ValueError(f"New release or corrupt download for {name}")
            path.write_bytes(content)
        if hashlib.sha256(path.read_bytes()).hexdigest() != source["sha256"]:
            raise ValueError(f"Unexpected local checksum for {name}")
        source["bytes"] = path.stat().st_size
        source["saved_at"] = datetime.fromtimestamp(
            path.stat().st_mtime, UTC
        ).isoformat()
    (RAW / "manifest.json").write_text(json.dumps(sources, indent=2))


def import_oscar(db: duckdb.DuckDBPyConnection) -> None:
    workbook = load_workbook(RAW / "oscar.xlsx", read_only=True, data_only=True)
    try:
        with tempfile.NamedTemporaryFile(mode="w", newline="") as staging:
            writer = csv.writer(staging)
            rows = iter(workbook.worksheets[0].values)
            headers = next(rows)
            if len(headers) != 91 or len(set(headers)) != 91:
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


def import_pesa(db: duckdb.DuckDBPyConnection) -> None:
    annex = load_workbook(RAW / "annex.xlsx", data_only=True)["E_1"]
    chapter = load_workbook(RAW / "chapter1.xlsx", data_only=True)["Table_1_1"]
    if chapter["F4"].value != "2025-26":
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


def import_november(db: duckdb.DuckDBPyConnection) -> None:
    book = load_workbook(RAW / "november.xlsx", data_only=True)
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
        if sheet["F4"].value != "2025-26":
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


def build() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with duckdb.connect() as db:
        import_oscar(db)
        import_functions(db, RAW / "functions.xlsx")
        import_pesa(db)
        import_november(db)
        db.execute(Path("sql/budgets.sql").read_text())
        db.execute(Path("sql/supplements.sql").read_text())
        db.execute(Path("sql/scotland.sql").read_text())
        db.execute(Path("sql/accounts.sql").read_text())
        db.execute(Path("sql/boundaries.sql").read_text())
        import_cra(db, RAW)
        import_benefits(db, RAW)
        import_hmrc(db, RAW)
        db.execute(Path("sql/detail.sql").read_text())
        reports = (
            "financing",
            "programme_summary",
            "programmes",
            "programme_costs",
            "regional_spending",
            "cra_controls",
            "tax_cash",
            "benefits",
            "reconciliation",
            "bridge",
            "supplements",
            "supplemented",
            "scotland",
            "scotland_offsets",
            "central_accounts",
            "local_accounts",
            "spending_by_function",
            "sector_accounts",
            "boundaries",
            "boundary_rows",
            "scotland_sensitivity",
        )
        for table in ("oscar", "pesa", "classified", "november", *reports):
            db.table(table).write_parquet(str(OUTPUT / f"{table}.parquet"))
        for report in reports:
            db.table(report).write_csv(str(OUTPUT / f"{report}.csv"), header=True)
        print("Budget | OSCAR | PESA | OSCAR minus PESA (GBP)")
        for row in db.sql(
            "select budget, calculated_gbp, official_gbp, difference_gbp from reconciliation where department='Total for all departments'"
        ).fetchall():
            budget, calculated, official, difference = row
            print(f"{budget} | {calculated:,} | {official:,} | {difference:+,}")
        print(f"Supplemented comparison: {OUTPUT / 'supplemented.csv'}")
        print(f"Report: {OUTPUT / 'reconciliation.csv'}")
        print(f"November comparison: {OUTPUT / 'bridge.csv'}")


def main() -> None:
    parser = argparse.ArgumentParser(description="UK departmental outturn 2025–26")
    parser.add_argument("command", choices=["fetch", "run"])
    args = parser.parse_args()
    fetch()
    if args.command == "run":
        build()
