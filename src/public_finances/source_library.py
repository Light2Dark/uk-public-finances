"""Build content-addressed, individually loadable worksheets for the web library."""

import csv
import gzip
import hashlib
import json
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

from openpyxl import load_workbook

from public_finances.sources import fetch, registry

RAW = Path("data/raw")
PUBLIC = Path("web/public/source-data")
INDEX = Path("web/src/workbook-data/library.json")


def ods(path: Path):
    with ZipFile(path) as archive:
        root = ElementTree.fromstring(archive.read("content.xml"))
    ns = "{urn:oasis:names:tc:opendocument:xmlns:table:1.0}"
    for table in root.iter(ns + "table"):
        rows = []
        for row in table.iter(ns + "table-row"):
            values = []
            for cell in row:
                value = " ".join("".join(p.itertext()) for p in cell.findall("{*}p"))
                values.extend(
                    [value or None]
                    * min(1024, int(cell.get(ns + "number-columns-repeated", "1")))
                )
            while values and values[-1] is None:
                values.pop()
            rows.extend(
                [values] * min(1000, int(row.get(ns + "number-rows-repeated", "1")))
            )
        yield table.attrib[ns + "name"], rows


def worksheets(path: Path):
    if path.suffix == ".ods":
        yield from ods(path)
        return
    book = load_workbook(path, read_only=True, data_only=True)
    try:
        for sheet in book:
            rows = []
            for cells in sheet.values:
                values = list(cells)
                while values and values[-1] is None:
                    values.pop()
                rows.append(values)
            yield sheet.title, rows
    finally:
        book.close()


def export() -> None:
    fetch(RAW)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    INDEX.parent.mkdir(parents=True, exist_ok=True)
    library = {}
    for key, source in registry().items():
        path = RAW / (key + Path(source.url).suffix)
        digest = source.archive_sha256 or source.sha256
        directory = PUBLIC / digest
        directory.mkdir(exist_ok=True)
        manifest = directory / "sheets.json"
        cached = json.loads(manifest.read_text()) if manifest.exists() else None
        if cached is None or any(
            not (directory / f"{i}.bin").is_file() for i in range(len(cached))
        ):
            names = []
            if key != "ons":
                for name, rows in worksheets(path):
                    while rows and not rows[-1]:
                        rows.pop()
                    if not rows:
                        continue
                    data = json.dumps(rows, default=str, separators=(",", ":")).encode()
                    (directory / f"{len(names)}.bin").write_bytes(
                        gzip.compress(data, compresslevel=3)
                    )
                    names.append(name)
            manifest.write_text(json.dumps(names))
        library[key] = {
            "date": source.publication_date,
            "release": source.release,
            "url": source.url,
            "sha256": digest,
            "sheets": json.loads(manifest.read_text()),
        }
    for key, name in [
        ("capital", "ons_capital_2025_26"),
        ("mod", "mod_operations_2025_26"),
        ("reserve", "scotland_reserve"),
    ]:
        path = Path(f"mappings/{name}.csv")
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        directory = PUBLIC / digest
        directory.mkdir(exist_ok=True)
        with path.open() as file:
            data = json.dumps(list(csv.reader(file))).encode()
        (directory / "0.bin").write_bytes(gzip.compress(data))
        (directory / path.name).write_bytes(path.read_bytes())
        library[key] = {
            "date": {
                "capital": "2026-12-22",
                "mod": "2026-07-15",
                "reserve": "2026-09-29",
            }[key],
            "release": "2026",
            "url": f"/source-data/{digest}/{path.name}",
            "sha256": digest,
            "sheets": ["Extract"],
        }
    INDEX.write_text(json.dumps(library))


if __name__ == "__main__":
    export()
