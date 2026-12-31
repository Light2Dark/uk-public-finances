import { test, expect } from "vite-plus/test";
import { accounts, routes, left, right, sum, total } from "./accounts";
import { layout } from "./layout";
test("the diagram covers every central line once and balances", () => {
  const items = routes.map((p) => p.at(-1)!);
  expect(
    items
      .filter((n) => n.cell)
      .map((n) => n.id)
      .sort(),
  ).toEqual(accounts.map((r) => r.series).sort());
  expect(sum(left)).toBe(total);
  expect(sum(right)).toBe(1249185000000);
  expect(new Set(items.map((n) => n.id)).size).toBe(items.length);
});
test("fully expanded branches keep zero values and small deductions distinct", () => {
  const { positions } = layout(new Set(routes.map((p) => p.at(-1)!.id)));
  expect(positions).toHaveLength(routes.length);
  expect(positions.find((p) => p.item.id === "-NMDL")).toMatchObject({
    width: 2,
    item: { value: -5000000 },
  });
  expect(positions.find((p) => p.item.id === "M9LH")?.width).toBe(0);
});
test("international flows stay joined through expansion and collapse", () => {
  const open = new Set(["Transfers & grants", "International"]);
  for (const fraction of [0.1, 0.5, 1]) {
    const { positions } = layout(
      open,
      new Map([
        ["Transfers & grants", 1],
        ["International", fraction],
      ]),
    );
    const parent = positions.find((p) => p.item.id === "International")!;
    const children = positions.filter((p) => parent.item.children.includes(p.item));
    expect(children).toHaveLength(3);
    for (const child of children) expect(child.start).toBe(parent.x);
    expect(children.find((p) => p.item.id === "NMDZ")!.width).toBeLessThan(3);
  }
});
