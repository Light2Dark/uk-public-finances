import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, Moon, Sun } from "lucide-react";
import { lazy, useId, useMemo, Suspense, useLayoutEffect, useState, useRef } from "react";

import type { Item } from "./accounts";
import {
  diagram,
  scopes,
  classifications,
  type Scope,
  type Classification,
  type Diagram,
} from "./diagram";
import { Flow } from "./flow/Flow";
import { Inspector } from "./Inspector";
import { LogoMark } from "./Logo";
import { Methodology } from "./Methodology";
import { readLocation, resolveView } from "./navigation";
import { AccountSearch } from "./search/AccountSearch";
import { Statement } from "./Statement";

function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  const nextTheme = dark ? "light" : "dark";
  const label = `Switch to ${nextTheme} mode`;

  function toggleTheme() {
    document.documentElement.dataset.theme = nextTheme;
    setDark(!dark);
    try {
      localStorage.setItem("theme", nextTheme);
    } catch {
      // Keep the selection for this page when storage is disabled.
    }
  }

  return (
    <button type="button" aria-label={label} title={label} onClick={toggleTheme}>
      {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
    </button>
  );
}

const Sources = lazy(() => import("./Sources"));
const Workbook = lazy(() => import("./Workbook"));
export function App() {
  const [hash, setHash] = useState(location.hash);
  const [explorerHash, setExplorerHash] = useState(hash);
  const { scope, by, params } = useMemo(() => readLocation(explorerHash), [explorerHash]);
  const workbook = hash.startsWith("#/workbook/");
  const methodology = hash === "#/methodology";

  const sources = hash.startsWith("#/sources");
  const libraryPage = sources ? hash.split("?")[0] : "";
  const exploring = !workbook && !methodology && !sources;
  const scroll = useRef(0);
  useLayoutEffect(() => {
    function navigate() {
      if (exploring) {
        scroll.current = window.scrollY;
      }
      if (
        !location.hash.startsWith("#/sources") &&
        !location.hash.startsWith("#/workbook/") &&
        location.hash !== "#/methodology"
      ) {
        setExplorerHash(location.hash);
      }
      setHash(location.hash);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, [exploring]);
  useLayoutEffect(() => {
    window.scrollTo(0, exploring ? scroll.current : 0);
  }, [exploring, methodology, libraryPage]);

  const model = useMemo(() => diagram(scope, by), [scope, by]);
  return (
    <main className="mx-auto px-4 md:px-8 lg:px-12 xl:px-20">
      <header className="flex flex-wrap items-center gap-x-8 gap-y-2 border-b border-slate-200 py-5">
        <div className="flex items-center gap-2.5">
          <LogoMark className="h-7 w-7" />
          <span className="font-brand text-[1.3125rem] leading-none font-semibold tracking-[-0.008em]">
            UK Public Finances
          </span>
        </div>
        <nav className="flex flex-wrap gap-5 text-sm font-medium">
          <a
            href={
              explorerHash.startsWith("#/spending") || explorerHash === "#/"
                ? explorerHash
                : "#/spending"
            }
            aria-current={exploring ? "page" : undefined}
            className="underline-offset-8 aria-[current=page]:text-teal-700 aria-[current=page]:underline"
          >
            Explorer
          </a>
          <a
            href="#/sources"
            aria-current={workbook || sources ? "page" : undefined}
            className="underline-offset-8 aria-[current=page]:text-teal-700 aria-[current=page]:underline"
          >
            Sources
          </a>
          <a
            href="#/methodology"
            aria-current={methodology ? "page" : undefined}
            className="underline-offset-8 aria-[current=page]:text-teal-700 aria-[current=page]:underline"
          >
            Methodology
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          April 2025 – March 2026
          <ThemeToggle />
        </div>
      </header>
      {sources && (
        <Suspense fallback={<p>Loading sources…</p>}>
          <Sources hash={hash} />
        </Suspense>
      )}
      {workbook && (
        <Suspense fallback={<p>Loading workbook…</p>}>
          <a className="mt-5 inline-block text-sm text-teal-700" href="#/sources">
            ← All sources
          </a>
          <Workbook hash={hash} />
        </Suspense>
      )}
      {methodology && <Methodology />}
      <div hidden={!exploring}>
        <Explorer key={scope + by} model={model} params={params} classification={by} />
      </div>
      <footer className="mt-6 border-t border-slate-200 py-6 text-sm leading-relaxed text-slate-500">
        <p>
          Contains public sector information licensed under the{" "}
          <a
            className="underline"
            href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/"
          >
            Open Government Licence v3.0
          </a>
          .
        </p>
      </footer>
    </main>
  );
}

const descriptions: Record<Scope | Classification, string> = {
  "Public sector": "Consolidated UK spending excluding public sector banks.",
  "Central government": "Departments and agencies, including grants to councils.",
  "Local government": "Council spending net of central government grants.",
  Function: "Services such as health, education and defence.",
  "Economic category": "Types of spending such as pay, purchases and grants.",
  Geography:
    "Countries and regions, including spending outside the UK and amounts with no regional allocation.",
  Department: "Departments and public bodies reporting the spending.",
  Sector: "Each sector’s contribution to the ONS total.",
  "Current / capital": "Day-to-day spending and investment.",
};

function Choice<T extends Scope | Classification>({
  label,
  options,
  value,
  choose,
  note,
}: {
  label: string;
  options: readonly T[];
  value: string;
  choose: (choice: T) => void;
  note?: string;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <label htmlFor={id}>{label}</label>
      <Select.Root
        value={value}
        onValueChange={(next) => {
          const option = options.find((x) => x === next);
          if (option) {
            choose(option);
          }
        }}
      >
        <Select.Trigger
          id={id}
          className="h-8 justify-between rounded-md border border-slate-300 bg-white px-3 shadow-xs outline-none focus-visible:border-teal-600 focus-visible:ring-3 focus-visible:ring-teal-600/15 data-[state=open]:border-teal-600"
        >
          <span className="grid text-left">
            {options.map((x) => (
              <span
                key={x}
                aria-hidden
                className="invisible col-start-1 row-start-1 whitespace-nowrap"
              >
                {x}
              </span>
            ))}
            <span className="col-start-1 row-start-1">
              <Select.Value />
            </span>
          </span>
          <Select.Icon asChild>
            <ChevronDown className="text-slate-500" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="popper"
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className="z-30 w-[min(26rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-slate-200 bg-white text-sm shadow-lg"
          >
            <Select.Viewport className="max-h-[var(--radix-select-content-available-height)] p-1">
              {options.map((option, index) => (
                <Select.Item
                  key={option}
                  value={option}
                  textValue={option}
                  aria-describedby={id + "-" + index}
                  className="relative block cursor-pointer rounded-md py-1.5 pr-3 pl-9 outline-none select-none data-highlighted:bg-teal-50 data-[state=checked]:text-teal-800"
                >
                  <Select.ItemIndicator className="absolute top-2 left-3">
                    <Check size={16} />
                  </Select.ItemIndicator>
                  <span className="font-medium">
                    <Select.ItemText>{option}</Select.ItemText>
                  </span>
                  <span id={id + "-" + index} className="block text-xs leading-4 text-slate-500">
                    {descriptions[option]}
                  </span>
                </Select.Item>
              ))}
              {note && (
                <p className="mt-1 border-t border-slate-200 px-3 py-2 text-xs leading-4 text-slate-500">
                  {note}
                </p>
              )}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}

function Explorer({
  model,
  params,
  classification,
}: {
  model: Diagram;
  params: URLSearchParams;
  classification: Classification;
}) {
  const {
    routes,
    route,
    focus,
    open,
    diagram: visible,
  } = useMemo(() => resolveView(model, params), [model, params]);
  const [version, setVersion] = useState(0);
  const [copied, setCopied] = useState<URLSearchParams>();

  function navigate(next: URLSearchParams) {
    location.hash = "/spending?" + next.toString();
  }
  function change(scope: Scope, by: Classification) {
    navigate(new URLSearchParams({ scope, by }));
  }
  function select(item: Item, toggle = false, focusBranch = false, axis?: string) {
    const nextRoute = routes.find((r) => r.item === item);
    if (!nextRoute) {
      return;
    }
    const next = new URLSearchParams(params);
    next.set("scope", model.scope);
    next.set("by", classification);
    next.set("node", item.id);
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
    navigate(next);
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
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(params);
    } catch {
      window.prompt("Copy this link", location.href);
    }
  }
  return (
    <>
      <div className="my-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1">
          <h1 className="text-3xl font-semibold tracking-tight">{model.scope} flows</h1>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
          <Choice
            label="Scope"
            options={scopes}
            value={model.scope}
            choose={(scope) => change(scope, classification)}
          />
          {model.scope === "Public sector" && (
            <Choice
              label="View by"
              options={classifications}
              value={model.by}
              choose={(by) => change(model.scope, by)}
              note="Sector uses ONS figures. Other views reconcile Treasury spending to the £2.601bn lower ONS total."
            />
          )}
          <AccountSearch routes={routes} key={version} select={(item) => select(item)} />
        </div>
      </div>
      <div className="mb-3 flex items-center justify-between gap-3 border-b border-slate-200 pb-2 text-sm">
        <nav aria-label="Selected flow" className="flex flex-wrap items-center gap-1">
          <button className="text-teal-700" onClick={overview}>
            {focus ? "Exit focus" : "Overview"}
          </button>
          {[...route.ancestors, route.item].map((n) => (
            <span className="inline-flex items-center gap-1" key={n.id}>
              /{" "}
              {n === route.item ? (
                <strong>{n.name}</strong>
              ) : (
                <button className="text-teal-700" onClick={() => select(n)}>
                  {n.name}
                </button>
              )}
            </span>
          ))}
        </nav>
        <button className="shrink-0" onClick={() => void copyLink()}>
          {copied === params ? "Link copied" : "Copy link"}
        </button>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <Flow
            model={visible}
            key={version + ":" + (focus?.id ?? "")}
            focus={focus}
            route={route}
            open={open}
            choose={(n) => select(n, true)}
            reset={() => {
              change(model.scope, classification);
              setVersion(version + 1);
            }}
          />
        </div>
        <Inspector
          model={visible}
          original={model.routes.find((r) => r.item.id === route.item.id)?.item}
          route={route}
          select={(n) => select(n)}
          focus={focus === route.item ? undefined : () => select(route.item, false, true)}
          group={(axis) => select(route.item, false, false, axis)}
        />
      </div>
      <Statement model={visible} />
    </>
  );
}
