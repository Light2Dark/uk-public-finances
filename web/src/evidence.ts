import type { Route } from "./accounts";
import { columnName } from "./columns";
import { sheetLink } from "./library";
import { craAmountColumn } from "./schema";
import economic from "./spending/economic.json";

export const craSheet = "CRA 2026 database";

export function recordLink(route: Route) {
  const query = new URLSearchParams({ sheet: craSheet });
  for (const item of [...route.ancestors, route.item]) {
    if (item.dimension) {
      query.set(item.dimension.field, item.dimension.label);
    }
  }
  return "#/sources/cra?" + query.toString();
}
type Evidence = {
  provenance: "Published" | "Calculated";
  method: string;
  links: { label: string; shortLabel?: string; url: string }[];
};
const economicCells = new Set(economic.map((row) => row.cell));
function single(
  provenance: Evidence["provenance"],
  label: string,
  url: string,
  method: string = provenance,
  shortLabel?: string,
): Evidence {
  return {
    provenance,
    method,
    links: [{ label, ...(shortLabel === undefined ? {} : { shortLabel }), url }],
  };
}
export function evidence(route: Route): Evidence {
  const { item } = route;
  if (item.dimension) {
    return single(
      "Calculated",
      "View contributing records",
      recordLink(route),
      `Sum of signed 2025–26 records in column ${columnName(craAmountColumn)}, multiplied by £1,000.`,
      "Records",
    );
  }
  if (item.cell) {
    return single("Published", item.cell, sheetLink("ons", item.cell));
  }
  if (item.inputs) {
    return {
      provenance: "Calculated",
      method: item.description,
      links: item.inputs.map((cell) => ({ label: cell, url: sheetLink("ons", cell) })),
    };
  }
  if (item.revision) {
    return {
      provenance: "Calculated",
      method: "Later estimate less earlier estimate",
      links: [
        { label: "November", url: sheetLink("ons", item.revision.cell) },
        { label: "September", url: sheetLink("ons_september", item.revision.previousCell) },
      ],
    };
  }
  if (economicCells.has(item.id)) {
    return single("Published", "Table 10 · " + item.id, sheetLink("tes", "Table_10!" + item.id));
  }
  if (item.id === "adjustments" || item.id === "rounding") {
    const tes = item.dataset === "tes";
    const residual = item.id === "rounding";
    const ref = tes
      ? residual
        ? "Table_10!F27"
        : "Table_10!F28"
      : residual
        ? "A.1a!F28"
        : "A.1a!F29";
    const result = single(
      residual ? "Calculated" : "Published",
      ref,
      sheetLink(tes ? "tes" : "regions", ref),
      residual ? item.description : "Published adjustment",
    );
    if (residual) {
      result.links.push({
        label: tes ? "Service components" : "All service records",
        ...(tes ? {} : { shortLabel: "Records" }),
        url: tes ? sheetLink("tes", "Table_10!F7") : recordLink(route),
      });
    }
    return result;
  }
  return { provenance: "Calculated", method: "Sum of the signed components above.", links: [] };
}
