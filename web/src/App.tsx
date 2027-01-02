import { Moon, Sun } from "lucide-react";
import { lazy, useId, useMemo, Suspense, useLayoutEffect, useState, useRef } from "react";

import {
  diagram,
  scopes,
  classifications,
  type Scope,
  type Classification,
  type Diagram,
} from "./diagram";
import { Dropdown } from "./Dropdown";
import { Flow } from "./flow/Flow";
import { FlowList } from "./FlowList";
import { Inspector } from "./Inspector";
import { GitHubMark, LogoMark } from "./Logo";
import Methodology from "./Methodology";
import { readLocation } from "./navigation";
import { AccountSearch } from "./search/AccountSearch";
import Sources from "./Sources";
import { Statement } from "./Statement";
import { TableLoading } from "./Status";
import { useExplorerNavigation, views } from "./useExplorerNavigation";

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

function pageOf(hash: string) {
  if (hash.startsWith("#/workbook/")) {
    return "workbook";
  }
  if (hash === "#/methodology") {
    return "methodology";
  }
  return hash.startsWith("#/sources") ? "sources" : "explorer";
}

const Workbook = lazy(() => import("./Workbook"));
export function App() {
  const [hash, setHash] = useState(location.hash);
  const [explorerHash, setExplorerHash] = useState(hash);
  const { scope, by, params } = useMemo(() => readLocation(explorerHash), [explorerHash]);
  const currentPage = pageOf(hash);
  const workbook = currentPage === "workbook";
  const methodology = currentPage === "methodology";
  const sources = currentPage === "sources";
  const libraryPage = sources ? (hash.split("?")[0] ?? "") : "";
  const exploring = currentPage === "explorer";
  const scroll = useRef(new Map<string, number>());
  const page = exploring ? "explorer" : methodology ? "guide" : workbook ? "workbook" : libraryPage;
  const [visitedGuide, setVisitedGuide] = useState(methodology);
  const [visitedCatalogue, setVisitedCatalogue] = useState(sources);
  const [origin, setOrigin] = useState("");
  useLayoutEffect(() => {
    function navigate() {
      scroll.current.set(page, window.scrollY);
      if (exploring || methodology) {
        setOrigin(hash || "#/spending");
      }
      if (location.hash === "#/methodology") {
        setVisitedGuide(true);
      }
      if (location.hash.startsWith("#/sources")) {
        setVisitedCatalogue(true);
      }
      if (pageOf(location.hash) === "explorer") {
        setExplorerHash(location.hash);
      }
      setHash(location.hash);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, [page, hash, exploring, methodology]);
  useLayoutEffect(() => {
    window.scrollTo(0, scroll.current.get(page) ?? 0);
  }, [page]);

  const model = useMemo(() => diagram(scope, by), [scope, by]);
  return (
    <main className="mx-auto px-4 md:px-6 xl:px-20">
      <header className="masthead flex flex-wrap items-center gap-x-8 gap-y-2 border-b border-slate-200 py-5">
        <a href="#/" className="flex items-center gap-2.5 hover:text-teal-800">
          <LogoMark className="h-7 w-7" />
          <span className="font-brand text-[1.3125rem] leading-none font-semibold tracking-[-0.008em]">
            UK Public Finances
          </span>
        </a>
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
            How it works
          </a>
          <span className="self-center text-xs text-slate-500 min-[24rem]:hidden">2025–26</span>
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="max-sm:hidden">April 2025 – March 2026</span>
          <span className="sm:hidden">2025–26</span>
          <ThemeToggle />
          <a
            href="https://github.com/Light2Dark/uk-public-finances"
            target="_blank"
            rel="noreferrer"
            aria-label="View source on GitHub"
            title="View source on GitHub"
            className="inline-flex rounded-md p-1.5 hover:bg-slate-100 hover:text-teal-800"
          >
            <GitHubMark className="h-4 w-4" />
          </a>
        </div>
      </header>
      {(workbook || (sources && libraryPage !== "#/sources")) && (
        <nav
          aria-label="Source navigation"
          className="flex items-center gap-5 text-sm text-teal-800"
        >
          {origin && (
            <a
              href={origin}
              aria-label={origin === "#/methodology" ? "Return to guide" : "Return to Explorer"}
              className="inline-flex min-h-11 items-center font-medium"
            >
              ← {origin === "#/methodology" ? "Guide" : "Explorer"}
            </a>
          )}
          <a className="inline-flex min-h-11 items-center" href="#/sources">
            ← All sources
          </a>
        </nav>
      )}
      {visitedCatalogue && (
        <div hidden={!sources}>
          <Sources hash={sources ? hash : "#/sources"} />
        </div>
      )}
      {workbook && (
        <Suspense
          fallback={
            <div className="mt-5 flex h-[calc(100dvh-8rem)] min-h-96 flex-col border border-slate-200">
              <TableLoading label="Loading workbook…" />
            </div>
          }
        >
          <Workbook hash={hash} />
        </Suspense>
      )}
      {visitedGuide && (
        <div hidden={!methodology}>
          <Methodology />
        </div>
      )}
      <div hidden={!exploring}>
        <Explorer
          active={exploring}
          key={scope + by}
          model={model}
          params={params}
          classification={by}
        />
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
      <Dropdown
        id={id}
        value={value}
        onValueChange={(next) => {
          const option = options.find((x) => x === next);
          if (option) {
            choose(option);
          }
        }}
        options={options.map((option) => ({
          value: option,
          label: option,
          description: descriptions[option],
        }))}
        note={note}
        matchLongest
        contentClassName="w-[min(26rem,calc(100vw-1.5rem))]"
      />
    </div>
  );
}

function Explorer({
  active,
  model,
  params,
  classification,
}: {
  active: boolean;
  model: Diagram;
  params: URLSearchParams;
  classification: Classification;
}) {
  const { version, compact, mode, full, inspect, background, selectedByUser, current, actions } =
    useExplorerNavigation(model, params, classification);
  const { routes, route, focus, diagram: visible } = current;
  const statement = mode === "statement";
  return (
    <>
      <div className="explorer-controls my-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{model.scope} flows</h1>
        </div>
        <div className="choices flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
          <Choice
            label="Scope"
            options={scopes}
            value={model.scope}
            choose={(scope) => actions.change(scope, classification)}
          />
          {model.scope === "Public sector" && (
            <Choice
              label="View by"
              options={classifications}
              value={model.by}
              choose={(by) => actions.change(model.scope, by)}
              note="Sector uses ONS figures. Other views reconcile Treasury spending to the £2.601bn lower ONS total."
            />
          )}
          <AccountSearch routes={routes} key={version} select={actions.select} />
        </div>
      </div>
      <div>
        {compact && (
          <div className="explorer-tabs flex items-stretch border-b border-slate-200 text-sm">
            {views.map(({ value, label }) => (
              <button
                key={value}
                className="explorer-tab flex-1 justify-center"
                aria-pressed={mode === value}
                onClick={() => actions.switchView(value)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div hidden={statement} className={inspect && !full ? "pb-28" : ""}>
          {(!compact || selectedByUser) && (
            <div className="explorer-context mb-3 flex items-center gap-3 border-b border-slate-200 pb-2 text-sm">
              <nav aria-label="Selected flow" className="flex min-w-0 flex-wrap items-center gap-1">
                <button className="text-teal-700" onClick={actions.overview}>
                  {focus ? "Exit focus" : "Overview"}
                </button>
                {[...route.ancestors, route.item].map((n) => (
                  <span className="crumb inline-flex items-center gap-1" key={n.id}>
                    <span aria-hidden="true" className="text-slate-400">
                      /
                    </span>
                    {n === route.item ? (
                      <strong className="min-w-0 truncate">{n.name}</strong>
                    ) : (
                      <button className="text-teal-700" onClick={() => actions.select(n)}>
                        {n.name}
                      </button>
                    )}
                  </span>
                ))}
              </nav>
            </div>
          )}
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_288px] xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              {mode === "list" ? (
                <FlowList model={visible} focus={focus} select={actions.select} />
              ) : (
                <Flow
                  compact={compact}
                  selectedByUser={selectedByUser}
                  model={background.diagram}
                  key={version + ":" + (background.focus?.id ?? "")}
                  focus={background.focus}
                  route={background.route}
                  open={background.open}
                  choose={(n) => actions.select(n, { toggle: true })}
                  reset={actions.reset}
                />
              )}
            </div>
            {(!compact || inspect) && (
              <Inspector
                active={active}
                compact={compact}
                sheet={full ? "full" : "peek"}
                expand={actions.expand}
                dismiss={actions.dismiss}
                model={visible}
                original={model.routes.find((r) => r.item.id === route.item.id)?.item}
                route={route}
                select={actions.select}
                focus={
                  focus === route.item
                    ? undefined
                    : () => actions.select(route.item, { focusBranch: true })
                }
                group={(axis) => actions.select(route.item, { axis })}
              />
            )}
          </div>
        </div>
      </div>
      <div hidden={compact && !statement}>
        <Statement model={visible} />
      </div>
    </>
  );
}
