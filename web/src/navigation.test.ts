import { expect, test } from "vite-plus/test";

import { sum } from "./accounts";
import { diagram, regroup } from "./diagram";
import { readLocation, resolveView } from "./navigation";

test("default entry points open the public sector view", () => {
  for (const hash of ["", "#/", "#/spending"]) {
    expect(readLocation(hash).scope).toBe("Public sector");
  }
});

test("shared locations restore a focused two-level breakdown with the same signed totals", () => {
  const model = diagram("Public sector", "Function");
  const health = model.routes.find((r) => r.item.name === "Health");
  expect.assert(health);
  const grouped = regroup(health, "Department");
  expect.assert(grouped);
  const department = grouped.children[0];
  expect.assert(department);
  const params = new URLSearchParams({
    scope: model.scope,
    by: model.by,
    node: department.id,
    focus: department.id,
  });
  params.append("axis", "Department");
  params.append("branch", health.item.id);
  params.append("axis", "Region");
  params.append("branch", department.id);
  const link = readLocation("#/spending?" + params.toString());
  const view = resolveView(diagram(link.scope, link.by), link.params);
  expect(view.route.item.name).toBe(department.name);
  expect(view.focus).toBe(view.route.item);
  expect(sum(view.route.item.children)).toBe(department.value);
  expect(view.route.item.children.length).toBeGreaterThan(1);
  expect(regroup(view.route, "Function")).toBeUndefined();
});
test("shared central government routes open ancestors and reject unrelated focus", () => {
  const link = readLocation("#/spending?scope=Central+government&node=NMBG&focus=invalid");
  const view = resolveView(diagram(link.scope, link.by), link.params);
  expect(view.route.item.id).toBe("NMBG");
  expect(view.focus).toBeUndefined();
  expect(view.open).toEqual(new Set(view.route.ancestors.map((n) => n.id)));
});
test("Treasury regrouping preserves national, geographic and signed programme totals", () => {
  for (const by of ["Geography", "Function", "Current / capital", "Department"] as const) {
    const model = diagram("Public sector", by);
    for (const route of model.routes.filter((r) => r.item.dimension && r.ancestors.length === 0)) {
      const group = regroup(route, "Organisation");
      expect(group && sum(group.children)).toBe(route.item.value);
    }
  }
});

test("changing a breakdown keeps the overview and updates the selected branch in place", () => {
  const model = diagram("Public sector", "Function");
  const health = model.right.find((item) => item.name === "Health");
  expect.assert(health);
  const params = new URLSearchParams({
    branch: health.id,
    axis: "Department",
    open: health.id,
    node: health.id,
  });
  const view = resolveView(model, params);
  expect(view.focus).toBeUndefined();
  expect(view.open.has(health.id)).toBe(true);
  expect(view.diagram.right).toContain(view.route.item);
  expect(view.route.item.children[0]?.dimension?.field).toBe("Department");
  expect(view.diagram.right.filter((n) => n.id !== health.id)).toEqual(
    model.right.filter((n) => n.id !== health.id),
  );
  expect(sum(view.diagram.right)).toBe(model.total);
  params.set("focus", health.id);
  expect(resolveView(model, params).focus?.children).toEqual(view.route.item.children);
});

test("restoring the default breakdown retains deeper levels and programme identifiers", () => {
  const model = diagram("Public sector", "Function");
  const health = model.right.find((n) => n.name === "Health");
  expect.assert(health);
  const view = resolveView(
    model,
    new URLSearchParams({ branch: health.id, axis: "Subfunction", node: health.id }),
  );
  expect(view.route.item).toBe(health);
  expect(view.route.item.children.some((n) => n.children.length > 0)).toBe(true);
});
