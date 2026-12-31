import argparse
import csv
import hashlib
import json
import tempfile
import tomllib
from datetime import UTC, datetime
from pathlib import Path
from urllib.request import urlopen

import duckdb
from openpyxl import load_workbook
from openpyxl.utils import get_column_letter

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
        path = RAW / f"{name}.xlsx"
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


def build() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with duckdb.connect() as db:
        import_oscar(db)
        import_pesa(db)
        db.execute(Path("sql/budgets.sql").read_text())
        for table in ("oscar", "pesa", "classified", "reconciliation"):
            db.table(table).write_parquet(str(OUTPUT / f"{table}.parquet"))
        db.table("reconciliation").write_csv(
            str(OUTPUT / "reconciliation.csv"), header=True
        )
        print("Budget | OSCAR | PESA | OSCAR minus PESA (GBP)")
        for row in db.sql(
            "select budget, calculated_gbp, official_gbp, difference_gbp from reconciliation where department='Total for all departments'"
        ).fetchall():
            budget, calculated, official, difference = row
            print(f"{budget} | {calculated:,} | {official:,} | {difference:+,}")
        print(f"Report: {OUTPUT / 'reconciliation.csv'}")


def main() -> None:
    parser = argparse.ArgumentParser(description="UK departmental outturn 2025–26")
    parser.add_argument("command", choices=["fetch", "run"])
    args = parser.parse_args()
    fetch()
    if args.command == "run":
        build()
