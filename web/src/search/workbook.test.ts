import { expect, test } from "vite-plus/test";

import { rows } from "../accounts";
import { index } from "../worksheet";
import { searchWorkbook } from "./workbook";

test.each([
  ["VAT", "PSA6D_1!C63"],
  [" value-ADDED tax ", "PSA6D_1!C63"],
  ["diesel", "PSA6D_1!F63"],
  ["pay as you earn", "PSA6D_2!E63"],
  ["  ms6W ", "PSA6D_2!E63"],
  ["net borrowing", "PSA6B_2!J63"],
  ["£210,830,000,000", "PSA6D_1!C63"],
  ["taxes production vat", "PSA6D_1!C63"],
])("%s leads to the annual value at %s", (query, ref) => {
  expect(searchWorkbook(query).accounts[0]?.ref).toBe(ref);
});

test("signed codes keep distinct figures and put the Explorer account first", () => {
  for (const query of ["nmfj", "-NMFJ"]) {
    const result = searchWorkbook(query);
    expect(result.accounts.map((item) => item.ref)).toEqual(["PSA6B_2!J63", "PSA2!B63"]);
    expect(result.labels.slice(0, 7).map((item) => item.ref)).toContain("PSA6B_2!J6");
    expect(result.accounts[0]?.amount).toBe(125178000000);
  }
});

test("all source links round trip and exact series include every relevant figure", () => {
  for (const row of rows) {
    const ref = row.source_cell ?? "";
    const result = searchWorkbook(ref);
    expect(result.direct).toBe(ref);
    expect(result.accounts[0]?.ref).toBe(ref);
    expect(searchWorkbook(row.series ?? "").accounts.map((a) => a.ref)).toContain(ref);
  }
});

test("cell lookup uses the active sheet only for bare addresses", () => {
  expect(searchWorkbook("j63", "PSA6B_2").direct).toBe("PSA6B_2!J63");
  expect(searchWorkbook("J63").direct).toBeUndefined();
  expect(searchWorkbook("cover sheet!a1", "PSA2").direct).toBe("Cover Sheet!A1");
  expect(searchWorkbook("unknown!A1", "PSA2").direct).toBeUndefined();
  expect(searchWorkbook("A0", "PSA2").direct).toBeUndefined();
});

test("worksheet matches survive pagination, without duplicating direct links", () => {
  const result = searchWorkbook("net borrowing");
  const expected = Object.values(index)
    .flatMap((sheet) => Object.values(sheet))
    .filter((label) => /net borrowing/i.test(label));
  expect(expected.length).toBeGreaterThan(50);
  expect(result.labels.length).toBeGreaterThanOrEqual(expected.length);
  expect(new Set(result.labels.map((hit) => hit.ref)).size).toBe(result.labels.length);
  expect(searchWorkbook("PSA6B_2!J6").labels.some((hit) => hit.ref === "PSA6B_2!J6")).toBe(false);
});

test("clearing restores master order and meaningless input never opens a figure", () => {
  expect(searchWorkbook(" ").accounts.map((a) => a.ref)).toEqual(
    rows.map((row) => row.source_cell),
  );
  for (const query of ["---", "zzzzzzzzzz"]) {
    expect(searchWorkbook(query)).toEqual({ accounts: [], labels: [], direct: undefined });
  }
});
