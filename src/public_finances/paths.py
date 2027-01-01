from pathlib import Path

from public_finances.models import YEAR

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw"
OUTPUT = ROOT / "data/uk" / YEAR
SQL = ROOT / "sql"
MAPPINGS = ROOT / "mappings"
SOURCES = ROOT / "sources/2025-26.toml"
ONS_SNAPSHOT = ROOT / "ons_2025_26.csv"
WEB_SPENDING = ROOT / "web/src/spending"
WEB_WORKBOOK_DATA = ROOT / "web/src/workbook-data"
WEB_SOURCE_DATA = ROOT / "web/public/source-data"


def repo_path(value: str | Path) -> Path:
    path = Path(value)
    return path if path.is_absolute() else ROOT / path
