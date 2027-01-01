import tempfile
from pathlib import Path

import duckdb

from public_finances import paths
from public_finances.catalog import DATASETS
from public_finances.parsers.cra import import_cra
from public_finances.parsers.dwp import import_benefits
from public_finances.parsers.hmrc import import_hmrc
from public_finances.parsers.ons import extract
from public_finances.parsers.oscar import import_oscar
from public_finances.parsers.pesa import import_functions, import_november, import_pesa
from public_finances.reporting import publish

RAW = paths.RAW
OUTPUT = paths.OUTPUT
SQL = paths.SQL


def validate(db: duckdb.DuckDBPyConnection) -> None:
    for script in ("completeness", "accounting"):
        db.execute((SQL / "validation" / f"{script}.sql").read_text())
    for dataset in DATASETS:
        if db.table(dataset.name).count("*").fetchall()[0][0] != dataset.rows:
            raise ValueError(f"Unexpected row count for {dataset.name}")


def build(raw: Path, output: Path) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    with (
        tempfile.TemporaryDirectory(dir=output.parent) as directory,
        duckdb.connect() as db,
    ):
        root = paths.ROOT.as_posix().replace("'", "''")
        db.execute(f"SET file_search_path = '{root}'")
        stage = Path(directory)
        snapshot = stage / "ons.csv"
        extract(raw / "ons.xlsx", snapshot)
        if snapshot.read_bytes() != paths.ONS_SNAPSHOT.read_bytes():
            raise ValueError("ONS snapshot differs from archived workbook")
        snapshot.unlink()
        import_oscar(db, raw)
        import_functions(db, raw / "functions.xlsx")
        import_pesa(db, raw)
        import_november(db, raw)
        import_cra(db, raw)
        import_benefits(db, raw)
        import_hmrc(db, raw)
        for script in (
            "transformations/classify",
            "transformations/accounts",
            "transformations/detail",
            "reconciliation/services",
            "reconciliation/budgets",
            "reconciliation/supplements",
            "reconciliation/scotland",
            "reconciliation/boundaries",
        ):
            db.execute((SQL / f"{script}.sql").read_text())
        validate(db)
        publish(db, stage)
        output.mkdir(exist_ok=True)
        for file in stage.iterdir():
            file.replace(output / file.name)
