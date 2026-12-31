import { expect, test } from "vite-plus/test";
import { routes } from "./accounts";
import { accountScore } from "./search";

function matches(query: string) {
  return routes
    .map((path) => path.at(-1)!)
    .filter((item) => accountScore(item.id, query) > 0)
    .sort((a, b) => accountScore(b.id, query) - accountScore(a.id, query))
    .map((item) => item.name);
}

test("names outrank aliases and description matches", () => {
  expect(matches("petrol")).toEqual(["Petroleum tax", "Fuel duty", "Business taxes"]);
  expect(matches(" PAYE ")).toEqual(["PAYE", "Personal taxes"]);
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
  for (const path of routes) {
    const item = path.at(-1)!;
    if (!item.cell) continue;
    const code = item.id.replace(/^-/, "").toLowerCase();
    for (let length = 1; length <= code.length; length++) {
      expect(accountScore(item.id, code.slice(0, length))).toBeGreaterThan(0);
    }
    expect(accountScore(item.id, code)).toBe(1);
  }
});
