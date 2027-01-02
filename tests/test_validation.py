from collections.abc import Iterator

import duckdb
import pytest

from public_finances import paths
from public_finances.pipeline import SQL
from public_finances.sources import Source


@pytest.fixture
def accounts_db() -> Iterator[duckdb.DuckDBPyConnection]:
    with duckdb.connect() as db:
        root = paths.ROOT.as_posix().replace("'", "''")
        db.execute(f"SET file_search_path = '{root}'")
        db.execute((SQL / "transformations/accounts.sql").read_text())
        yield db


@pytest.mark.parametrize(
    "condition",
    [
        "flow!='control'",
        "series!='ECOC'",
        "series!='KX5Q'",
        "source_cell!='PSA6D_1!C63'",
    ],
)
def test_missing_observations_fail(
    condition: str, accounts_db: duckdb.DuckDBPyConnection
) -> None:
    accounts_db.execute(f"delete from observations where not ({condition})")
    with pytest.raises(duckdb.InvalidInputException, match="ONS observations"):
        accounts_db.execute((SQL / "validation/completeness.sql").read_text())


@pytest.mark.parametrize(
    "mutation",
    [
        "delete from sector_accounts where sector='Local government'",
        "insert into sector_accounts select * from sector_accounts limit 1",
        "update sector_accounts set borrowing_gbp=null where is_total",
    ],
)
def test_sector_integrity(
    mutation: str, accounts_db: duckdb.DuckDBPyConnection
) -> None:
    accounts_db.execute(mutation)
    with pytest.raises(duckdb.InvalidInputException, match="ONS sector"):
        accounts_db.execute((SQL / "validation/completeness.sql").read_text())


def test_wrong_sign_fails(accounts_db: duckdb.DuckDBPyConnection) -> None:
    accounts_db.execute(
        "update local_accounts set amount_gbp=-amount_gbp where series='-QYJR'"
    )
    with pytest.raises(duckdb.InvalidInputException, match="Statement disagrees"):
        accounts_db.execute((SQL / "validation/accounting.sql").read_text())


def test_corrupt_source_fails() -> None:
    with pytest.raises(ValueError, match="Checksum mismatch"):
        Source(
            "2026-11", "https://example.org/sample.xlsx", "0" * 64, "2026-11-18"
        ).verify(b"corrupt")
