"""Verify external research claims against pinned downloads."""

import argparse
import csv
import hashlib
import re
import tomllib
from contextlib import closing
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from urllib.error import HTTPError, URLError

from openpyxl import load_workbook

from public_finances import paths
from public_finances.sources import download, source_path
from public_finances.sources import registry as source_registry

REGISTRY = paths.RESEARCH_SOURCES
DATA = paths.RESEARCH
OSCAR_ROW = "SCT075"
UKEA_QUARTERS = ("2025 Q2", "2025 Q3", "2025 Q4", "2026 Q1")
UKEA_EXPECTED = {"NMER": 78_200, "NMES": 78_002, "NMFE": 135, "NPPD": 63, "NMFG": 91}
R12_EXPECTED = {
    "combinations": 241,
    "exact": 46,
    "different": 195,
    "max_abs_gbp": 191_107_000,
    "net_gbp": -39_172_000,
}
R13_EXPECTED = {
    "combinations": 239,
    "exact": 221,
    "different": 18,
    "max_abs_gbp": 6_000,
    "net_gbp": -1_000,
}


@dataclass(frozen=True)
class ResearchSource:
    title: str
    filename: str
    url: str
    sha256: str
    size: int
    retrieved: str
    note: str = ""

    def __post_init__(self) -> None:
        date.fromisoformat(self.retrieved)
        if not self.url.startswith("https://"):
            raise ValueError(f"Invalid research URL: {self.url}")
        if not re.fullmatch(r"[0-9a-f]{64}", self.sha256):
            raise ValueError(f"Invalid research checksum: {self.title}")
        if not self.filename or Path(self.filename).name != self.filename:
            raise ValueError(f"Invalid research filename: {self.filename}")
        if self.size <= 0:
            raise ValueError(f"Invalid research size: {self.title}")

    def verify(self, content: bytes) -> None:
        if (
            len(content) != self.size
            or hashlib.sha256(content).hexdigest() != self.sha256
        ):
            raise ValueError(f"Checksum mismatch for {self.url}")


def registry() -> dict[str, ResearchSource]:
    return {
        key: ResearchSource(**values)
        for key, values in tomllib.loads(REGISTRY.read_text()).items()
    }


def fetch(source: ResearchSource) -> Path:
    DATA.mkdir(parents=True, exist_ok=True)
    path = DATA / source.filename
    if path.is_file():
        content = path.read_bytes()
        source.verify(content)
        return path
    try:
        content = download(source.url)
    except (HTTPError, URLError, TimeoutError) as error:
        raise RuntimeError(
            f"Failed to fetch research source {source.title!r}: {error}"
        ) from error
    source.verify(content)
    path.write_bytes(content)
    return path


def build_source(name: str) -> Path:
    source = source_registry()[name]
    path = source_path(paths.RAW, name, source)
    if not path.is_file():
        raise RuntimeError(f"Missing {path}; run `uv run finances fetch` first")
    source.verify(path.read_bytes())
    return path


def scottish_totals(path: Path) -> dict[tuple[str, str], int]:
    totals: dict[tuple[str, str], int] = {}
    with closing(load_workbook(path, read_only=True, data_only=True)) as book:
        rows = book.worksheets[0].iter_rows(values_only=True)
        headers = list(next(rows))
        columns = {str(name): index for index, name in enumerate(headers)}
        org = columns["ORGANISATION_CODE"]
        segment = columns["SEGMENT_L4_CODE"]
        economic = columns["ECONOMIC_BUDGET_CODE"]
        amount = columns["AMOUNT"]
        for row in rows:
            if row[org] != OSCAR_ROW:
                continue
            key = (str(row[segment]), str(row[economic]))
            totals[key] = totals.get(key, 0) + int(str(row[amount]))
    return totals


def compare_oscar(
    monthly: dict[tuple[str, str], int], annual: dict[tuple[str, str], int]
) -> dict[str, int]:
    keys = set(monthly) | set(annual)
    differences = [monthly.get(key, 0) - annual.get(key, 0) for key in keys]
    return {
        "combinations": len(keys),
        "exact": sum(diff == 0 for diff in differences),
        "different": sum(diff != 0 for diff in differences),
        "max_abs_gbp": max(abs(diff) for diff in differences) * 1000,
        "net_gbp": sum(differences) * 1000,
    }


def check_oscar(months: dict[str, Path], annual_path: Path) -> str:
    annual = scottish_totals(annual_path)
    r12 = compare_oscar(scottish_totals(months["oscar_r12"]), annual)
    r13 = compare_oscar(scottish_totals(months["oscar_r13"]), annual)
    if r12 != R12_EXPECTED or r13 != R13_EXPECTED:
        raise AssertionError(f"Unexpected OSCAR comparison: R12={r12}, R13={r13}")
    return (
        f"R12 differs from annual outturn on {r12['different']}/{r12['combinations']} "
        f"combinations (max £{r12['max_abs_gbp']:,}, net £{r12['net_gbp']:,}); "
        f"R13 differs on {r13['different']}/{r13['combinations']} "
        f"(max £{r13['max_abs_gbp']:,}, net £{r13['net_gbp']:,})"
    )


