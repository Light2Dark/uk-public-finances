import {
  buildRoutes,
  group,
  left,
  line,
  right,
  rows,
  sum,
  type Item,
  type Route,
} from "./accounts";
import { branches, craSource, services } from "./spending/branches";
import controls from "./spending/controls.json";
import economic from "./spending/economic.json";
import { comparisonDates, editions, historicalSectors, publishedOn } from "./spending/editions";
import { resolveFilters } from "./spending/model";

export const scopes = ["Public sector", "Central government", "Local government"] as const;
export const classifications = [
  "Function",
  "Economic category",
  "Department",
  "Geography",
  "Sector",
  "Current / capital",
] as const;
export type Scope = (typeof scopes)[number];
export type Classification = (typeof classifications)[number];
const pss = "Treasury PSS · " + publishedOn(editions.tes) + " · Table 10";
function ons(flow: string, id: string, name?: string): Item {
  const r = rows.find((x) => x.flow === flow && x.series === id);
  if (!r?.source_cell || !r.label || !r.amount_gbp) {
    throw Error(id);
  }
  return {
    id,
    name: name ?? r.label,
    description: r.label,
    cell: r.source_cell,
    value: Number(r.amount_gbp),
    sourceLabel: r.label,
    children: [],
  };
}
function local(flow: string) {
  const titles: Record<string, string> = {
    NMHM: "Council tax",
    MSE8: "Other current taxes (net)",
    NMJE: "Staff costs",
    "-AE76": "Market output",
    NSRO: "Depreciation",
    MSE9: "Purchases of goods and services",
    "-NSMM": "Pension contributions",
    MSF2: "Other social benefits",
    ANCY: "Gross fixed capital formation",
    "-ANNE": "Net capital grants within the public sector",
    ANNJ: "Capital grants to the private sector",
    "-ANNO": "Capital grants from the private sector",
  };
  const groups = new Map<string, Item[]>();
  for (const row of rows.filter((r) => r.flow === "local " + flow)) {
    const key = row.category ?? "Other";
    const items = groups.get(key) ?? [];
    const id = row.series ?? "";
    const item = ons("local " + flow, id, titles[id]);
    items.push(
      id === "MSE8"
        ? {
            ...item,
            description:
              "Other current taxes excluding council tax. Business taxes payable by local authorities are recorded here as negative receipts.",
          }
        : item,
    );
    groups.set(key, items);
  }
  return [...groups].map(([key, items]) =>
    group(flow + key, key, items, "ONS Appendix A · Local government"),
  );
}
const sectors = ["ECOD", "ECOC", "ECOE", "CWT8", "A7QL"].map((id) => ons("sector", id));
const publicTotal = ons("sector", "KX5Q").value;
const localReceipts = local("receipts");
const implied = (
  [
    ["ECOE", "-CPCM"],
    ["CWT8", "-CWNY"],
    ["A7QL", "-JW2H"],
  ] as const
).map(([s, b]) => {
  const spend = ons("sector", s);
  const borrow = ons("sector", b);
  if (!spend.cell || !borrow.cell) {
    throw Error("Missing receipt inputs");
  }
  return {
    ...line(
      "implied" + s,
      spend.name,
      spend.value - borrow.value,
      "Implied receipts equal sector expenditure less net borrowing.",
      "ONS Appendix A · " + spend.cell + " less " + borrow.cell,
    ),
    inputs: [spend.cell, borrow.cell],
  };
});
const publicFunding = [
  ...left.filter((x) => x.id !== "-NMFJ"),
  ...localReceipts,
  group("implied", "Other sectors", implied, "ONS · implied receipts"),
  ons("sector", "-J5II", "Net borrowing"),
];
const managed = controls["A.1a!F30"];
const changes = sectors.map((current) => {
  const prior = historicalSectors.find((row) => row.series === current.id);
  if (!prior || !current.cell) {
    throw Error("Missing PSA6L sector " + current.id);
  }
  return {
    ...line(
      "revision-" + current.id,
      current.name,
      current.value - prior.amount,
      "Change in the sector’s contribution to managed expenditure between ONS editions.",
      "ONS " + prior.cell + " · " + comparisonDates,
    ),
    revision: {
      before: prior.amount,
      after: current.value,
      cell: current.cell,
      previousCell: prior.cell,
    },
  };
});
if (sum(changes) !== publicTotal - managed) {
  throw Error("ONS sector revisions do not reconcile");
}
const revision = line(
  "revision",
  "Release difference",
  sum(changes),
  "The earlier ONS total matches Treasury managed expenditure. These changes reflect later estimates for the same financial year.",
  "ONS PSA6L · " + comparisonDates,
  changes,
);
function reconcile(items: Item[], adjustment: number, source: string, dataset: "tes" | "regions") {
  const residual = managed - adjustment - sum(items);
  if (Math.abs(residual) > 1e6) {
    throw Error("Service control mismatch");
  }
  const top =
    items.length > 8
      ? [...items.slice(0, 6), group("other", "Other categories", items.slice(6), source)]
      : items;
  return [
    ...top,
    group(
      "bridge",
      "Reconciliation",
      [
        {
          ...line(
            "rounding",
            "Residual",
            residual,
            "Published services less the sum of displayed source records.",
            source,
          ),
          dataset,
        },
        {
          ...line(
            "adjustments",
            "Accounting adjustments",
            adjustment,
            "Accounting differences between services and total managed expenditure.",
            source,
          ),
          dataset,
        },
        revision,
      ],
      "Treasury and ONS · " + comparisonDates,
    ),
  ];
}
function tree(dimensions: string[], data = services) {
  return reconcile(
    branches(dimensions, data),
    controls["A.1a!F29"],
    craSource + " · A.1a",
    "regions",
  );
}
function spendingBy(by: Classification) {
  switch (by) {
    case "Sector":
      return sectors;
    case "Function":
      return tree(["Function", "Subfunction", "Department", "Programme"]);
    case "Geography":
      return tree(["Country", "Region", "Function"]);
    case "Department":
      return tree(["Department", "Function", "Programme"]);
    case "Current / capital":
      return tree(["Spending type", "Function", "Subfunction", "Department", "Programme"]);
    case "Economic category": {
      const items = economic
        .filter((row) => row.kind === "component")
        .map((r) =>
          line(
            r.cell,
            r.label,
            r.amount,
            "Public sector expenditure on services by economic category.",
            pss + " · " + r.cell,
          ),
        );
      const adjustment = economic.find((row) => row.cell === "F28");
      if (!adjustment) {
        throw Error("Missing adjustments");
      }
      return reconcile(
        items.sort((a, b) => Math.abs(b.value) - Math.abs(a.value)),
        adjustment.amount,
        pss,
        "tes",
      );
    }
  }
}
export function diagram(scope: Scope, by: Classification) {
  const central = scope === "Central government";
  const council = scope === "Local government";
  const funding = central
    ? left
    : council
      ? [...localReceipts, ons("local borrowing", "-NMOE")]
      : publicFunding;
  const spending = central ? right : council ? local("spending") : spendingBy(by);
  const borrowing = funding.at(-1);
  const total = sum(spending);
  if (
    !borrowing ||
    sum(funding) !== total ||
    total !==
      (central ? ons("sector", "ECOD").value : council ? ons("sector", "ECOC").value : publicTotal)
  ) {
    throw Error("Unbalanced " + scope);
  }
  return {
    scope,
    by: central || council ? "Economic category" : by,
    left: funding,
    right: spending,
    total,
    receipts: total - borrowing.value,
    borrowing,
    routes: buildRoutes([...funding, ...spending]),
  };
}
export type Diagram = ReturnType<typeof diagram>;

