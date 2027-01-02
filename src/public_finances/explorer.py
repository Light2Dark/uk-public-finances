"""Build the browser's dictionary-encoded spending snapshots after finances run."""

import csv
import json
from contextlib import closing
from dataclasses import dataclass
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import TypedDict

import duckdb
from openpyxl import load_workbook

from public_finances import paths
from public_finances.models import YEAR
from public_finances.parsers.cra import (
    CRA_AMOUNT_COLUMN,
    CRA_REGION_COLUMN,
    CRA_SEGMENT_COLUMN,
)
from public_finances.parsers.ons import extract
from public_finances.parsers.oscar import OSCAR_AMOUNT_COLUMN
from public_finances.sources import MANUAL_SOURCES, Source, registry, source_path


class SectorReading(TypedDict):
    series: str
    cell: str
    amount: int


class BridgeComponent(TypedDict):
    label: str
    cell: str
    amount: int


class BridgeRow(TypedDict):
    label: str
    base: int
    welshSubmitted: int
    scottishProvision: int
    control: int
    earlier: int
    cell: str
    series: list[str]
    adjustment: int
    components: list[BridgeComponent]


@dataclass(frozen=True)
class BridgeCategory:
    label: str
    groups: tuple[str, ...]
    series: tuple[str, ...]
    sheet: str
    row: int
    last_row: int


TARGET = paths.WEB_SPENDING
DATA = paths.OUTPUT

CRA_SPENDING_TYPE_COLUMN = 9
CRA_DIMENSIONS = {
    "Department": 0,
    "Organisation": 1,
    "Programme": 3,
    "Function": 4,
    "Subfunction": 7,
    "Spending type": CRA_SPENDING_TYPE_COLUMN,
    "Region": CRA_REGION_COLUMN,
    "Country": 13,
}

TABLE_VIEWS = (
    ("regional_spending", "regional"),
    ("oscar", "oscar"),
    ("classified", "classified"),
    ("central_accounts", "central_accounts"),
    ("supplements", "supplements"),
    ("cra_controls", "cra_controls"),
)
EDITION_KEYS = ("ons_september", "ons", "november", "tes", "cra", "oscar")
BRIDGE_CATEGORIES = (
    BridgeCategory(
        "Goods and services",
        ("CEGS (CONSUMPTION)",),
        ("NMBG", "-MUT5", "MF76", "NSRN"),
        "b",
        7,
        13,
    ),
    BridgeCategory(
        "Net social benefits",
        ("NET SOCIAL BENEFITS",),
        ("QYRJ", "NZGO", "MF77", "-MF6Q"),
        "b",
        14,
        16,
    ),
    BridgeCategory(
        "Net grants abroad", ("CURRENT GRANTS ABROAD",), ("NMDZ", "-NMDL"), "b", 17, 20
    ),
    BridgeCategory("Other grants", ("OTHER CURRENT GRANTS",), ("NMFC",), "b", 21, 26),
    BridgeCategory("Subsidies", ("SUBSIDIES",), ("NMCD",), "b", 27, 31),
    BridgeCategory(
        "Gross capital formation", ("GDFCF", "INVENTORIES"), ("MS5Z",), "c", 33, 36
    ),
    BridgeCategory(
        "Private capital grants",
        ("CAPITAL GRANTS TO AND FROM THE PRIVATE SECTOR",),
        (
            "ANNI",
            "-ANNN",
        ),
        "c",
        37,
        40,
    ),
)

CRA = """
select cofog_function as "Function", subfunction as "Subfunction",
department as Department, organisation as Organisation, programme as Programme,
country as Country, region as Region, sector as Sector,
spending_type as "Spending type", identification as Identification,
segment_code as Segment, source_row, amount_gbp from regional
"""
OSCAR = """
select cofog_l0_long_name as "Function", cofog_l1_long_name as Subfunction,
department_group_long_name as Department, organisation_long_name as Organisation,
segment_l4_long_name as Programme, organisation_type_long_name as Sector,
economic_category_long_name as "Economic category", chart_of_accounts_l5_long_name as Account,
esa_code || ' · ' || esa_long_name as "ESA transaction",
psat_code as "National accounts group", pesa_economic_group_code as "Treasury category",
budget as Budget, tes_code as "Spending type", source_row, amount_gbp
from oscar join classified using(source_row)
"""


