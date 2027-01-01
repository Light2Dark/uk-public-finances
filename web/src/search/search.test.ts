import { expect, test } from "vite-plus/test";

import { routes } from "../accounts";
import { makeScore } from "./search";

const accountScore = makeScore(routes);

function matches(query: string) {
  return routes
    .map(({ item }) => item)
    .filter((item) => accountScore(item.id, query) > 0)
    .toSorted((a, b) => accountScore(b.id, query) - accountScore(a.id, query))
    .map((item) => item.name);
}

test("names outrank aliases and description matches", () => {
  expect(matches("petrol").slice(0, 3)).toEqual(["Petroleum tax", "Fuel duty", "Business taxes"]);
  expect(matches(" PAYE ").slice(0, 2)).toEqual(["PAYE", "Income & capital gains"]);
});

test("original ONS labels remain searchable alongside plain English descriptions", () => {
  expect(matches("output for own final use")).toContain("Output offset");
  expect(matches("in-house research")).toContain("Output offset");
});

test("series codes accept either sign convention and mixed case", () => {
  expect(matches("ms6w")).toEqual(["PAYE"]);
  expect(matches("NMDL")).toEqual(["From abroad"]);
  expect(matches("-NMDL")).toEqual(["From abroad"]);
});

test("word prefixes outrank embedded matches and unrelated letters are excluded", () => {
  expect(accountScore("MS62", "ta")).toBeGreaterThan(accountScore("BKST", "ta"));
  expect(matches("value-added tax")[0]).toBe("VAT");
  expect(matches("ptrol")).toEqual([]);
});

test("series suggestions remain visible while typing", () => {
  for (const { item } of routes) {
    if (!item.cell) {
      continue;
    }
    const code = item.id.replace(/^-/, "").toLowerCase();
    for (let length = 1; length <= code.length; length++) {
      expect(accountScore(item.id, code.slice(0, length))).toBeGreaterThan(0);
    }
    expect(accountScore(item.id, code)).toBe(1);
  }
});
