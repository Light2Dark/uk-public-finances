import { buildRoutes, type Item } from "./accounts";
import { classifications, scopes, regroup, type Diagram } from "./diagram";

export function readLocation(hash: string) {
  const params = new URLSearchParams(hash.startsWith("#/spending?") ? hash.slice(11) : "");
  const scope =
    scopes.find((x) => x === params.get("scope")) ??
    (hash === "#/" ? "Central government" : "Public sector");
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