def snapshot(
    db: duckdb.DuckDBPyConnection, target: Path, name: str, query: str
) -> None:
    result = db.sql(query + " order by source_row")
    if result.columns[-2:] != ["source_row", "amount_gbp"]:
        raise ValueError(f"Unexpected {name} snapshot columns")
    fields = result.columns[:-2]
    dictionaries: list[dict[str, int]] = [{} for _ in fields]
    rows = []
    for *labels, source, amount in result.fetchall():
        if not amount:
            continue
        codes = [
            index.setdefault(str(label or "Unclassified"), len(index))
            for index, label in zip(dictionaries, labels, strict=True)
        ]
        rows.append([*codes, source, amount])
    payload = {
        "fields": fields,
        "labels": [list(d) for d in dictionaries],
        "rows": rows,
    }
    (target / f"{name}.txt").write_text(json.dumps(payload, separators=(",", ":")))


def capital_scenario(
    db: duckdb.DuckDBPyConnection, published_removal: int, control: int, target: Path
) -> None:
    with (paths.MAPPINGS / MANUAL_SOURCES["capital"].mapping).open() as f:
        quarters = list(csv.DictReader(f))
    if (
        [r["quarter"] for r in quarters] != ["2025 Q2", "2025 Q3", "2025 Q4", "2026 Q1"]
        or any(int(r["ANPI"]) + int(r["ANMY"]) != int(r["MS5Z"]) for r in quarters)
        or sum(int(r["MS5Z"]) for r in quarters) * 1_000_000 != control
    ):
        raise ValueError("Quarterly ONS capital series disagree with PSA6F")
    additions = db.execute("""
        select department, sum(amount_gbp), min(source_url) from supplements
        where budget='Capital DEL' group by department order by department
    """).fetchall()
    if [a[0] for a in additions] != ["Defence", "Single Intelligence Account"]:
        raise ValueError("Unexpected capital supplements")
    parts = db.execute("""
        select sum(amount_gbp) filter (where esa_code='ESA-P52'),
               sum(amount_gbp) filter (where esa_code like 'ESA-P53%'),
               sum(amount_gbp) filter (where budget like 'Resource%')
        from oscar join classified using(source_row)
        where treatment='mapped' and organisation_type_long_name='CENTRAL GOVERNMENT'
          and sector_code='CG' and psat_code in ('GDFCF','INVENTORIES')
    """).fetchone()
    if not parts or None in parts:
        raise ValueError("Incomplete OSCAR capital breakdown")
    welsh = db.execute("""
        select coalesce(sum(o.amount), 0) * 1000
        from oscar o join classified c using(source_row)
        where c.treatment='mapped' and o.organisation_type_long_name='CENTRAL GOVERNMENT'
          and o.sector_code='CG' and o.psat_code in ('GDFCF','INVENTORIES')
          and c.budget like 'Capital%' and c.department='Welsh Government'
          and o.status_code='Submitted' and o.type_long_name='FINAL OUTTURN'
          and (o.esa_code like 'ESA-P52%' or o.esa_code like 'ESA-P53%')
    """).fetchone()
    if not welsh:
        raise ValueError("Missing Welsh capital inventory breakdown")
    welsh_inventory = welsh[0]
    removal = -(parts[0] + parts[1])
    scenario = {
        "inventories": parts[0],
        "valuables": parts[1],
        "disposals": parts[2],
        "publishedRemoval": published_removal,
        "removal": removal,
        "removalExcludingWelshSubmitted": -(parts[0] + parts[1] - welsh_inventory),
        "replacement": sum(int(r["ANMY"]) for r in quarters) * 1_000_000,
        "supplements": [
            {"name": name, "amount": amount, "url": url}
            for name, amount, url in additions
        ],
    }
    (target / "capital.json").write_text(json.dumps(scenario, indent=2) + "\n")


