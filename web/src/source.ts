import { parseCell } from "./columns";
import metadata from "./workbook-data/metadata.json";

export const workbookUrl = "#/workbook/ons-" + metadata.release;
export const published = new Date(metadata.publicationDate).toLocaleDateString("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
});

export function sourceUrl(reference: string) {
  const [sheet, cell] = reference.split("!");
  return `${workbookUrl}/${encodeURIComponent(sheet ?? "")}?cell=${cell}`;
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