const axes = [
  "Function",
  "Subfunction",
  "Department",
  "Organisation",
  "Country",
  "Region",
  "Spending type",
  "Programme",
] as const;
function matchingRows(route: Route) {
  const filters = [...route.ancestors, route.item].flatMap((item) =>
    item.dimension ? [item.dimension] : [],
  );
  const selections = resolveFilters(services, filters);
  return services.rows.filter((row) => selections.every(({ field, code }) => row[field] === code));
}

export function groupOptions(route: Route) {
  if (!route.item.dimension) {
    return [];
  }
  const rows = matchingRows(route);
  return axes.filter((axis) => {
    const index = services.fields.indexOf(axis);
    return rows.some((row) => row[index] !== rows[0]?.[index]);
  });
}

export function regroup(route: Route, field: string) {
  if (!route.item.dimension || !axes.some((axis) => axis === field)) {
    return;
  }
  if (route.item.children[0]?.dimension?.field === field) {
    return route.item;
  }
  const rows = matchingRows(route);
  const index = services.fields.indexOf(field);
  if ([...route.ancestors, route.item].some((n) => n.dimension?.field === field)) {
    return;
  }
  const children = branches([field], { ...services, rows }, route.item.id + "~" + index);
  if (!children.length || sum(children) !== route.item.value) {
    return;
  }
  return { ...route.item, children };
}
