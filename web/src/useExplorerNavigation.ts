import { useLayoutEffect, useMemo, useRef, useState } from "react";

import type { Item } from "./accounts";
import type { Classification, Diagram, Scope } from "./diagram";
import { useCompact } from "./Mobile";
import { resolveView, selectionParams, type SelectionOptions } from "./navigation";

type ExplorerEntry = { query: string; y: number };
type AccountHistory = { explorer: ExplorerEntry; steps: number };

function accountHistory(state: unknown): AccountHistory | undefined {
  if (!state || typeof state !== "object" || !("explorer" in state) || !("steps" in state)) {
    return;
  }
  const { explorer, steps } = state;
  if (
    explorer &&
    typeof explorer === "object" &&
    "query" in explorer &&
    typeof explorer.query === "string" &&
    "y" in explorer &&
    typeof explorer.y === "number" &&
    typeof steps === "number" &&
    Number.isSafeInteger(steps) &&
    steps > 0
  ) {
    return { explorer: { query: explorer.query, y: explorer.y }, steps };
  }
  return undefined;
}

export const views = [
  { value: "diagram", label: "Diagram" },
  { value: "list", label: "List" },
  { value: "statement", label: "Statement" },
] as const;
type View = (typeof views)[number]["value"];

export function useExplorerNavigation(
  model: Diagram,
  params: URLSearchParams,
  classification: Classification,
) {
  const [version, setVersion] = useState(0);
  const compact = useCompact();
  const mode = compact
    ? (views.find((view) => view.value === params.get("view"))?.value ?? "diagram")
    : "diagram";
  const statement = mode === "statement";
  const full = compact && !statement && params.has("details") && params.has("node");
  const [entry, setEntry] = useState<ExplorerEntry>(() => {
    const fallback = new URLSearchParams(params);
    fallback.delete("details");
    if (fallback.get("view") === "list") {
      fallback.delete("node");
    }
    return accountHistory(history.state)?.explorer ?? { query: fallback.toString(), y: 0 };
  });
  const backgroundQuery = full ? entry.query : params.toString();
  const backgroundParams = useMemo(() => new URLSearchParams(backgroundQuery), [backgroundQuery]);
  const background = useMemo(() => resolveView(model, backgroundParams), [model, backgroundParams]);
  const current = useMemo(
    () => (full ? resolveView(model, params) : background),
    [full, model, params, background],
  );
  const { routes, route, focus, open } = current;
  const wasFull = useRef(false);
  useLayoutEffect(() => {
    if (wasFull.current && !full) {
      window.scrollTo(0, entry.y);
    }
    wasFull.current = full;
  }, [full, entry.y]);
  function openDetails(next: URLSearchParams) {
    next.set("details", "1");
    const hash = "#/spending?" + next.toString();
    if (hash === location.hash) {
      return;
    }
    const parent = accountHistory(history.state);
    const explorer = full ? entry : { query: params.toString(), y: window.scrollY };
    if (!full) {
      setEntry(explorer);
    }
    location.hash = hash;
    // Only traverse entries created from a known Explorer origin. A shared link has no such origin.
    if (!full || parent) {
      const state: AccountHistory = { explorer, steps: full && parent ? parent.steps + 1 : 1 };
      history.replaceState(state, "");
    }
  }
  function dismiss() {
    if (!full) {
      setDismissed(route.item.id);
      return;
    }
    const state = accountHistory(history.state);
    if (state) {
      history.go(-state.steps);
    } else {
      location.replace("#/spending?" + entry.query);
    }
  }
  const [dismissed, setDismissed] = useState<string>();
  const inspect =
    compact &&
    !statement &&
    params.get("node") === route.item.id &&
    (full || route.item.id !== dismissed);
  function switchView(view: View) {
    const next = new URLSearchParams(params);
    next.set("view", view);
    navigate(next);
  }

  function navigate(next: URLSearchParams) {
    location.hash = "/spending?" + next.toString();
  }
  function change(scope: Scope, by: Classification) {
    const next = new URLSearchParams({ scope, by });
    if (mode !== "diagram") {
      next.set("view", mode);
    }
    navigate(next);
  }
  function select(item: Item, options: SelectionOptions = {}) {
    const next = selectionParams(
      { model, classification, params, routes, open, focus },
      item,
      options,
    );
    if (next) {
      setDismissed(undefined);
      if (compact && !options.focusBranch && !options.toggle && !options.peek) {
        openDetails(next);
        return;
      }
      next.delete("details");
      navigate(next);
    }
  }
  function overview() {
    if (!focus) {
      change(model.scope, classification);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete("focus");
    navigate(next);
  }
  function reset() {
    change(model.scope, classification);
    setVersion(version + 1);
  }
  return {
    version,
    compact,
    mode,
    full,
    inspect,
    background,
    current,
    selectedByUser: backgroundParams.has("node"),
    actions: {
      switchView,
      change,
      select,
      overview,
      reset,
      dismiss,
      expand: () => openDetails(new URLSearchParams(params)),
    },
  };
}
