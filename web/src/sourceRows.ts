import { craSheet } from "./evidence";
import type { Dataset } from "./library";
import {
  craAmountColumn,
  craDimensions,
  craSegmentColumn,
  craSpendingTypeColumn,
  oscarAmountColumn,
} from "./schema";
type Cell = string | number | boolean | null;
export type Grid = Cell[][];
export type RecordSets = Readonly<Record<string, readonly number[]>>;

let pending: Promise<RecordSets> | undefined;
export function loadRecordSets(): Promise<RecordSets> {
  if (!pending) {
    pending = import("./spending/bridge-records.json").then(
      (module) => module.default,
      (error: unknown) => {
        pending = undefined;
        throw error;
      },
    );
  }
  return pending;
}

export function sourceKind(id: Dataset, sheet: string) {
  const isCra = id === "cra" && sheet === craSheet;
  const oscar = id.startsWith("oscar");
  return { isCra, oscar, records: isCra || oscar };
}

export function needsRecordSets(id: Dataset, params: URLSearchParams) {
  // Bridge row numbers belong only to the current outturn workbook.
  return id === "oscar" && params.has("group");
}

export function recordTotal(
  rows: readonly { row: Cell[] }[],
  id: Dataset,
  sheet: string,
): number | undefined {
  const { isCra, oscar } = sourceKind(id, sheet);
  const column = isCra ? craAmountColumn : oscar ? oscarAmountColumn : undefined;
  if (column === undefined) {
    return undefined;
  }
  return rows.reduce((total, { row }) => {
    const value = row[column];
    if (value === null || value === undefined || value === "") {
      return total;
    }
    const amount = Number(value);
    return Number.isFinite(amount) ? total + amount * 1000 : total;
  }, 0);
}

export function filterRows(
  data: Grid,
  params: URLSearchParams,
  id: Dataset,
  sheet: string,
  query = "",
  recordSets: RecordSets = {},
) {
  const { isCra, oscar, records } = sourceKind(id, sheet);
  const group = params.get("group");
  const ids =
    needsRecordSets(id, params) && group !== null && Object.hasOwn(recordSets, group)
      ? recordSets[group]
      : undefined;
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
