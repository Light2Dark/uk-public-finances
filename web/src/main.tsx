import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ChartNoAxesColumn, RotateCcw, Search, ChevronRight } from "lucide-react";
import { left, right, routes, total, money, type Item } from "./accounts";
import { Flow } from "./Flow";
import "./style.css";
const share = (n: number, d: number) =>
  (n / d).toLocaleString("en-GB", { style: "percent", maximumFractionDigits: 4 });
function Inspector({ path, select }: { path: Item[]; select: (item: Item) => void }) {
  const item = path.at(-1)!,
    parent = path.at(-2),
    funding = left.includes(path[0]);
  return (
    <aside aria-live="polite" className="bg-slate-50 rounded-xl p-6 self-start text-sm">
      <div className="flex items-center flex-wrap text-slate-500 text-xs">
        {funding ? "Funding" : "Spending"}
        {path.slice(0, -1).map((n) => (
          <button className="underline" key={n.id} onClick={() => select(n)}>
            <ChevronRight />
            {n.name}
          </button>
        ))}
      </div>
      <h2 className="text-xl font-semibold mt-3">{item.name}</h2>
      <strong
        className="block text-3xl tracking-tight my-2"
        style={{
          color:
            item.value < 0 || item.id === "-NMFJ" ? "#a05d06" : funding ? "#09766f" : "#7048b7",
        }}
      >
        {money(item.value)}
      </strong>
      <p className="leading-relaxed text-slate-600">{item.description}</p>
      <dl className="my-5 border-y border-slate-200 py-4 grid grid-cols-[1fr_auto] gap-2">
        {parent && parent.value > 0 && (
          <>
            <dt>Share of parent</dt>
            <dd>{share(item.value, parent.value)}</dd>
          </>
        )}
        <dt>Share of {funding ? "funding" : "spending"}</dt>
        <dd>{share(item.value, total)}</dd>
      </dl>
      {item.children.length > 0 && (
        <>
          <h3>Components</h3>
          {item.children.map((n) => (
            <button
              key={n.id}
              className="w-full justify-between text-left"
              onClick={() => select(n)}
            >
              <span>{n.name}</span>
              <b>{money(n.value)}</b>
            </button>
          ))}
        </>
      )}
      <h3 className="mt-5">Source</h3>
      <p>ONS Appendix A · November 2026</p>
      {item.cell ? (
        <p className="font-mono text-xs mt-2">
          {item.cell} · {item.id}
        </p>
      ) : (
        <p className="text-slate-500 mt-1">Calculated from signed components</p>
      )}
    </aside>
  );
}
function App() {
  const [selected, setSelected] = useState(right[1]);
  const [open, setOpen] = useState(new Set<string>());
  const [query, setQuery] = useState("");
  const [version, setVersion] = useState(0);
  const path = routes.find((p) => p.at(-1) === selected)!;
  function select(item: Item, toggle = false) {
    const next = new Set(open);
    for (const ancestor of routes.find((p) => p.at(-1) === item)!.slice(0, -1))
      next.add(ancestor.id);
    if (toggle && item.children.length) {
      if (next.has(item.id)) {
        for (const p of routes) if (p.includes(item)) next.delete(p.at(-1)!.id);
      } else next.add(item.id);
    }
    setOpen(next);
    setSelected(item);
    setQuery("");
  }
  const results = routes
    .map((p) => p.at(-1)!)
    .filter((n) =>
      (n.name + " " + n.description + " " + n.id)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    );
  return (
    <main className="mx-auto px-4 md:px-6">
      <header className="flex justify-between py-5 items-center border-b border-slate-200">
        <div className="flex gap-2 items-center font-bold tracking-tight">
          <ChartNoAxesColumn className="text-teal-700" />
          UK Public Finances
        </div>
        <span className="text-sm">April 2025 – March 2026</span>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-4 my-8">
        <h1 className="font-semibold text-3xl tracking-tight">Central government flows</h1>
        <div className="flex items-center gap-2">
          <div className="relative">
            <label className="flex items-center gap-2 border border-slate-300 rounded-lg px-3 py-2">
              <Search />
              <input
                type="search"
                className="w-40 text-sm"
                placeholder="Find a line or series"
                aria-label="Find a line or series"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setQuery("");
                  if (e.key === "Enter" && query.trim() && results.length) select(results[0]);
                }}
              />
            </label>
            {query.trim() && (
              <div className="absolute z-10 bg-white shadow-lg p-2 max-h-72 w-full overflow-auto">
                {results.length
                  ? results.map((n) => (
                      <button
                        className="w-full text-left text-sm"
                        key={n.id}
                        onClick={() => select(n)}
                      >
                        {n.name}
                      </button>
                    ))
                  : "No results"}
              </div>
            )}
          </div>
          <button
            onClick={() => {
              setOpen(new Set());
              setSelected(right[1]);
              setQuery("");
              setVersion(version + 1);
            }}
          >
            <RotateCcw />
            Reset
          </button>
        </div>
      </div>
      <div className="grid xl:grid-cols-[minmax(0,1fr)_320px] gap-4">
        <Flow key={version} path={path} open={open} choose={(n) => select(n, true)} />
        <Inspector path={path} select={(n) => select(n)} />
      </div>
      <footer className="border-t border-slate-200 mt-6 py-6 text-sm text-slate-500 leading-relaxed">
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
createRoot(document.getElementById("root")!).render(<App />);
