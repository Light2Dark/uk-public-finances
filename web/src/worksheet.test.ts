import { expect, test } from "vite-plus/test";

import { rows } from "./accounts";
import { columnIndex, columnName, gridColumns, parseCell } from "./columns";
import { resolveSource, sourceUrl, workbookUrl } from "./source";
import { displayNumber, loaders, sheets } from "./worksheet";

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
    const position = parseCell(cell);
    expect.assert(position);
    expect(data.rows[position.row]?.[position.column]).toBe(Number(row.amount_gbp) / 1e6);
  }
});

test("multi-letter columns resolve and parse consistently", () => {
  expect(columnName(25)).toBe("Z");
  expect(columnName(26)).toBe("AA");
  expect(columnIndex("AA")).toBe(26);
  expect(parseCell("AA12")).toEqual({ column: 26, row: 11 });
  expect(parseCell("A0")).toBeUndefined();
  expect(resolveSource(sourceUrl("PSA2!AA1"), sheets)).toEqual({ sheet: "PSA2", cell: "AA1" });
});

test("distinguishes Master from unknown links and supports spaces", () => {
  expect(resolveSource(workbookUrl, sheets)?.sheet).toBe("Master");
  expect(resolveSource(sourceUrl("Cover Sheet!A1"), sheets)?.sheet).toBe("Cover Sheet");
  expect(resolveSource(sourceUrl("Missing!A1"), sheets)).toBeNull();
  expect(resolveSource(sourceUrl("PSA6A!B0"), sheets)).toBeNull();
  expect(() => sourceUrl("Missing cell")).toThrow("Invalid source reference");
  expect(gridColumns([["a"], ["b", "c"]])).toEqual(["A", "B"]);
  expect(gridColumns([])).toEqual([]);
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
