from collections.abc import Iterator

import duckdb
import pytest

from public_finances import pipeline
from public_finances.sources import fetch


@pytest.fixture(scope="session")
def results(
    tmp_path_factory: pytest.TempPathFactory,
) -> Iterator[duckdb.DuckDBPyConnection]:
    output = tmp_path_factory.mktemp("results")
    fetch(pipeline.RAW)
    pipeline.build(pipeline.RAW, output)
    with duckdb.connect() as db:
        for file in output.glob("*.parquet"):
            db.read_parquet(str(file)).create_view(file.stem)
        yield db
