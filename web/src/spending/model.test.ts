import { test, expect } from "vite-plus/test";

import bridge from "./bridge.json";
import budgets from "./budgets.txt?raw";
import { capitalControl, capitalScenario } from "./capital";
import { decode, project, reconcile } from "./model";
import services from "./services.txt?raw";
import transactions from "./transactions.txt?raw";

test("every supported axis preserves the signed boundary", () => {
  for (const [raw, expected] of [
    [services, 1231973883000],
    [budgets, 1238429417000],
    [transactions, 1094052291000],
  ] as const) {
    const data = decode(raw);
    for (const field of data.fields.keys()) {
      const { groups } = project(data, [], field);
      expect(groups.reduce((n, g) => n + g.amount, 0)).toBe(expected);
    }
  }
});
test("reordering preserves the intersection, including offsets", () => {
  const data = decode(transactions);
  const health = { field: 0, code: data.labels[0]?.indexOf("7. Health") ?? -1 };
  const category = data.fields.indexOf("Economic category");
  const pay = { field: category, code: data.labels[category]?.indexOf("PAY") ?? -1 };
  const byPay = project(data, [health], category).groups.find((g) => g.code === pay.code);
  const byHealth = project(data, [pay], 0).groups.find((g) => g.code === health.code);
  expect(byPay?.amount).toBeGreaterThan(0);
  expect(byHealth?.amount).toBe(byPay?.amount);
  expect(project(data, [health, pay], -1).total).toBe(byPay?.amount);
});
test("published controls preserve unresolved differences", () => {
  expect(bridge.reduce((n, r) => n + Math.abs(reconcile(r.base, r.adjustment, r.earlier)), 0)).toBe(
    2936066000,
  );
  expect(bridge.reduce((n, r) => n + Math.abs(reconcile(r.base, r.adjustment, r.control)), 0)).toBe(
    3678066000,
  );
});

test("capital coverage stays separate from the mapped budget comparison", () => {
  const formation = bridge.find((row) => row.series.includes("MS5Z"));
  expect(formation?.base).toBe(75912490000);
  const { estimate } = capitalScenario({ welsh: false, scottish: false });
  expect(capitalControl - capitalScenario({ welsh: true, scottish: false }).estimate).toBe(
    -655759000,
  );
  expect(capitalControl - capitalScenario({ welsh: false, scottish: true }).estimate).toBe(
    -529441000,
  );
  expect(capitalControl - capitalScenario({ welsh: true, scottish: true }).estimate).toBe(
    -448139000,
  );
  expect(estimate).toBe(79162061000);
  expect(capitalControl - estimate).toBe(-737061000);
});
