"""Extract a pinned Appendix A edition into a stable annual snapshot."""

import csv
import warnings
from contextlib import closing
from pathlib import Path

from openpyxl import load_workbook

from public_finances import paths
from public_finances.sources import Source, registry

# Exclude nested "of which" figures and use gross investment alongside current costs including depreciation.
LINES = [
    ("REC1", "BCDEFGH", "financing", "Public sector excluding public sector banks"),
    ("REC2", "BCDEFGH", "financing", "Central government"),
    ("PSA8A_1", "BCDEFGHI", "debt", "Central government gross debt at 31 March 2026"),
    ("PSA6I", "BDEFGHI", "local receipts", "Local current receipts"),
    ("PSA6J_1", "CDEFGH", "local spending", "Goods, services, subsidies and interest"),
    ("PSA6J_2", "CDEFG", "local spending", "Benefits and grants"),
    ("PSA6K", "CEFG", "local spending", "Gross investment"),
    ("PSA6G_2", "F", "local borrowing", "Net borrowing"),
    ("PSA6D_1", "CDEFGHIJKL", "receipts", "Production taxes"),
    ("PSA6D_2", "CDEFGIJ", "receipts", "Income and wealth taxes"),
    ("PSA6D_3", "CDEF", "receipts", "Other taxes"),
    ("PSA6D_4", "CDHIJ", "receipts", "Contributions and other receipts"),
    ("PSA6E_1", "CDEF", "spending", "Goods and services"),
    ("PSA6E_1", "GJ", "spending", "Subsidies and interest"),
    ("PSA6E_2", "CDEF", "spending", "Net social benefits"),
    ("PSA6E_2", "GJLMN", "spending", "Transfers and grants"),
    ("PSA6F", "BEFGIJKL", "spending", "Gross investment"),
    ("PSA6B_2", "J", "borrowing", "Net borrowing"),
    ("PSA6B_1", "L", "control", "receipts"),
    ("PSA6B_2", "K", "control", "spending"),
    ("PSA6L", "BCEFGH", "sector", "spending"),
    ("PSA2", "BCEFHI", "sector", "borrowing"),
]


def extract(source: Path, target: Path, *, edition: Source | None = None) -> None:
    selected = edition or registry()["ons"]
    selected.verify(source.read_bytes(), archive=selected.archive_sha256 is not None)
    records: list[list[str | int]] = []
    with warnings.catch_warnings():
        # ONS defines a print range on an unrelated sheet that openpyxl cannot render.
        warnings.filterwarnings(
            "ignore", message=r"Print area cannot be set to Defined name: PSA4_1\[.*"
        )
        with closing(load_workbook(source, read_only=True, data_only=True)) as book:
            for sheet, columns, flow, category in LINES:
                rows = list(book[sheet].iter_rows(max_row=70, values_only=True))
                index = next(
                    (
                        i
                        for i, row in enumerate(rows)
                        if row[0] == "Apr 2025 to Mar 2026"
                    ),
                    None,
                )
                if index is None:
                    raise ValueError(f"Missing period row in {sheet}")
                for col in columns:
                    j = ord(col) - 65
                    value = rows[index][j]
                    if not isinstance(value, int):
                        raise TypeError(f"Unexpected amount in {sheet} {col}")
                    # Excel row 6 is the transaction code on REC1/REC2 and the dataset identifier elsewhere.
                    records.append(
                        [
                            flow,
                            category,
                            str(rows[4][j]).split("\n")[0].strip(),
                            str(rows[5][j]).strip(),
                            f"{sheet}!{col}{index + 1}",
                            value * 1000000,
                        ]
                    )
    with target.open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(
            ["flow", "category", "label", "series", "source_cell", "amount_gbp"]
        )
        writer.writerows(records)


if __name__ == "__main__":
    extract(paths.RAW / "ons.xlsx", paths.ONS_SNAPSHOT)