def write_schema(target: Path) -> None:
    schema = {
        "cra": {
            "dimensions": CRA_DIMENSIONS,
            "segment": CRA_SEGMENT_COLUMN,
            "spendingType": CRA_SPENDING_TYPE_COLUMN,
            "amount": CRA_AMOUNT_COLUMN,
        },
        "oscar": {"amount": OSCAR_AMOUNT_COLUMN},
    }
    (target / "schema.json").write_text(json.dumps(schema, indent=2) + "\n")


def read_historical(
    sources: dict[str, Source],
) -> tuple[dict[str, int], list[SectorReading]]:
    with TemporaryDirectory() as temp:
        earlier = Path(temp) / "earlier.csv"
        extract(
            source_path(paths.RAW, "ons_september", sources["ons_september"]),
            earlier,
            edition=sources["ons_september"],
        )
        with earlier.open() as f:
            historical = list(csv.DictReader(f))
    previous = {
        r["series"]: int(r["amount_gbp"]) for r in historical if r["flow"] == "spending"
    }
    sectors: list[SectorReading] = [
        {
            "series": r["series"],
            "cell": r["source_cell"],
            "amount": int(r["amount_gbp"]),
        }
        for r in historical
        if r["flow"] == "sector" and r["category"] == "spending"
    ]
    return previous, sectors


def load_views(db: duckdb.DuckDBPyConnection, output: Path) -> None:
    for table, view in TABLE_VIEWS:
        db.read_parquet(str(output / f"{table}.parquet")).create_view(view)


def write_controls(db: duckdb.DuckDBPyConnection, target: Path) -> dict[str, int]:
    values = dict(
        db.table("cra_controls").project("source_cell, amount_gbp").fetchall()
    )
    if values["A.1a!F28"] + values["A.1a!F29"] != values["A.1a!F30"]:
        raise ValueError("Unbalanced CRA controls")
    (target / "controls.json").write_text(json.dumps(values, indent=2) + "\n")
    return values


def validate_sectors(sectors: list[SectorReading], values: dict[str, int]) -> None:
    if (
        len(sectors) != 6
        or sectors[-1]["series"] != "KX5Q"
        or sectors[-1]["amount"] != values["A.1a!F30"]
        or sum(r["amount"] for r in sectors[:-1]) != values["A.1a!F30"]
    ):
        raise ValueError(
            "Earlier ONS sectors disagree with Treasury managed expenditure"
        )


def write_editions(
    target: Path,
    sources: dict[str, Source],
    sectors: list[SectorReading],
) -> None:
    editions = {
        key: {
            "date": sources[key].publication_date,
            "release": sources[key].release,
            "url": sources[key].url,
        }
        for key in EDITION_KEYS
    }
    (target / "editions.json").write_text(
        json.dumps({"editions": editions, "sectors": sectors}, indent=2) + "\n"
    )


def write_economic(target: Path, values: dict[str, int], path: Path) -> None:
    with closing(load_workbook(path, read_only=True, data_only=True)) as treasury:
        table = list(treasury["Table_10"].values)
    components = {*range(7, 17), 21, 22, 23}
    amounts: dict[int, int] = {}
    economic = []
    for i in [*range(7, 20), *range(21, 30)]:
        label, *_, amount = table[i - 1][:6]
        if not isinstance(amount, int) or not isinstance(label, str):
            raise TypeError(f"Invalid Table 10 row {i}")
        amounts[i] = amount
        economic.append(
            {
                "label": label.strip(),
                "cell": f"F{i}",
                "amount": amount * 1_000_000,
                "kind": "component" if i in components else "control",
            }
        )
    if (
        table[3][5] != YEAR
        or table[27][0] != "Accounting adjustments"
        or amounts[29] * 1_000_000 != values["A.1a!F30"]
        or amounts[27] + amounts[28] != amounts[29]
        or amounts[17] + amounts[24] != amounts[27]
        or abs(sum(amounts[i] for i in components) - amounts[27]) > 1
    ):
        raise ValueError("Unexpected Table 10 controls")
    (target / "economic.json").write_text(json.dumps(economic, indent=2) + "\n")


def write_snapshots(db: duckdb.DuckDBPyConnection, target: Path) -> None:
    snapshot(db, target, "services", CRA)
    snapshot(db, target, "budgets", OSCAR + " where treatment='mapped'")
    snapshot(
        db,
        target,
        "transactions",
        OSCAR + " where tes_code in ('TES CURRENT','TES CAPITAL')",
    )


