import { test, expect } from "vite-plus/test";

import { accounts, routes, left, right, sum, total } from "./accounts";

test("the diagram covers every central line once and balances", () => {
  const items = routes.map((p) => p.item);
  expect(
    items
      .filter((n) => n.cell)
      .map((n) => n.id)
      .toSorted((a, b) => a.localeCompare(b)),
  ).toEqual(accounts.map((r) => r.series ?? "").toSorted((a, b) => a.localeCompare(b)));
  expect(sum(left)).toBe(total);
  expect(sum(right)).toBe(1249185000000);
  expect(new Set(items.map((n) => n.id)).size).toBe(items.length);
});
