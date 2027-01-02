import { routes, rows } from "../accounts";
import { parseCell } from "../columns";
import { index, sheets } from "../worksheet";
import { aliases, normalize } from "./search";

const byCell = new Map(
  routes.flatMap(({ item }) => (item.cell ? [[item.cell, item] as const] : [])),
);
const pounds = new Intl.NumberFormat("en-GB");

const figures = rows.map((row) => {
  const { source_cell: ref, series, label, flow, category } = row;
  if (!ref || !series || !label || !flow || !category || !row.amount_gbp) {
    throw new Error("Incomplete workbook record");
  }
  const item = byCell.get(ref);
  const amount = Number(row.amount_gbp);
  const name = item?.name ?? label;
  const names = [name, label, ...(aliases[series] ?? [])].map(normalize);
  const context = flow === "financing" ? category : flow;
  return {
    ref,
    series,
    label,
    flow,
    category,
    amount,
    name,
    context,
    central: !!item,
    names,
    terms: normalize([...names, series, flow, category, ref].join(" ")),
    description: normalize(item?.description ?? ""),
    amountText: pounds.format(amount),
  };
});

export type Figure = (typeof figures)[number];
const cells = Object.entries(index).flatMap(([sheet, labels]) =>
  Object.entries(labels).map(([cell, label]) => {
    const ref = sheet + "!" + cell;
    return { ref, label, text: normalize(label), address: ref.toLowerCase() };
  }),
);

function score(figure: Figure, raw: string, query: string, words: string[]) {
  const { ref, series, names, terms, description, amount, amountText } = figure;
  const code = normalize(series);
  if (ref.toLowerCase() === raw) {
    return 100;
  }
  if (code === query || names.includes(query)) {
    return 90;
  }
  if (raw.replace(/^£/, "") === amountText || String(amount) === raw) {
    return 85;
  }
  if (code.startsWith(query) || names.some((name) => name.startsWith(query))) {
    return 80;
  }
  if (names.some((name) => name.includes(" " + query))) {
    return 70;
  }
  if (words.every((word) => (" " + terms).includes(" " + word))) {
    return 60;
  }
  if (ref.toLowerCase().includes(raw) || String(amount).includes(raw)) {
    return 50;
  }
  if (query.length >= 3 && (" " + description).includes(" " + query)) {
    return 30;
  }
  return 0;
}

function directReference(raw: string, current: string) {
  const parts = raw.split("!");
  if (parts.length > 2) {
    return;
  }
  const cell = (parts.length === 2 ? parts[1] : parts[0])?.toUpperCase() ?? "";
  if (!parseCell(cell)) {
    return;
  }
  const sheetName = parts.length === 2 ? (parts[0] ?? "").toLowerCase() : current.toLowerCase();
  const sheet = sheets.find((name) => name.toLowerCase() === sheetName);
  return sheet ? sheet + "!" + cell : undefined;
}

export function searchWorkbook(input: string, current = "Master") {
  const raw = input.trim().toLowerCase();
  const query = normalize(raw);
  const direct = directReference(raw, current);
  if (!query) {
    return { direct, accounts: raw ? [] : figures, labels: [] };
  }
  const words = query.split(" ");
  const accounts = figures
    .map((figure) => ({ figure, rank: score(figure, raw, query, words) }))
    .filter((hit) => hit.rank > 0)
    .sort((a, b) => b.rank - a.rank || Number(b.figure.central) - Number(a.figure.central))
    .map((hit) => hit.figure);
  const exact = [];
  const partial = [];
  for (const cell of cells) {
    if (cell.ref === direct) {
      continue;
    }
    if (cell.text === query || cell.address === raw) {
      exact.push(cell);
    } else if (cell.address.includes(raw) || cell.text.includes(query)) {
      partial.push(cell);
    }
  }
  return { direct, accounts, labels: [...exact, ...partial] };
}
