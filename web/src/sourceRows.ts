import { craSheet } from "./evidence";
import type { Dataset } from "./library";
import { craAmountColumn, craDimensions, craSegmentColumn, craSpendingTypeColumn } from "./schema";
import recordSets from "./spending/bridge-records.json";
type Cell = string | number | boolean | null;
export type Grid = Cell[][];

export function sourceKind(id: Dataset, sheet: string) {
  const isCra = id === "cra" && sheet === craSheet;
  const oscar = id.startsWith("oscar");
  return { isCra, oscar, records: isCra || oscar };
}

export function filterRows(
  data: Grid,
  params: URLSearchParams,
  id: Dataset,
  sheet: string,
  query = "",
) {
  const { isCra, oscar, records } = sourceKind(id, sheet);
  const ids = Object.entries(recordSets).find(
    ([key]) => id === "oscar" && key === params.get("group"),
  )?.[1];
  if (params.has("group") && !ids) {
    return [];
  }
  if (params.has("org") && (!params.get("org") || !params.get("sub") || (!oscar && !isCra))) {
    return [];
  }
  const included = ids ? new Set(ids) : undefined;
  const header = data[0] ?? [];
  const programme = header.indexOf("SEGMENT_L4_CODE");
  const status = header.indexOf("STATUS_CODE");
  const type = header.indexOf("TYPE_LONG_NAME");
  const department = header.indexOf("SR_GROUP_CODE");
  const org = header.indexOf("ORGANISATION_CODE");
  const sub = header.indexOf("SUB_FUNCTION_CODE");
  const tes = header.indexOf("TES_CODE");
  const selected = [...craDimensions].filter(([key]) => isCra && params.has(key));
  return data
    .map((row, i) => ({ row, n: i + 1 }))
    .filter(({ row, n }) => {
      if (included) {
        if (!included.has(n)) {
          return false;
        }
        if (
          params.has("scottish") &&
          params.get("group") === "MS5Z" &&
          row[programme] === "X075A523"
        ) {
          return false;
        }
        if (
          params.has("welsh") &&
          row[department] === "SR_090" &&
          row[status] === "Submitted" &&
          row[type] === "FINAL OUTTURN"
        ) {
          return false;
        }
      }
      if (
        params.has("org") &&
        oscar &&
        (row[org] !== params.get("org") ||
          row[sub] !== params.get("sub") ||
          row[tes] !== "TES CURRENT")
      ) {
        return false;
      }
      if (
        params.has("org") &&
        isCra &&
        (!String(row[craSegmentColumn]).startsWith(params.get("org") + "-") ||
          !String(row[craSegmentColumn]).endsWith(params.get("sub") ?? "") ||
          row[craSpendingTypeColumn] !== "TES_CUR")
      ) {
        return false;
      }
      if (records && n === 1) {
        return false;
      }
      if (
        selected.length &&
        (!row[craAmountColumn] ||
          !selected.every(
            ([key, i]) =>
              (key === "Region"
                ? String(row[i]).replace("and The Humber", "and the Humber")
                : String(row[i])) === params.get(key),
          ))
      ) {
        return false;
      }
      if (!query) {
        return true;
      }
      return row.some((v) =>
        String(v ?? "")
          .toLowerCase()
          .includes(query),
      );
    });
}
