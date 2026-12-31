import { ArrowLeft } from "lucide-react";

import { left, money, total, type Route, type Item } from "./accounts";

const share = (n: number, d: number) =>
  n !== 0 && Math.abs(n / d) < 0.0001
    ? "<0.01%"
    : (Math.abs(n) / d).toLocaleString("en-GB", { style: "percent", maximumFractionDigits: 2 });

export function Inspector({ route, select }: { route: Route; select: (item: Item) => void }) {
  const { item, ancestors } = route;
  const parent = ancestors.at(-1);
  const funding = left.includes(ancestors[0] ?? item);
  return (
    <aside aria-live="polite" className="self-start rounded-xl bg-slate-50 p-6 text-sm">
      <div className="text-xs text-slate-500">
        {parent ? (
          <button className="-ml-1.5" onClick={() => select(parent)}>
            <ArrowLeft aria-hidden="true" />
            {parent.name}
          </button>
        ) : funding ? (
          "Funding"
        ) : (
          "Spending"
        )}
      </div>
      <h2 className="mt-3 text-xl font-semibold">{item.name}</h2>
      <strong
        className="my-2 block text-3xl tracking-tight"
        style={{
          color:
            item.value < 0 || item.id === "-NMFJ" ? "#a05d06" : funding ? "#09766f" : "#7048b7",
        }}
      >
        {money(item.value)}
      </strong>
      <p className="leading-relaxed text-slate-600">{item.description}</p>
      <dl className="my-5 grid grid-cols-[1fr_auto] gap-2 border-y border-slate-200 py-4">
        {parent && parent.value > 0 && item.value >= 0 && (
          <>
            <dt>Share of {parent.name}</dt>
            <dd>{share(item.value, parent.value)}</dd>
          </>
        )}
        <dt>
          {item.value < 0 ? "Deduction as % of" : "Share of"} {funding ? "funding" : "spending"}
        </dt>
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
        <p className="mt-2 font-mono text-xs">
          {item.cell} · {item.id}
        </p>
      ) : (
        <p className="mt-1 text-slate-500">Calculated from signed components</p>
      )}
    </aside>
  );
}
