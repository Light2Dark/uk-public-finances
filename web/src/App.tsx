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
import { AccountSearch } from "./search/AccountSearch";
import { workbookUrl } from "./source";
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

const BreakdownFlow = lazy(() => import("./spending/BreakdownFlow"));
const Workbook = lazy(() => import("./Workbook"));
export function App() {
  const [hash, setHash] = useState(location.hash);
  const [scope, setScope] = useState<Scope>(hash === "#/" ? "Central government" : "Public sector");
  const workbook = hash.startsWith("#/workbook/");
  const methodology = hash === "#/methodology";

  const exploring = !workbook && !methodology;
  const scroll = useRef(0);
  useLayoutEffect(() => {
    function navigate() {
      if (exploring) {
        scroll.current = window.scrollY;
      }
      if (location.hash === "#/") {
        setScope("Central government");
      }
      setHash(location.hash);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, [exploring]);
  useLayoutEffect(() => {
    window.scrollTo(0, exploring ? scroll.current : 0);
  }, [exploring, methodology]);
  const [by, setBy] = useState<Classification>("Function");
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
            href="#/spending"
            aria-current={exploring ? "page" : undefined}
            className="underline-offset-8 aria-[current=page]:text-teal-700 aria-[current=page]:underline"
          >
            Explorer
          </a>
          <a
            href={workbookUrl}
            aria-current={workbook ? "page" : undefined}
            className="underline-offset-8 aria-[current=page]:text-teal-700 aria-[current=page]:underline"
          >
            Workbook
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
      {workbook && (
        <Suspense fallback={<p>Loading workbook…</p>}>
          <Workbook hash={hash} />
        </Suspense>
      )}
      {methodology && <Methodology />}
      <div hidden={!exploring}>
        <Explorer key={scope + by} model={model} setScope={setScope} setBy={setBy} />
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
          className="h-9 justify-between rounded-md border border-slate-300 bg-white px-3 shadow-xs outline-none focus-visible:border-teal-600 focus-visible:ring-3 focus-visible:ring-teal-600/15 data-[state=open]:border-teal-600"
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
  setScope,
  setBy,
}: {
  model: Diagram;
  setScope: (scope: Scope) => void;
  setBy: (by: Classification) => void;
}) {
  const { routes } = model;
  const initialRoute = routes.find(
    (r) => r.item === model.right[model.scope === "Central government" ? 1 : 0],
  );
  if (!initialRoute) {
    throw Error("No expenditure");
  }

  const [detail, setDetail] = useState(false);
  const [route, setRoute] = useState(initialRoute);
  const [open, setOpen] = useState(new Set<string>());
  const [version, setVersion] = useState(0);

  function select(item: Item, toggle = false) {
    setDetail(false);
    const nextRoute = routes.find((r) => r.item === item);
    if (!nextRoute) {
      throw Error(item.id);
    }
    const next = new Set(open);
    for (const ancestor of nextRoute.ancestors) {
      next.add(ancestor.id);
    }
    if (toggle && item.children.length) {
      if (next.has(item.id)) {
        for (const p of routes) {
          if (p.item === item || p.ancestors.includes(item)) {
            next.delete(p.item.id);
          }
        }
      } else {
        next.add(item.id);
      }
    }
    setOpen(next);
    setRoute(nextRoute);
  }
  return (
    <>
      <div className="my-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1">
          <h1 className="text-3xl font-semibold tracking-tight">{model.scope} flows</h1>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
          <Choice label="Scope" options={scopes} value={model.scope} choose={setScope} />
          {model.scope === "Public sector" && (
            <Choice
              label="Spending by"
              options={classifications}
              value={model.by}
              choose={setBy}
              note="Sector uses ONS figures. Other views reconcile Treasury spending to the £2.601bn lower ONS total."
            />
          )}
          <AccountSearch routes={routes} key={version} select={select} />
        </div>
      </div>
      <div className={detail ? "min-w-0" : "grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]"}>
        <div hidden={!detail} className="min-w-0">
          {detail && (
            <Suspense fallback={<p>Loading breakdown…</p>}>
              <BreakdownFlow route={route} back={() => setDetail(false)} />
            </Suspense>
          )}
        </div>
        <div hidden={detail} className="min-w-0">
          <Flow
            model={model}
            key={version}
            route={route}
            open={open}
            choose={(n) => select(n, true)}
            reset={() => {
              setOpen(new Set());
              setRoute(initialRoute);
              setVersion(version + 1);
            }}
          />
        </div>
        {!detail && (
          <Inspector
            model={model}
            route={route}
            select={(n) => select(n)}
            explore={() => setDetail(true)}
          />
        )}
      </div>
      <div hidden={detail}>
        <Statement model={model} />
      </div>
    </>
  );
}
