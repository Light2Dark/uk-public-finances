import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

import { test, expect } from "vite-plus/test";

import { diagram, classifications, scopes } from "./diagram";
import { craSheet, evidence, recordLink } from "./evidence";
import { dataset, type Dataset } from "./library";
import { craAmountColumn, oscarAmountColumn } from "./schema";
import { filterRows, loadRecordSets, needsRecordSets, recordTotal, type Grid } from "./sourceRows";
import bridge from "./spending/bridge.json";
import { comparisonBase } from "./spending/capital";
import history from "./spending/service-history.json";

function load(id: Dataset, sheet?: string): Grid {
  const source = dataset(id);
  const index = sheet ? source.sheets.findIndex((name) => name === sheet) : 0;
  const raw: unknown = JSON.parse(
    gunzipSync(
      readFileSync("public/source-data/" + source.sha256 + "/" + index + ".bin"),
    ).toString(),
  );
  if (!Array.isArray(raw) || !raw.every(Array.isArray)) {
    throw Error(id);
  }
  return raw;
}
test("every statement leaf has source evidence", () => {
  for (const scope of scopes) {
    for (const by of classifications) {
      const missing = diagram(scope, by).routes.filter(
        (r) => !r.item.children.length && !evidence(r).links.length,
      );
      expect(missing).toEqual([]);
    }
  }
});
test("linked service rows reproduce deep and regional selections", () => {
  const data = load("cra", craSheet);
  for (const by of ["Function", "Geography", "Department", "Current / capital"] as const) {
    const routes = diagram("Public sector", by).routes.filter((r) => r.item.dimension);
    for (const route of routes.filter((_, i) => i % 187 === 0)) {
      const query = new URLSearchParams(recordLink(route).split("?")[1]);
      const results = filterRows(data, query, "cra", craSheet);
      expect(results.reduce((n, r) => n + Number(r.row[craAmountColumn]) * 1000, 0)).toBe(
        route.item.value,
      );
      expect(recordTotal(results, "cra", craSheet)).toBe(route.item.value);
    }
  }
});
test("all seven OSCAR comparisons reproduce the linked records with either exclusion", async () => {
  const data = load("oscar");
  const recordSets = await loadRecordSets();
  for (const row of bridge) {
    for (const welsh of [true, false]) {
      for (const scottish of [true, false]) {
        const params = new URLSearchParams({ group: row.series[0] ?? "" });
        if (welsh) {
          params.set("welsh", "1");
        }
        if (scottish) {
          params.set("scottish", "1");
        }
        const records = filterRows(data, params, "oscar", "", "", recordSets);
        expect(records.reduce((sum, r) => sum + Number(r.row[oscarAmountColumn]) * 1000, 0)).toBe(
          comparisonBase(row, { welsh, scottish }),
        );
        expect(recordTotal(records, "oscar", "")).toBe(comparisonBase(row, { welsh, scottish }));
      }
    }
  }
});
test("historical CRA and OSCAR links recover both sides of each comparison", () => {
  const data = load("cra", craSheet);
  for (const id of [
    "oscar",
    "oscar_2024-25",
    "oscar_2023-24",
    "oscar_2022-23",
    "oscar_2021-22",
  ] as const) {
    const raw = load(id);
    for (const item of history.filter((r) => r.year.replace("-", "–") === dataset(id).year)) {
      const query = new URLSearchParams({
        org: item.org,
        sub: item.org === "ESC066" ? "SUB040300" : "SUB030101",
      });
      const col = data[0]?.indexOf(item.year) ?? -1;
      expect(
        filterRows(data, query, "cra", craSheet).reduce((n, r) => n + Number(r.row[col]) * 1000, 0),
      ).toBe(item.cra);
      expect(
        filterRows(raw, query, id, "").reduce(
          (n, r) => n + Number(r.row[oscarAmountColumn]) * 1000,
          0,
        ),
      ).toBe(item.oscar);
      for (const entry of item.entries) {
        expect(Number(raw[entry.row - 1]?.[oscarAmountColumn]) * 1000).toBe(
          entry.amount * (item.org === "ESC066" ? -1 : 1),
        );
      }
    }
  }
});

test("unknown record selections never fall back to the full workbook", async () => {
  const sample = [["AMOUNT"], [200]];
  const recordSets = await loadRecordSets();
  expect(
    filterRows(sample, new URLSearchParams("group=missing"), "oscar", "", "", recordSets),
  ).toEqual([]);
  expect(filterRows(sample, new URLSearchParams("org=ESC066"), "oscar", "")).toEqual([]);
  const group = new URLSearchParams("group=MS5Z");
  expect(needsRecordSets("oscar_2024-25", group)).toBe(false);
  expect(filterRows(sample, group, "oscar_2024-25", "", "", { MS5Z: [2] })).toEqual([]);
});

test("Treasury links resolve to the published parent adjustments and individual components", () => {
  for (const entry of bridge) {
    const sheet = load("november", "Table_8_" + entry.cell.slice(1, 4));
    const value = (cell: string) => Math.round(Number(sheet[Number(cell.slice(1)) - 1]?.[5]) * 1e9);
    expect(value(entry.cell.slice(5))).toBe(entry.adjustment);
    for (const component of entry.components) {
      expect(value(component.cell)).toBe(component.amount);
    }
  }
});
test("the guide's Treasury cell contributes to the State Pension branch", () => {
  const route = diagram("Public sector", "Function").routes.find(
    (r) => r.item.programmeCode === "S032A044",
  );
  if (!route) {
    throw Error("Missing State Pension");
  }
  const data = load("cra", craSheet);
  const query = new URLSearchParams(recordLink(route).split("?")[1]);
  const records = filterRows(data, query, "cra", craSheet);
  expect(Number(data[10955]?.[craAmountColumn])).toBe(21248579);
  expect(records.some(({ row }) => row === data[10955])).toBe(true);
  expect(recordTotal(records, "cra", craSheet)).toBe(route.item.value);
});

test("reconciliation distinguishes published adjustments from calculated differences", () => {
  const routes = diagram("Public sector", "Function").routes;
  const provenance = new Map(routes.map((route) => [route.item.id, evidence(route).provenance]));
  expect(provenance.get("adjustments")).toBe("Published");
  expect(provenance.get("rounding")).toBe("Calculated");
  expect(provenance.get("bridge")).toBe("Calculated");
});
