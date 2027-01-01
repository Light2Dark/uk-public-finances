"""Build the browser's dictionary-encoded spending snapshots after finances run."""

import csv
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import TypedDict

import duckdb
from openpyxl import load_workbook

from public_finances.parsers.ons import extract
from public_finances.sources import registry


class SectorReading(TypedDict):
    series: str
    cell: str
    amount: int


TARGET = Path("web/src/spending")
DATA = Path("data/uk/2025-26")

CRA = """
select cofog_function as "Function", subfunction as "Subfunction",
department as Department, organisation as Organisation, programme as Programme,
country as Country, replace(region, 'and The Humber', 'and the Humber') as Region, sector as Sector,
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


def snapshot(db: duckdb.DuckDBPyConnection, name: str, query: str) -> None:
    result = db.sql(query + " order by source_row")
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
    (TARGET / f"{name}.txt").write_text(json.dumps(payload, separators=(",", ":")))


def capital_scenario(db: duckdb.DuckDBPyConnection, removal: int, control: int) -> None:
    with Path("mappings/ons_capital_2025_26.csv").open() as f:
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
    scenario = {
        "inventories": parts[0],
        "valuables": parts[1],
        "disposals": parts[2],
        "removal": removal,
        "replacement": sum(int(r["ANMY"]) for r in quarters) * 1_000_000,
        "supplements": [
            {"name": name, "amount": amount, "url": url}
            for name, amount, url in additions
        ],
    }
    (TARGET / "capital.json").write_text(json.dumps(scenario, indent=2) + "\n")


def export() -> None:
    sources = registry()
    for name in ("tes", "november"):
        sources[name].verify(Path(f"data/raw/{name}.xlsx").read_bytes())
    with TemporaryDirectory() as temp:
        earlier = Path(temp) / "earlier.csv"
        extract(
            Path("data/raw/ons_september.xlsx"),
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
    with duckdb.connect() as db:
        for table in [
            "regional_spending",
            "oscar",
            "classified",
            "central_accounts",
            "supplements",
        ]:
            db.read_parquet(str(DATA / f"{table}.parquet")).create_view(
                "regional" if table == "regional_spending" else table
            )
        controls = db.read_parquet(str(DATA / "cra_controls.parquet"))
        values = {
            cell: value
            for cell, value in controls.project("source_cell, amount_gbp").fetchall()
        }
        if values["A.1a!F28"] + values["A.1a!F29"] != values["A.1a!F30"]:
            raise ValueError("Unbalanced CRA controls")
        (TARGET / "controls.json").write_text(json.dumps(values, indent=2) + "\n")
        if (
            len(sectors) != 6
            or sectors[-1]["series"] != "KX5Q"
            or sectors[-1]["amount"] != values["A.1a!F30"]
            or sum(r["amount"] for r in sectors[:-1]) != values["A.1a!F30"]
        ):
            raise ValueError(
                "Earlier ONS sectors disagree with Treasury managed expenditure"
            )
        editions = {
            key: {
                "date": sources[key].publication_date,
                "release": sources[key].release,
                "url": sources[key].url,
            }
            for key in ("ons_september", "ons", "november", "tes", "cra", "oscar")
        }
        (TARGET / "editions.json").write_text(
            json.dumps({"editions": editions, "sectors": sectors}, indent=2) + "\n"
        )
        treasury = load_workbook("data/raw/tes.xlsx", read_only=True, data_only=True)
        table = list(treasury["Table_10"].values)
        treasury.close()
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
            table[3][5] != "2025-26"
            or table[27][0] != "Accounting adjustments"
            or amounts[29] * 1_000_000 != values["A.1a!F30"]
            or amounts[27] + amounts[28] != amounts[29]
            or amounts[17] + amounts[24] != amounts[27]
            or abs(sum(amounts[i] for i in components) - amounts[27]) > 1
        ):
            raise ValueError("Unexpected Table 10 controls")
        (TARGET / "economic.json").write_text(json.dumps(economic, indent=2) + "\n")
        snapshot(db, "services", CRA)
        snapshot(
            db,
            "geography",
            """
            select country as Country, replace(region, 'and The Humber', 'and the Humber') as Region, cofog_function as "Function",
                min(source_row) as source_row, sum(amount_gbp) as amount_gbp
            from regional where amount_gbp != 0 group by all
        """,
        )
        snapshot(
            db,
            "flows",
            """
            select cofog_function as "Function", subfunction as Subfunction,
                department as Department, programme as Programme,
                spending_type as "Spending type", min(source_row) as source_row,
                sum(amount_gbp) as amount_gbp
            from regional where amount_gbp != 0 group by all
        """,
        )
        snapshot(db, "budgets", OSCAR + " where treatment='mapped'")
        snapshot(
            db,
            "transactions",
            OSCAR + " where tes_code in ('TES CURRENT','TES CAPITAL')",
        )
        book = load_workbook("data/raw/november.xlsx", read_only=True, data_only=True)
        bridge = []
        for label, groups, series, sheet, row in [
            (
                "Goods and services",
                ["CEGS (CONSUMPTION)"],
                ["NMBG", "-MUT5", "MF76", "NSRN"],
                "b",
                7,
            ),
            (
                "Net social benefits",
                ["NET SOCIAL BENEFITS"],
                ["QYRJ", "NZGO", "MF77", "-MF6Q"],
                "b",
                14,
            ),
            (
                "Net grants abroad",
                ["CURRENT GRANTS ABROAD"],
                ["NMDZ", "-NMDL"],
                "b",
                17,
            ),
            ("Other grants", ["OTHER CURRENT GRANTS"], ["NMFC"], "b", 21),
            ("Subsidies", ["SUBSIDIES"], ["NMCD"], "b", 27),
            ("Gross capital formation", ["GDFCF", "INVENTORIES"], ["MS5Z"], "c", 33),
            (
                "Private capital grants",
                ["CAPITAL GRANTS TO AND FROM THE PRIVATE SECTOR"],
                ["ANNI", "-ANNN"],
                "c",
                37,
            ),
        ]:
            base, welsh_submitted, scottish_provision = db.execute(
                """select sum(amount_gbp), coalesce(sum(amount_gbp) filter (
                    where department='Welsh Government' and status_code='Submitted'
                    and type_long_name='FINAL OUTTURN'), 0),
                    coalesce(sum(amount_gbp) filter (where segment_l4_code='X075A523'
                    and budget='Capital Departmental AME' and psat_code='GDFCF'), 0)
                from oscar join classified using(source_row)
                where treatment='mapped' and organisation_type_long_name='CENTRAL GOVERNMENT'
                and sector_code='CG' and psat_code in ?
                and (not ? or budget like 'Capital%')""",
                [groups, series == ["MS5Z"]],
            ).fetchone() or (None, None, None)
            control, count = db.execute(
                "select sum(amount_gbp), count(*) from central_accounts where series in ?",
                [series],
            ).fetchone() or (None, 0)
            value = book[f"Table_8_({sheet})"][f"F{row}"].value
            if (
                count != len(series)
                or control is None
                or base is None
                or not isinstance(value, (int, float))
            ):
                raise ValueError(label)
            if series == ["MS5Z"]:
                removal = book["Table_8_(c)"]["F10"].value
                if not isinstance(removal, (int, float)):
                    raise ValueError("Missing capital replacement adjustment")
                capital_scenario(db, round(removal * 1e9), control)
            components = []
            last_row = {
                ("b", 7): 13,
                ("b", 14): 16,
                ("b", 17): 20,
                ("b", 21): 26,
                ("b", 27): 31,
                ("c", 33): 36,
                ("c", 37): 40,
            }[sheet, row]
            table = book[f"Table_8_({sheet})"]
            for index in range(row + 1, last_row + 1):
                amount = table[f"F{index}"].value
                if amount == "-":
                    continue
                title = table[f"A{index}"].value
                if not isinstance(amount, (int, float)) or not isinstance(title, str):
                    raise TypeError(f"Unexpected adjustment component {sheet} F{index}")
                components.append(
                    {
                        "label": title.removeprefix("of which: ").strip(),
                        "cell": f"F{index}",
                        "amount": round(amount * 1e9),
                    }
                )
            bridge.append(
                {
                    "label": label,
                    "base": base,
                    "welshSubmitted": welsh_submitted,
                    "scottishProvision": scottish_provision,
                    "control": control,
                    "earlier": sum(previous[k] for k in series),
                    "cell": f"8({sheet}) F{row}",
                    "series": series,
                    "adjustment": round(value * 1e9),
                    "components": components,
                }
            )
        book.close()
        (TARGET / "bridge.json").write_text(json.dumps(bridge, indent=2) + "\n")


if __name__ == "__main__":
    export()
