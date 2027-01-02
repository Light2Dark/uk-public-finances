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

export function line(
  id: string,
  name: string,
  value: number,
  description: string,
  source: string,
  children: Item[] = [],
): Item {
  return { id, name, value, description, source, children };
}

export function group(id: string, name: string, children: Item[], source: string): Item {
  return line(id, name, sum(children), "Sum of the signed components below.", source, children);
}

export function onsItem(
  row: (typeof rows)[number],
  id: string,
  name: string,
  description: string,
): Item {
  const { source_cell: cell, label, amount_gbp } = row;
  const value = Number(amount_gbp);
  if (!cell || !label || !amount_gbp || !Number.isSafeInteger(value)) {
    throw new Error("Invalid ONS series " + id);
  }
  return { id, name, description, value, cell, sourceLabel: label, children: [] };
}

function resolveAccount(account: Account): Item {
  const { name, description } = account;
  if (!name.trim() || !description.trim()) {
    throw new Error("Missing account copy for " + name);
  }
  if ("children" in account) {
    const children = account.children.map(resolveAccount);
    return { id: name, name, description, children, value: sum(children) };
  }
  const row = accounts.find((r) => r.series === account.series);
  if (!row) {
    throw new Error("Invalid ONS series " + account.series);
  }
  return onsItem(row, account.series, name, description);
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
