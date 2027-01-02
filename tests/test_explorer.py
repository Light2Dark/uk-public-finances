import json
from pathlib import Path

import duckdb
import pytest
from openpyxl import load_workbook

from public_finances import explorer, paths, service_history


@pytest.mark.data
def test_browser_snapshots_match_rebuilt_sources(
    results: duckdb.DuckDBPyConnection, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    tracked = explorer.TARGET
    for table, _ in explorer.TABLE_VIEWS:
        results.table(table).write_parquet(str(tmp_path / f"{table}.parquet"))
    monkeypatch.setattr(explorer, "DATA", tmp_path)
    monkeypatch.setattr(explorer, "TARGET", tmp_path)
    explorer.export()
    for name in (
        "services.txt",
        "transactions.txt",
        "budgets.txt",
        "bridge.json",
        "bridge-records.json",
        "capital.json",
        "controls.json",
        "economic.json",
        "editions.json",
        "schema.json",
    ):
        assert json.loads((tmp_path / name).read_text()) == json.loads(
            (tracked / name).read_text()
        ), name


@pytest.mark.data
def test_geographic_spending_against_chapter_a(
    results: duckdb.DuckDBPyConnection,
) -> None:
    totals = {
        (function, region): amount
        for function, region, amount in results.sql("""
        select split_part(cofog_function,'.',1),lower(replace(region,'ENGLAND_','')),
               sum(amount_gbp) from regional_spending group by all
        """).fetchall()
    }
    workbook = load_workbook(paths.RAW / "regions.xlsx", read_only=True, data_only=True)
    try:
        for function in range(1, 11):
            sheet = workbook[f"A.{function + 4}"]
            rows = list(sheet.values)
            for index in [*range(6, 15), 16, 17, 18, 20, 22, 23]:
                label = str(rows[index - 1][0]).strip().removesuffix(" (1)").lower()
                region = {20: "outside uk", 22: "non-regional"}.get(index, label)
                published = rows[index - 1][5]
                assert isinstance(published, int) or published == "-", (
                    sheet.title,
                    index,
                    published,
                )
                expected = 0 if published == "-" else int(str(published)) * 1_000_000
                actual = totals.get((str(function), region), 0)
                if index == 23:
                    actual = sum(
                        value
                        for (code, _), value in totals.items()
                        if code == str(function)
                    )
                assert abs(actual - expected) <= 500_000, (
                    sheet.title,
                    index,
                    region,
                    actual,
                    expected,
                )
    finally:
        workbook.close()


def test_treasury_adjustment_components() -> None:
    for row in json.loads((explorer.TARGET / "bridge.json").read_text()):
        assert sum(part["amount"] for part in row["components"]) == row["adjustment"], (
            row["label"]
        )


@pytest.mark.data
def test_service_comparison_keeps_unmatched_sources(
    results: duckdb.DuckDBPyConnection,
) -> None:
    assert results.sql("""
        select countif(oscar_gbp is null), countif(cra_gbp is null),
               countif(oscar_gbp=cra_gbp and oscar_gbp<>0)
        from service_comparison
    """).fetchall() == [(125, 34, 644)]
    assert results.sql("""
        select count(*), countif(oscar_gbp=cra_gbp), countif(confirmed_gbp=cra_gbp)
        from service_comparison where org='WAG090' and oscar_gbp<>confirmed_gbp
    """).fetchall() == [(36, 29, 0)]


@pytest.mark.data
def test_service_history(results: duckdb.DuckDBPyConnection) -> None:
    history = json.loads((explorer.TARGET / "service-history.json").read_text())
    residuals = {}
    for item in history:
        key = item["org"], item["year"]
        assert key not in residuals
        gap = item["oscar"] - item["cra"]
        residuals[key] = gap + sum(entry["amount"] for entry in item["entries"])
        if item["year"] == "2025-26":
            subfunction = service_history.GROUPS[item["org"]]
            assert results.execute(
                """
                select oscar_gbp,cra_gbp from service_comparison
                where org=? and subfunction_code=? and spending_type='TES_CUR'
            """,
                [item["org"], subfunction],
            ).fetchall() == [(item["oscar"], item["cra"])]
    assert len(residuals) == 10
    assert sum(abs(value) for value in residuals.values()) == 35_012_000


@pytest.mark.data
def test_regional_spending_uses_one_yorkshire_region(
    results: duckdb.DuckDBPyConnection,
) -> None:
    assert results.sql("""
        select count(distinct region), sum(amount_gbp), count(*)
        from regional_spending where region like '%Yorkshire%'
    """).fetchall() == [(1, 76_987_593_000, 1558)]


@pytest.mark.data
def test_service_history_matches_rebuild(tmp_path: Path) -> None:
    target = tmp_path / "service-history.json"
    service_history.build(target)
    tracked = explorer.TARGET / "service-history.json"
    assert json.loads(target.read_text()) == json.loads(tracked.read_text())
