import { buildRoutes, type Item, type Route } from "./accounts";
import { classifications, scopes, regroup, type Classification, type Diagram } from "./diagram";

export function readLocation(hash: string) {
  const params = new URLSearchParams(hash.startsWith("#/spending?") ? hash.slice(11) : "");
  const scope = scopes.find((x) => x === params.get("scope")) ?? "Public sector";
  const by = classifications.find((x) => x === params.get("by")) ?? "Function";
  return { scope, by, params };
}

export function resolveView(model: Diagram, params: URLSearchParams) {
  const fields = params.getAll("axis");
  const groups = new Map(params.getAll("branch").map((id, i) => [id, fields[i]]));
  function apply(item: Item, ancestors: Item[]): Item {
    const field = groups.get(item.id);
    const current = field ? (regroup({ item, ancestors }, field) ?? item) : item;
    if (!current.children.length) {
      return current;
    }
    const children = current.children.map((child) => apply(child, [...ancestors, current]));
    return children.some((child, i) => child !== current.children[i])
      ? { ...current, children }
      : current;
  }
  const right = groups.size ? model.right.map((item) => apply(item, [])) : model.right;
  const routes = groups.size ? buildRoutes([...model.left, ...right]) : model.routes;
  const initial = routes.find(
    (r) => r.item === right[model.scope === "Central government" ? 1 : 0],
  );
  if (!initial) {
    throw Error("No expenditure");
  }
  const route = routes.find((r) => r.item.id === params.get("node")) ?? initial;
  const focus = [...route.ancestors, route.item].find(
    (item) => item.id === params.get("focus") && item.children.length,
  );
  const open = new Set(params.getAll("open"));
  for (const ancestor of route.ancestors) {
    open.add(ancestor.id);
  }
  return { route, focus, open, routes, diagram: groups.size ? { ...model, right, routes } : model };
}

type SelectionView = {
  model: Diagram;
  classification: Classification;
  params: URLSearchParams;
  routes: readonly Route[];
  open: ReadonlySet<string>;
  focus: Item | undefined;
};

export type SelectionOptions = {
  toggle?: boolean | undefined;
  focusBranch?: boolean | undefined;
  axis?: string | undefined;
  peek?: boolean | undefined;
};

export function selectionParams(
  { model, classification, params, routes, open, focus }: SelectionView,
  item: Item,
  { toggle = false, focusBranch = false, axis }: SelectionOptions = {},
) {
  const nextRoute = routes.find((r) => r.item === item);
  if (!nextRoute) {
    return;
  }
  const next = new URLSearchParams(params);
  next.set("scope", model.scope);
  next.set("by", classification);
  next.set("node", item.id);
  if (focusBranch || next.get("view") === "statement") {
    next.delete("view");
  }
  const expanded = new Set(open);
  if (toggle && item.children.length) {
    if (expanded.has(item.id)) {
      for (const r of routes) {
        if (r.item === item || r.ancestors.includes(item)) {
          expanded.delete(r.item.id);
        }
      }
    } else {
      expanded.add(item.id);
    }
  }
  if (axis) {
    const descendants = new Set(
      routes.filter((r) => r.ancestors.includes(item)).map((r) => r.item.id),
    );
    const fields = params.getAll("axis");
    next.delete("axis");
    next.delete("branch");
    params.getAll("branch").forEach((id, i) => {
      const field = fields[i];
      if (field && id !== item.id && !descendants.has(id)) {
        next.append("branch", id);
        next.append("axis", field);
      }
    });
    const original = model.routes.find((r) => r.item.id === item.id)?.item;
    if (original?.children[0]?.dimension?.field !== axis) {
      next.append("branch", item.id);
      next.append("axis", axis);
    }
    for (const id of descendants) {
      expanded.delete(id);
    }
    expanded.add(item.id);
  }
  if (focusBranch) {
    next.set("focus", item.id);
    expanded.add(item.id);
  } else if (focus && item !== focus && !nextRoute.ancestors.includes(focus)) {
    next.delete("focus");
  }
  next.delete("open");
  for (const id of expanded) {
    next.append("open", id);
  }
  return next;
}
