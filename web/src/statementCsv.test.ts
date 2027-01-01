import { csvParse } from "d3-dsv";
import { test, expect } from "vite-plus/test";

import { diagram, scopes, classifications } from "./diagram";
import { resolveView } from "./navigation";
import { statementCsv } from "./statementCsv";

test("CSV separates funding from expenditure and exports signed leaves once", () => {
  for (const scope of scopes) {
    for (const by of scope === "Public sector"
      ? classifications
      : (["Economic category"] as const)) {
      const model = diagram(scope, by);
      const records = csvParse(statementCsv(model));
      expect(records.every((r) => r.Scope === scope && r["Spending by"] === by)).toBe(true);
      const totals = new Map<string, number>();
      for (const row of records) {
        const side = row.Flow ?? "";
        totals.set(side, (totals.get(side) ?? 0) + Number(row["Amount (GBP)"]));
      }
      expect(Object.fromEntries(totals)).toEqual({
        Receipts: model.receipts,
        Borrowing: model.borrowing.value,
        Expenditure: model.total,
      });
    }
  }
});

test("a regional breakdown replaces only its branch in the statement download", () => {
  const model = diagram("Public sector", "Function");
  const health = model.right.find((n) => n.name === "Health");
  expect.assert(health);
  const view = resolveView(
    model,
    new URLSearchParams({ branch: health.id, axis: "Region", node: health.id }),
  );
  const spending = csvParse(statementCsv(view.diagram)).filter((r) => r.Flow === "Expenditure");
  const rows = spending.filter((r) => r["Account path"]?.startsWith("Health / "));
  expect(rows.length).toBe(view.route.item.children.length);
  expect(rows.reduce((n, r) => n + Number(r["Amount (GBP)"]), 0)).toBe(health.value);
  expect(spending.reduce((n, r) => n + Number(r["Amount (GBP)"]), 0)).toBe(model.total);
});
