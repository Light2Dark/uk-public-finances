import csv
import json
from pathlib import Path

from openpyxl.utils import coordinate_to_tuple

from public_finances import paths
from public_finances.workbook import export


def test_master_references_match_published_millions(tmp_path: Path) -> None:
    export(tmp_path)
    index = json.loads((tmp_path / "index.json").read_text())
    assert len(index) == 65
    seen = set()
    with paths.ONS_SNAPSHOT.open() as source:
        for record in csv.DictReader(source):
            sheet, cell = record["source_cell"].split("!")
            assert sheet in index
            assert record["source_cell"] not in seen
            seen.add(record["source_cell"])
            rows = json.loads((tmp_path / f"{sheet}.json").read_text())["rows"]
            row, column = coordinate_to_tuple(cell)
            assert rows[row - 1][0] == "Apr 2025 to Mar 2026"
            assert rows[4][column - 1].splitlines()[0].strip() == record["label"]
            assert rows[5][column - 1].strip() == record["series"]
            assert rows[row - 1][column - 1] * 1_000_000 == int(record["amount_gbp"])
    assert len(seen) == 109
