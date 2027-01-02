from public_finances.catalog import DATASETS
from public_finances.sources import MANUAL_SOURCES, registry


def test_catalog_names_and_sources_are_known() -> None:
    names = [dataset.name for dataset in DATASETS]
    assert len(names) == len(set(names))
    available = set(registry()) | set(MANUAL_SOURCES)
    for dataset in DATASETS:
        assert set(dataset.sources) <= available, dataset.name
