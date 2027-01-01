import json
from dataclasses import asdict
from pathlib import Path

import duckdb

from public_finances import paths
from public_finances.catalog import DATASETS
from public_finances.models import YEAR
from public_finances.sources import MANUAL_SOURCES, registry


def publish(db: duckdb.DuckDBPyConnection, stage: Path) -> None:
    sources = registry()
    releases = {key: value.release for key, value in sources.items()}
    releases.update({key: value["release"] for key, value in MANUAL_SOURCES.items()})
    publication_dates = {key: value.publication_date for key, value in sources.items()}
    publication_dates.update(
        {key: value["publication_date"] for key, value in MANUAL_SOURCES.items()}
    )
    catalog = []
    for dataset in DATASETS:
        table = db.table(dataset.name)
        table.write_parquet(str(stage / f"{dataset.name}.parquet"))
        if dataset.name not in {"oscar", "pesa", "classified", "november"}:
            table.write_csv(str(stage / f"{dataset.name}.csv"), header=True)
        catalog.append(
            {
                **asdict(dataset),
                "financial_year": YEAR,
                "currency": "GBP",
                "releases": {key: releases[key] for key in dataset.sources},
                "publication_dates": {
                    key: publication_dates[key] for key in dataset.sources
                },
                "columns": dict(zip(table.columns, map(str, table.types), strict=True)),
            }
        )
    (stage / "catalog.json").write_text(json.dumps(catalog, indent=2) + "\n")
    write_quality(db, stage)


def write_quality(db: duckdb.DuckDBPyConnection, stage: Path) -> None:
    lines = [
        f"# UK public finances {YEAR}",
        "",
        f"{len(DATASETS)} datasets passed structural and accounting checks.",
        "National residuals are supplemented spending minus November Treasury controls.",
        "",
        "| Budget | Residual GBP |",
        "|---|---:|",
    ]
    for budget, amount in db.sql(
        "select budget,residual_gbp from supplemented where department='Total for all departments' order by budget"
    ).fetchall():
        lines.append(f"| {budget} | {amount:+,} |")
    net = db.sql(
        "select sum(residual_gbp) from supplemented where department='Total for all departments'"
    ).fetchall()[0][0]
    lines.extend(
        [
            f"| Net | {net:+,} |",
            "",
            "## Departmental evidence",
            "",
            "| Evidence | Status | Rows |",
            "|---|---|---:|",
        ]
    )
    for evidence, status, count in db.sql(
        "select evidence,status,count(*) from supplemented where department<>'Total for all departments' group by all order by 1,2"
    ).fetchall():
        lines.append(f"| {evidence} | {status} | {count} |")
    lines.extend(
        [
            "",
            "Published intelligence aggregates cannot validate themselves. Sector receipts are implied. Boundary and reserve scenarios are excluded.",
            "",
            "## Signed differences from published totals in GBP",
            "",
        ]
    )
    for name, gap in db.sql(
        (paths.SQL / "validation/quality.sql").read_text()
    ).fetchall():
        lines.append(f"- {name} {gap:+,}")
    lines.extend(["", "## Coverage exceptions", ""])
    for treatment, count, amount in db.sql(
        "select treatment,count(*),sum(amount_gbp) from classified where treatment!='mapped' group by treatment order by treatment"
    ).fetchall():
        lines.append(f"- {treatment} — {count:,} records, {amount:+,} GBP")
    (stage / "quality.md").write_text("\n".join(lines) + "\n")
