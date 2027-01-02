from public_finances.models import Dataset
from public_finances.models import Evidence as E
from public_finances.models import Framework as F

NO_CSV_DATASETS = frozenset({"oscar", "pesa", "classified", "november"})

DATASETS = (
    Dataset(
        "service_comparison",
        1187,
        F.SERVICES,
        "accrual",
        "public sector",
        E.DERIVED,
        ("oscar", "cra"),
    ),
    Dataset(
        "service_economics",
        2360,
        F.SERVICES,
        "accrual",
        "public sector",
        E.DERIVED,
        ("oscar", "cra"),
    ),
    Dataset(
        "central_accounts", 50, F.NATIONAL, "accrual", "central", E.OBSERVED, ("ons",)
    ),
    Dataset("local_accounts", 23, F.NATIONAL, "accrual", "local", E.OBSERVED, ("ons",)),
    Dataset(
        "sector_accounts",
        6,
        F.NATIONAL,
        "accrual",
        "public sector",
        E.DERIVED,
        ("ons",),
    ),
    Dataset(
        "financing",
        22,
        F.NATIONAL,
        "stock and flow",
        "public sector",
        E.OBSERVED,
        ("ons",),
    ),
    Dataset("benefits", 63, F.BENEFITS, "benefit outturn", "DWP", E.OBSERVED, ("dwp",)),
    Dataset("tax_cash", 45, F.CASH, "cash", "HMRC", E.OBSERVED, ("hmrc",)),
    Dataset(
        "regional_spending",
        20864,
        F.SERVICES,
        "accrual",
        "public sector",
        E.OBSERVED,
        ("cra",),
    ),
    Dataset(
        "programme_summary",
        84,
        F.SERVICES,
        "accrual",
        "public sector",
        E.DERIVED,
        ("cra",),
    ),
    Dataset(
        "programmes", 2428, F.SERVICES, "accrual", "public sector", E.DERIVED, ("cra",)
    ),
    Dataset(
        "cra_controls",
        5,
        F.SERVICES,
        "accrual",
        "public sector",
        E.AGGREGATE,
        ("regions",),
    ),
    Dataset(
        "spending_by_function",
        115,
        F.SERVICES,
        "accrual",
        "public sector",
        E.AGGREGATE,
        ("functions",),
    ),
    Dataset(
        "oscar",
        30080,
        F.BUDGET,
        "budget",
        "departments",
        E.OBSERVED,
        ("oscar",),
        "GBP thousands",
    ),
    Dataset(
        "classified", 30080, F.BUDGET, "budget", "departments", E.DERIVED, ("oscar",)
    ),
    Dataset(
        "programme_costs",
        22858,
        F.BUDGET,
        "budget",
        "departments",
        E.DERIVED,
        ("oscar",),
    ),
    Dataset(
        "pesa",
        100,
        F.BUDGET,
        "budget",
        "departments",
        E.AGGREGATE,
        ("annex", "chapter1"),
    ),
    Dataset(
        "november", 97, F.BUDGET, "budget", "departments", E.AGGREGATE, ("november",)
    ),
    Dataset(
        "reconciliation",
        100,
        F.BUDGET,
        "budget",
        "departments",
        E.DERIVED,
        ("oscar", "annex", "chapter1"),
    ),
    Dataset(
        "bridge",
        100,
        F.BUDGET,
        "budget",
        "departments",
        E.DERIVED,
        ("oscar", "annex", "chapter1", "november"),
    ),
    Dataset(
        "supplements",
        13,
        F.BUDGET,
        "budget",
        "departments",
        E.MIXED,
        ("mod", "november"),
    ),
    Dataset(
        "supplemented",
        100,
        F.BUDGET,
        "budget",
        "departments",
        E.MIXED,
        ("oscar", "annex", "chapter1", "mod", "november"),
    ),
    Dataset(
        "boundary_rows", 20, F.BUDGET, "budget", "departments", E.OBSERVED, ("oscar",)
    ),
    Dataset(
        "boundaries",
        6,
        F.BUDGET,
        "budget",
        "departments",
        E.SCENARIO,
        ("oscar", "annex", "chapter1", "november"),
    ),
    Dataset(
        "scotland_offsets", 5, F.BUDGET, "budget", "Scotland", E.OBSERVED, ("oscar",)
    ),
    Dataset(
        "scotland",
        2,
        F.BUDGET,
        "budget",
        "Scotland",
        E.MIXED,
        ("oscar", "annex", "chapter1", "november", "reserve"),
    ),
    Dataset(
        "scotland_sensitivity",
        2,
        F.BUDGET,
        "budget",
        "Scotland",
        E.SCENARIO,
        ("oscar", "annex", "chapter1", "november", "reserve"),
    ),
)
