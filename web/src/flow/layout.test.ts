import { test, expect } from "vite-plus/test";

import { routes } from "../accounts";
import { diagram } from "../diagram";
import { layout } from "./layout";

test("fully expanded branches keep zero values and small deductions distinct", () => {
  const { positions } = layout(new Set(routes.map((p) => p.item.id)));
  expect(positions).toHaveLength(routes.length);
  expect(positions.find((p) => p.item.id === "-NMDL")).toMatchObject({
    width: 2,
    item: { value: -5000000 },
  });
  expect(positions.find((p) => p.item.id === "M9LH")?.width).toBe(0);
});

test("signed scopes keep branch widths on a shared scale", () => {
  const model = diagram("Local government", "Economic category");
  const { positions, height } = layout(new Set(), undefined, model);
  const outgoing = positions.filter((p) => p.direction === 1);
  const incoming = positions.filter((p) => p.direction === -1);
  expect(outgoing.reduce((sum, p) => sum + p.width, 0)).toBeCloseTo(280, 1);
  expect(incoming.reduce((sum, p) => sum + p.width, 0)).toBeLessThanOrEqual(280);
  expect(outgoing.every((p) => p.width > 0 && p.width <= 280)).toBe(true);
  expect(height).toBeLessThan(700);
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
    const parent = positions.find((p) => p.item.id === "International");
    expect.assert(parent);
    const children = positions.filter((p) => parent.item.children.includes(p.item));
    expect(children).toHaveLength(3);
    for (const child of children) {
      expect(child.start).toBe(parent.x);
    }
    expect(children.find((p) => p.item.id === "NMDZ")?.width).toBeLessThan(3);
  }
});
