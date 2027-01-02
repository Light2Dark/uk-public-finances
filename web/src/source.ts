import { parseCell } from "./columns";
import metadata from "./workbook-data/metadata.json";

export const workbookUrl = "#/workbook/ons-" + metadata.release;

export function sourceUrl(reference: string) {
  const [sheet, cell] = reference.split("!");
  if (!sheet || !cell) {
    throw new Error("Invalid source reference: " + reference);
  }
  return `${workbookUrl}/${encodeURIComponent(sheet)}?cell=${cell}`;
}

export function resolveSource(hash: string, sheets: readonly string[]) {
  if (hash === workbookUrl) {
    return { sheet: "Master", cell: "A1" };
  }
  const [path, params] = hash.split("?");
  const sheet = sheets.find((name) => path === workbookUrl + "/" + encodeURIComponent(name));
  const cell = new URLSearchParams(params).get("cell")?.toUpperCase() ?? "A1";
  if (!sheet || !parseCell(cell)) {
    return null;
  }
  return { sheet, cell };
}
