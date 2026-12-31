import { ChartNoAxesColumn, RotateCcw } from "lucide-react";
import { useState } from "react";

import { right, routes, routeFor, type Item } from "./accounts";
import { Flow } from "./flow/Flow";
import { Inspector } from "./Inspector";
import { AccountSearch } from "./search/AccountSearch";

const initialItem = right[1];
if (!initialItem) {
  throw new Error("Missing default spending account");
}
const initialRoute = routeFor(initialItem);

export function App() {
  const [route, setRoute] = useState(initialRoute);
  const [open, setOpen] = useState(new Set<string>());
  const [version, setVersion] = useState(0);

  function select(item: Item, toggle = false) {
    const nextRoute = routeFor(item);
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
    <main className="mx-auto px-4 md:px-6">
      <header className="flex items-center justify-between border-b border-slate-200 py-5">
        <div className="flex items-center gap-2 font-bold tracking-tight">
          <ChartNoAxesColumn className="text-teal-700" />
          UK Public Finances
        </div>
        <span className="text-sm">April 2025 – March 2026</span>
      </header>
      <div className="my-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Central government flows</h1>
        <div className="flex items-center gap-2">
          <AccountSearch key={version} select={select} />
          <button
            onClick={() => {
              setOpen(new Set());
              setRoute(initialRoute);
              setVersion(version + 1);
            }}
          >
            <RotateCcw />
            Reset
          </button>
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Flow key={version} route={route} open={open} choose={(n) => select(n, true)} />
        <Inspector route={route} select={(n) => select(n)} />
      </div>
      <footer className="mt-6 border-t border-slate-200 py-6 text-sm leading-relaxed text-slate-500">
        <p>
          Amber shows borrowing or deductions. Ribbon ends use a common scale with a minimum width
          for small amounts. Splits taper where deductions affect the net total.
        </p>
        <p>
          Receipts fund spending collectively. The diagram does not assign individual taxes to
          services.
        </p>
        <p className="mt-3">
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
