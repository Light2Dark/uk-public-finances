import { test, expect } from "vite-plus/test";

import { sum } from "./accounts";
import { diagram, classifications } from "./diagram";
import { layout } from "./flow/layout";
import { programmeTitle } from "./programmes";
import { makeScore } from "./search/search";
test("public views preserve funding, unique paths and signed expenditure", () => {
  for (const by of classifications) {
    const model = diagram("Public sector", by);
    expect(model.total).toBe(1362997000000);
    expect(model.receipts).toBe(1232306000000);
    expect(new Set(model.routes.map((r) => r.item.id)).size).toBe(model.routes.length);
    expect(
      model.routes.filter(({ item }) => item.children.length && sum(item.children) !== item.value),
    ).toEqual([]);
    expect(sum(model.right)).toBe(sum(model.left));
    const positions = layout(new Set(), undefined, model).positions;
    expect(positions.every((p) => Number.isFinite(p.width))).toBe(true);
  }
});
test("functional search indexes the selected spending tree", () => {
  const model = diagram("Public sector", "Function");
  const health = model.right.find((x) => x.name === "Health");
  expect(health?.value).toBe(257646780000);
  expect(makeScore(model.routes)(health?.id ?? "", "health")).toBe(1);
});
test("consolidation cancels transfers and keeps borrowing separate", () => {
  const central = diagram("Central government", "Economic category");
  const local = diagram("Local government", "Economic category");
  expect(local.receipts).toBe(69769000000);
  expect(local.borrowing.value).toBe(15973000000);
  expect(central.borrowing.value).toBe(125178000000);
  const grant = central.routes.find((r) => r.item.id === "QYJR");
  const offset = local.routes.find((r) => r.item.id === "-QYJR");
  expect(offset?.item.value).toBe(-Number(grant?.item.value));
});

test("programme codes stay searchable and the full title fits the canvas", () => {
  const model = diagram("Public sector", "Function");
  const route = model.routes.find((r) => r.item.programmeCode === "S032A087");
  expect.assert(route);
  expect(route.item.name).toBe("Personal Independence Payment");
  expect(makeScore(model.routes)(route.item.id, "S032A087")).toBeGreaterThan(0);
  const { positions, width } = layout(new Set(route.ancestors.map((a) => a.id)), undefined, model);
  const node = positions.find((p) => p.item === route.item);
  expect.assert(node);
  expect(node.lines.join(" ")).toBe(route.item.name);
  expect(
    node.x + 13 + Math.max(...node.lines.map((line) => line.length * 9)) + 24,
  ).toBeLessThanOrEqual(width);
});

import { decode, project, resolveFilters } from "./spending/model";
import services from "./spending/services.txt?raw";

test("every geography branch opens the same signed amount in the regional records", () => {
  const model = diagram("Public sector", "Geography");
  const data = decode(services);
  expect(model.routes.filter((r) => r.item.name === "Yorkshire and the Humber")).toHaveLength(1);
  for (const { item, ancestors } of model.routes.filter((r) => r.item.dimension)) {
    const filters = [...ancestors, item].flatMap((x) => (x.dimension ? [x.dimension] : []));
    expect(project(data, resolveFilters(data, filters), -1).total).toBe(item.value);
  }
});

test("published differences stay separate from service spending", () => {
  for (const by of [
    "Function",
    "Department",
    "Geography",
    "Current / capital",
    "Economic category",
  ] as const) {
    const model = diagram("Public sector", by);
    const amounts = new Map(model.routes.map(({ item }) => [item.id, item.value]));
    const economic = by === "Economic category";
    expect(amounts.get("rounding")).toBe(economic ? 1000000 : 117000);
    expect(amounts.get("adjustments")).toBe(economic ? 135429000000 : 133624000000);
    expect(amounts.get("revision")).toBe(-2601000000);
  }
});
test("release difference traces each sector to both ONS editions", () => {
  const revision = diagram("Public sector", "Function").routes.find(
    ({ item }) => item.id === "revision",
  )?.item;
  const changes = revision?.children ?? [];
  expect(changes.map((item) => item.value)).toEqual([
    -883000000, -1143000000, -846000000, 271000000, 0,
  ]);
  for (const item of changes) {
    expect(item.revision?.after).toBe((item.revision?.before ?? NaN) + item.value);
  }
  expect(changes.reduce((total, item) => total + item.value, 0)).toBe(revision?.value);
});
test("programme labels retain acronyms and possessives", () => {
  expect(programmeTitle("S032A037-CARER'S ALLOWANCE")).toBe("Carer's Allowance");
  expect(programmeTitle("S007A001-SIA")).toBe("SIA");
  expect(programmeTitle("S013A045-ACAS")).toBe("ACAS");
  expect(programmeTitle("S905A001-UKAEA SUPERANNUATION FUNDS")).toBe("UKAEA Superannuation Funds");
});
