import { expect, test } from "vite-plus/test";

import { rows } from "./accounts";
import { resolveSource, sourceUrl, workbookUrl } from "./source";
import { displayNumber, index, loaders, search, sheets } from "./worksheet";

test("every master link resolves to its published worksheet and amount", async () => {
  for (const row of rows) {
    const reference = row.source_cell ?? "";
    const route = resolveSource(sourceUrl(reference), sheets);
    if (!route) {
      throw new Error("Unknown reference " + reference);
    }
    const { sheet, cell } = route;
    expect(sheet + "!" + cell).toBe(reference);
    const load = loaders[`./workbook-data/${sheet}.json`];
    if (!load) {
      throw new Error("No worksheet for " + reference);
    }
    const data = await load();
    const amount = data.rows[Number(cell.slice(1)) - 1]?.[cell.charCodeAt(0) - 65];
    expect(amount).toBe(Number(row.amount_gbp) / 1e6);
  }
});

test("distinguishes Master from unknown links and supports spaces", () => {
  expect(resolveSource(workbookUrl, sheets)?.sheet).toBe("Master");
  expect(resolveSource(sourceUrl("Cover Sheet!A1"), sheets)?.sheet).toBe("Cover Sheet");
  expect(resolveSource(sourceUrl("Missing!A1"), sheets)).toBeNull();
  expect(resolveSource(sourceUrl("PSA6A!B0"), sheets)).toBeNull();
});

test("published precision is independent of the stored number", async () => {
  const sheet = await loaders["./workbook-data/PSA6A.json"]?.();
  const raw = sheet?.rows[33]?.[7];
  if (typeof raw !== "number") {
    throw new Error("Missing PSA6A!H34");
  }
  expect(raw).toBeCloseTo(4.07044908, 8);
  expect(displayNumber(raw, sheet?.formats.H34)).toBe("4.1");
  expect(displayNumber(10, "0.0")).toBe("10.0");
});

test("search keeps later matches and ranks exact series first", () => {
  expect(search(index, "net borrowing").length).toBeGreaterThan(50);
  expect(search({ Sheet: { A1: "See NMFJ", B1: "-NMFJ" } }, "nmfj")[0]?.ref).toBe("Sheet!B1");
});
