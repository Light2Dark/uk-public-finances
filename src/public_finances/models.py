from dataclasses import dataclass
from enum import StrEnum
from typing import Literal

YEAR: Literal["2025-26"] = "2025-26"


class Evidence(StrEnum):
    OBSERVED = "observed"
    DERIVED = "derived"
    AGGREGATE = "published_aggregate"
    RECONSTRUCTED = "reconstructed"
    SCENARIO = "hypothetical"
    MIXED = "mixed"


class Framework(StrEnum):
    NATIONAL = "ONS national accounts"
    BUDGET = "Departmental budgets"
    SERVICES = "Expenditure on services"
    BENEFITS = "DWP outturn"
    CASH = "HMRC cash receipts"


type Scope = Literal[
    "central", "local", "public sector", "departments", "Scotland", "DWP", "HMRC"
]
type Basis = Literal["accrual", "cash", "budget", "benefit outturn", "stock and flow"]
type Budget = Literal[
    "Resource DEL",
    "Capital DEL",
    "Resource Departmental AME",
    "Capital Departmental AME",
]


@dataclass(frozen=True)
class Dataset:
    name: str
    rows: int
    framework: Framework
    basis: Basis
    scope: Scope
    evidence: Evidence
    sources: tuple[str, ...]
    unit: str = "GBP"
