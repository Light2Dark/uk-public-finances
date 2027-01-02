"""Rebuild the five-year service comparison from the November 2026 release."""

import json
from contextlib import closing
from dataclasses import asdict, dataclass, field
from pathlib import Path

from openpyxl import load_workbook

from public_finances import paths
from public_finances.models import YEAR
from public_finances.parsers.cra import (
    CRA_SEGMENT_COLUMN,
    CRA_SHEET,
    CRA_YEAR_COLUMNS,
)
from public_finances.sources import registry, source_path

YEARS = ("2021-22", "2022-23", "2023-24", "2024-25", YEAR)
GROUPS = {"HOF034": "SUB030101", "ESC066": "SUB040300"}
VISA = {
    "2021-22": {"ESA-P131"},
    "2022-23": set(),
    "2023-24": {"ESA-D59", "ESA-D61R"},
    "2024-25": {"ESA-D59", "ESA-D61R"},
    YEAR: {"ESA-D29"},
}
HOF034_ROW = 29204
TARGET = paths.WEB_SPENDING / "service-history.json"


@dataclass
class Entry:
    row: int
    esa: str
    amount: int


@dataclass
class Comparison:
    year: str
    org: str
    url: str
    oscar: int = 0
    cra: int = 0
    entries: list[Entry] = field(default_factory=list)


def build(target: Path = TARGET) -> None:
    sources = registry()
    records: dict[tuple[str, str], Comparison] = {}
    for year in YEARS:
        key = "oscar" if year == YEAR else f"oscar_{year}"
        path = source_path(paths.RAW, key, sources[key])
        sources[key].verify(path.read_bytes())
        for org in GROUPS:
            records[year, org] = Comparison(year, org, sources[key].url)
        with closing(load_workbook(path, read_only=True, data_only=True)) as book:
            rows = iter(book.worksheets[0].values)
            columns = {name: i for i, name in enumerate(next(rows))}
            for index, row in enumerate(rows, 2):
                org = str(row[columns["ORGANISATION_CODE"]])
                if (
                    org not in GROUPS
                    or row[columns["SUB_FUNCTION_CODE"]] != GROUPS[org]
                ):
                    continue
                item = records[year, org]
                amount = int(str(row[columns["AMOUNT"]])) * 1000
                current = row[columns["TES_CODE"]] == "TES CURRENT"
                if current:
                    item.oscar += amount
                segment = row[columns["SEGMENT_L4_CODE"]]
                esa = str(row[columns["ESA_CODE"]])
                if (
                    org == "ESC066"
                    and current
                    and segment == "X066A099"
                    and esa == "ESA-P2"
                    and row[columns["CHART_OF_ACCOUNTS_L5_LONG_NAME"]]
                    == "EXP - PURCHASE OF GOODS/SERVICES - OTHER"
                ):
                    item.entries.append(Entry(index, esa, -amount))
                if (
                    org == "HOF034"
                    and not current
                    and segment == "X034A149"
                    and esa in VISA[year]
                    and (year != YEAR or index == HOF034_ROW)
                ):
                    item.entries.append(Entry(index, esa, amount))
    path = source_path(paths.RAW, "cra", sources["cra"])
    sources["cra"].verify(path.read_bytes())
    with closing(load_workbook(path, read_only=True, data_only=True)) as book:
        regional = iter(book[CRA_SHEET].values)
        if tuple(next(regional)[CRA_YEAR_COLUMNS]) != YEARS:
            raise ValueError("Unexpected CRA periods")
        for row in regional:
            code = str(row[CRA_SEGMENT_COLUMN])
            org = code.split("-")[0]
            if org in GROUPS and code.endswith(GROUPS[org]) and "-TES_CUR-" in code:
                for year, value in zip(YEARS, row[CRA_YEAR_COLUMNS], strict=True):
                    records[year, org].cra += int(str(value or 0)) * 1000
    target.write_text(
        json.dumps([asdict(r) for r in records.values()], indent=2) + "\n"
    )


if __name__ == "__main__":
    build()