def check_scotland(path: Path) -> str:
    from pypdf import PdfReader

    page = PdfReader(str(path)).pages[12]
    text = " ".join((page.extract_text() or "").split())
    expected = (
        "operating budget of £61,156 million",
        "capital budget of £3,024 million",
        "resulting in an underspend of £350 million",
        "representing an underspend of £241 million",
    )
    for phrase in expected:
        if phrase not in text:
            raise AssertionError(f"Missing phrase on page 13: {phrase}")
    return "page 13: £61,156m operating budget, £3,024m capital budget; £350m and £241m underspends"


def check_ukea(path: Path) -> str:
    with path.open(newline="", encoding="utf-8-sig") as handle:
        rows = list(csv.reader(handle))
    codes = {}
    for code in UKEA_EXPECTED:
        matches = [
            index for index, value in enumerate(rows[1]) if value.strip() == code
        ]
        if len(matches) != 1:
            raise AssertionError(f"Unexpected UKEA columns for {code}: {matches}")
        codes[code] = matches[0]
    by_date = {row[0]: row for row in rows[7:]}
    values = {}
    for code, expected in UKEA_EXPECTED.items():
        index = codes[code]
        if rows[4][index].strip() != "22-12-2026":
            raise AssertionError(f"Unexpected UKEA release date for {code}")
        total = sum(int(by_date[quarter][index]) for quarter in UKEA_QUARTERS)
        if total != expected:
            raise AssertionError(f"Unexpected UKEA {code}: {total} != {expected}")
        values[code] = total
    if values["NMER"] != values["NMES"] + values["NMFE"] + values["NPPD"]:
        raise AssertionError("UKEA capital formation components do not sum")
    with paths.ONS_SNAPSHOT.open(newline="") as handle:
        ms5z = next(
            int(record["amount_gbp"]) // 1_000_000
            for record in csv.DictReader(handle)
            if record["series"] == "MS5Z"
        )
    residual = ms5z - values["NMER"] - values["NMFG"]
    if residual != 134:
        raise AssertionError(f"Unexpected UKEA residual: {residual}")
    return (
        f"Q2 2025–Q1 2026: NMER £{values['NMER']:,}m, NMES £{values['NMES']:,}m, "
        f"NMFE £{values['NMFE']:,}m, NPPD £{values['NPPD']:,}m, NMFG £{values['NMFG']:,}m; "
        f"MS5Z residual £{residual:,}m"
    )


def check_esa11(path: Path) -> str:
    with closing(load_workbook(path, read_only=True, data_only=True)) as book:
        years = [int(name) for name in book.sheetnames if name.isdigit()]
        if sorted(years) != list(range(1995, 2025)):
            raise AssertionError(f"Unexpected ESA Table 11 years: {years}")
        coversheet = list(book["Coversheet"].iter_rows(values_only=True))
        if (
            coversheet[4][0]
            != "This spreadsheet was published at 7:00am 23 April 2026."
        ):
            raise AssertionError("Unexpected ESA Table 11 publication date")
        latest = list(book["2024"].iter_rows(max_row=3, values_only=True))
        if latest[2][0] != "This table contains calendar year data":
            raise AssertionError("Unexpected ESA Table 11 2024 sheet header")
    return f"published 23 April 2026; sheets {min(years)}–{max(years)}, latest calendar year 2024"


def check_live_ons() -> str:
    source = source_registry()["ons"]
    try:
        content = download(source.url)
    except (HTTPError, URLError, TimeoutError) as error:
        raise RuntimeError(f"Failed to fetch live ONS workbook: {error}") from error
    digest = hashlib.sha256(content).hexdigest()
    if digest != source.sha256:
        raise AssertionError(
            f"Live ONS workbook changed: {digest} (pinned {source.sha256})"
        )
    return f"live ONS workbook matches pinned sha256 {digest} ({len(content):,} bytes)"


def main() -> None:
    parser = argparse.ArgumentParser(description="Verify external research notes")
    parser.add_argument(
        "--live",
        action="store_true",
        help="also compare the current live ONS workbook with the pinned hash",
    )
    args = parser.parse_args()
    sources = {name: fetch(source) for name, source in registry().items()}
    annual = build_source("oscar")
    checks = [
        ("OSCAR R12/R13", lambda: check_oscar(sources, annual)),
        ("Scottish accounts", lambda: check_scotland(sources["scotland_accounts"])),
        ("UK Economic Accounts", lambda: check_ukea(sources["ukea"])),
        ("ESA Table 11", lambda: check_esa11(sources["esa11"])),
    ]
    if args.live:
        checks.append(("Live ONS workbook", check_live_ons))
    for label, check in checks:
        print(f"PASS {label}: {check()}")


if __name__ == "__main__":
    main()