def write_bridge(
    db: duckdb.DuckDBPyConnection,
    target: Path,
    previous: dict[str, int],
    path: Path,
) -> None:
    book = load_workbook(path, read_only=True, data_only=True)
    try:
        bridge: list[BridgeRow] = []
        record_sets: dict[str, list[int] | None] = {}
        for category in BRIDGE_CATEGORIES:
            base, welsh_submitted, scottish_provision, records = db.execute(
                """select sum(amount_gbp), coalesce(sum(amount_gbp) filter (
                    where department='Welsh Government' and status_code='Submitted'
                    and type_long_name='FINAL OUTTURN'), 0),
                    coalesce(sum(amount_gbp) filter (where segment_l4_code='X075A523'
                    and budget='Capital Departmental AME' and psat_code='GDFCF'), 0),
                    list(source_row order by source_row) filter (where amount_gbp<>0)
                from oscar join classified using(source_row)
                where treatment='mapped' and organisation_type_long_name='CENTRAL GOVERNMENT'
                and sector_code='CG' and psat_code in ?
                and (not ? or budget like 'Capital%')""",
                [list(category.groups), category.series == ("MS5Z",)],
            ).fetchone() or (None, None, None, None)
            record_sets[category.series[0]] = records
            control, count = db.execute(
                "select sum(amount_gbp), count(*) from central_accounts where series in ?",
                [list(category.series)],
            ).fetchone() or (None, 0)
            value = book[f"Table_8_({category.sheet})"][f"F{category.row}"].value
            if (
                count != len(category.series)
                or control is None
                or base is None
                or welsh_submitted is None
                or scottish_provision is None
                or not isinstance(value, (int, float))
            ):
                raise ValueError(category.label)
            if category.series == ("MS5Z",):
                removal = book["Table_8_(c)"]["F10"].value
                if not isinstance(removal, (int, float)):
                    raise ValueError("Missing capital replacement adjustment")
                capital_scenario(db, round(removal * 1e9), control, target)
            components: list[BridgeComponent] = []
            table = book[f"Table_8_({category.sheet})"]
            for index in range(category.row + 1, category.last_row + 1):
                amount = table[f"F{index}"].value
                if amount == "-":
                    continue
                title = table[f"A{index}"].value
                if not isinstance(amount, (int, float)) or not isinstance(title, str):
                    raise TypeError(
                        f"Unexpected adjustment component {category.sheet} F{index}"
                    )
                components.append(
                    {
                        "label": title.removeprefix("of which: ").strip(),
                        "cell": f"F{index}",
                        "amount": round(amount * 1e9),
                    }
                )
            bridge.append(
                {
                    "label": category.label,
                    "base": base,
                    "welshSubmitted": welsh_submitted,
                    "scottishProvision": scottish_provision,
                    "control": control,
                    "earlier": sum(previous[k] for k in category.series),
                    "cell": f"8({category.sheet}) F{category.row}",
                    "series": list(category.series),
                    "adjustment": round(value * 1e9),
                    "components": components,
                }
            )
    finally:
        book.close()
    (target / "bridge-records.json").write_text(json.dumps(record_sets))
    (target / "bridge.json").write_text(json.dumps(bridge, indent=2) + "\n")


def export(output: Path | None = None, target: Path | None = None) -> None:
    output = DATA if output is None else output
    target = TARGET if target is None else target
    target.mkdir(parents=True, exist_ok=True)
    sources = registry()
    workbook_paths: dict[str, Path] = {}
    for name in ("tes", "november"):
        source = sources[name]
        path = source_path(paths.RAW, name, source)
        source.verify(path.read_bytes())
        workbook_paths[name] = path
    previous, sectors = read_historical(sources)
    with duckdb.connect() as db:
        load_views(db, output)
        values = write_controls(db, target)
        validate_sectors(sectors, values)
        write_editions(target, sources, sectors)
        write_economic(target, values, workbook_paths["tes"])
        write_snapshots(db, target)
        write_bridge(db, target, previous, workbook_paths["november"])
    write_schema(target)


if __name__ == "__main__":
    export()
