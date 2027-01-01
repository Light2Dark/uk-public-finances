import { csvParse } from "d3-dsv";

import { funding, spending, type Account } from "./catalogue";

declare const __ONS_CSV__: string;
export const rows = csvParse(__ONS_CSV__);
export const accounts = rows.filter((r) =>
  ["receipts", "borrowing", "spending"].includes(r.flow ?? ""),
);

export type Item = Readonly<{
  id: string;
  name: string;
  description: string;
  value: number;
  children: readonly Item[];
  source?: string;
  inputs?: readonly string[];
  dataset?: "tes" | "regions";
  cell?: string;
  dimension?: { field: string; label: string };
  revision?: { before: number; after: number; cell: string; previousCell: string };
  programmeCode?: string;
  sourceLabel?: string;
}>;

export const sum = (items: readonly Item[]) => items.reduce((s, n) => s + n.value, 0);

function resolveAccount(account: Account): Item {
  const { name, description } = account;
  if (!name.trim() || !description.trim()) {
    throw new Error("Missing account copy for " + name);
  }
  if ("children" in account) {
    const children = account.children.map(resolveAccount);
    return { id: name, name, description, children, value: sum(children) };
  }
  const id = account.series;
  const row = accounts.find((r) => r.series === id);
  if (
    !row?.source_cell ||
    !row.label ||
    !row.amount_gbp ||
    !Number.isSafeInteger(Number(row.amount_gbp))
  ) {
    throw new Error("Invalid ONS series " + id);
  }
  return {
    id,
    name,
    description,
    value: Number(row.amount_gbp),
    cell: row.source_cell,
    sourceLabel: row.label,
    children: [],
  };
}

export const left = funding.map(resolveAccount);
export const right = spending.map(resolveAccount);
export const total = sum(right);
if (sum(left) !== total) {
  throw new Error("Receipts and borrowing do not match spending");
}
export const receipts = sum(left.filter((n) => n.id !== "-NMFJ"));
for (const [category, amount] of Object.entries({ receipts, spending: total })) {
  if (
    amount !== Number(rows.find((r) => r.flow === "control" && r.category === category)?.amount_gbp)
  ) {
    throw new Error("ONS control mismatch for " + category);
  }
}

export type Route = { item: Item; ancestors: readonly Item[] };

export function buildRoutes(items: readonly Item[], ancestors: readonly Item[] = []): Route[] {
  return items.flatMap((item) => [
    { item, ancestors },
    ...buildRoutes(item.children, [...ancestors, item]),
  ]);
}

export const routes = buildRoutes([...left, ...right]);

export function routeFor(item: Item): Route {
  const route = routes.find((route) => route.item === item);
  if (!route) {
    throw new Error("Unknown account " + item.id);
  }
  return route;
}

export const money = (n: number) =>
  n === 0
    ? "£0"
    : (n < 0 ? "−" : "") +
      "£" +
      (Math.abs(n) / (Math.abs(n) < 1e9 ? 1e6 : 1e9)).toLocaleString("en-GB", {
        maximumFractionDigits: 3,
      }) +
      (Math.abs(n) < 1e9 ? "m" : "bn");
