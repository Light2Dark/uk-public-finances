import type { Route } from "./accounts";
import { sheetLink } from "./library";
import economic from "./spending/economic.json";

export const craSheet = "CRA 2026 database";
export const dimensions = new Map<string, number>([
  ["Department", 0],
  ["Organisation", 1],
  ["Programme", 3],
  ["Function", 4],
  ["Subfunction", 7],
  ["Spending type", 9],
  ["Region", 12],
  ["Country", 13],
]);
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
  links: { label: string; url: string }[];
};
export function evidence(route: Route): Evidence {
  const { item } = route;
  const single = (
    provenance: Evidence["provenance"],
    label: string,
    url: string,
    method: string = provenance,
  ) => ({
    provenance,
    method,
    links: [{ label, url }],
  });
  if (item.dimension) {
    return single(
      "Calculated",
      "View contributing records",
      recordLink(route),
      "Sum of signed 2025–26 records in column S, multiplied by £1,000.",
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
  if (economic.some((r) => r.cell === item.id)) {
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
        url: tes ? sheetLink("tes", "Table_10!F17") : recordLink(route),
      });
    }
    return result;
  }
  return { provenance: "Calculated", method: "Sum of the signed components above.", links: [] };
}
