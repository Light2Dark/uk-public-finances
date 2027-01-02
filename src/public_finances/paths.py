from pathlib import Path

from public_finances.models import YEAR

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw"
OUTPUT = ROOT / "data/uk" / YEAR
RESEARCH = ROOT / "data/research"
SQL = ROOT / "sql"
MAPPINGS = ROOT / "mappings"
SOURCES = ROOT / f"sources/{YEAR}.toml"
MANUAL_REGISTRY = ROOT / f"sources/manual-{YEAR}.toml"
RESEARCH_SOURCES = ROOT / f"sources/research-{YEAR}.toml"
ONS_SNAPSHOT = ROOT / f"ons_{YEAR.replace('-', '_')}.csv"
WEB_SPENDING = ROOT / "web/src/spending"
WEB_WORKBOOK_DATA = ROOT / "web/src/workbook-data"
WEB_SOURCE_DATA = ROOT / "web/public/source-data"


def repo_path(value: str | Path) -> Path:
    path = Path(value)
    return path if path.is_absolute() else ROOT / path
