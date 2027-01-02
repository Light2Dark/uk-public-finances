import csv
from datetime import date

import pytest

from public_finances import paths
from public_finances.catalog import DATASETS
from public_finances.sources import MANUAL_SOURCES, ManualSource, registry


def test_catalog_names_and_sources_are_known() -> None:
    names = [dataset.name for dataset in DATASETS]
    assert len(names) == len(set(names))
    available = set(registry()) | set(MANUAL_SOURCES)
    for dataset in DATASETS:
        assert set(dataset.sources) <= available, dataset.name


def test_manual_sources_are_pinned() -> None:
    for key, source in MANUAL_SOURCES.items():
        assert source.url.startswith("https://"), key
        assert len(source.sha256) == 64, key
        assert source.size > 0, key
        date.fromisoformat(source.publication_date)
        date.fromisoformat(source.retrieved)
        assert (paths.MAPPINGS / source.mapping).is_file(), key


def test_manual_source_rejects_invalid_metadata() -> None:
    with pytest.raises(ValueError, match="Invalid manual source"):
        ManualSource(
            title="Example",
            release="2026-01",
            publication_date="2026-01-01",
            mapping="example.csv",
            url="http://example.org/example.csv",
            sha256="0" * 64,
            size=1,
            retrieved="2026-01-02",
            reference="Example table",
        )


def test_approved_department_mapping() -> None:
    with (paths.MAPPINGS / "departments.csv").open() as file:
        mapping = {
            row["sr_group_code"]: row["department"] for row in csv.DictReader(file)
        }
    assert mapping == {
        "SR_NHS": "Health and Social care",
        "SR_022": "Education",
        "SR_034": "Home Office",
        "SR_047": "Justice",
        "SR_LOD": "Law Officers' Departments",
        "SR_017": "Defence",
        "SR_030": "Foreign, Commonwealth and Development Office",
        "SR_COM": "Housing, Communities and Local Government",
        "SR_048": "Culture, Media and Sport",
        "SR_084": "Science, Innovation and Technology",
        "SR_004": "Transport",
        "SR_066": "Energy Security and Net Zero",
        "SR_003": "Environment, Food and Rural Affairs",
        "SR_013": "Business and Trade",
        "SR_032": "Work and Pensions",
        "SR_041": "HM Revenue and Customs",
        "SR_087": "HM Treasury",
        "SR_010": "Cabinet Office",
        "SR_075": "Scottish Government",
        "SR_090": "Welsh Government",
        "SR_099": "Northern Ireland Executive",
        "SR_SIB": "Small and Independent Bodies",
        "SR_LGV": "Housing, Communities and Local Government",
    }
