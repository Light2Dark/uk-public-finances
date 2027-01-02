"""Export cached ONS worksheet values, preserving Excel coordinates."""

import json
import warnings
from contextlib import closing
from pathlib import Path

from openpyxl import load_workbook
from openpyxl.utils import get_column_letter

from public_finances import paths
from public_finances.sources import registry


def export(target: Path = paths.WEB_WORKBOOK_DATA) -> None:
    ons = registry()["ons"]
    if not ons.archive or not ons.bulletin:
        raise ValueError("Missing ONS archive or bulletin")
    source = paths.repo_path(ons.archive)
    ons.verify(source.read_bytes(), archive=True)
    target.mkdir(exist_ok=True, parents=True)
    with warnings.catch_warnings():
        warnings.filterwarnings("ignore", message="Print area cannot be set")
        book = load_workbook(source, read_only=True, data_only=True)
        index: dict[str, dict[str, str]] = {}
        with closing(book):
            for sheet in book:
                name = sheet.title.strip()
                labels: dict[str, str] = {}
                formats: dict[str, str] = {}
                rows = []
                for i, cells in enumerate(sheet.iter_rows(), 1):
                    row = [cell.value for cell in cells]
                    for cell in cells:
                        if (
                            isinstance(cell.value, (float, int))
                            and cell.number_format != "#,##0"
                        ):
                            formats[cell.coordinate] = cell.number_format
                    while row and row[-1] is None:
                        row.pop()
                    rows.append(row)
                    for j, value in enumerate(row, 1):
                        if isinstance(value, str) and value.strip():
                            labels[f"{get_column_letter(j)}{i}"] = " ".join(
                                value.split()
                            )
                while rows and not rows[-1]:
                    rows.pop()
                index[name] = labels
                (target / f"{name}.json").write_text(
                    json.dumps({"rows": rows, "formats": formats}, default=str)
                )
    metadata = {
        "release": ons.release,
        "publicationDate": ons.publication_date,
        "bulletin": ons.bulletin,
        "archive": source.name,
    }
    (target / "metadata.json").write_text(json.dumps(metadata))
    (target / "index.json").write_text(json.dumps(index))


if __name__ == "__main__":
    export()
