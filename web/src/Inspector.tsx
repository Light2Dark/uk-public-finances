import { ArrowLeft } from "lucide-react";

import { left, money, total, type Route, type Item } from "./accounts";
import { published, sourceUrl } from "./source";

function share(value: number, total: number) {
  const ratio = value / total;
  const magnitude = Math.abs(ratio);
  const percentage = magnitude.toLocaleString("en-GB", {
    style: "percent",
    maximumFractionDigits: 2,
    ...(magnitude < 0.0001 && { maximumSignificantDigits: 1 }),
  });
  return ratio < 0 ? "−" + percentage : percentage;
}

export function Inspector({ route, select }: { route: Route; select: (item: Item) => void }) {
  const { item, ancestors } = route;
  const parent = ancestors.at(-1);
  const funding = left.includes(ancestors[0] ?? item);
  const label = item.id === "-NMFJ" ? "Borrowing" : item.value < 0 ? "Deduction" : null;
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
      <div className="my-2 flex flex-wrap items-center gap-2">
        <strong
          className="text-3xl tracking-tight"
          style={{
            color: label
              ? "var(--color-borrowing)"
              : funding
                ? "var(--color-funding)"
                : "var(--color-spending)",
          }}
        >
          {money(item.value)}
        </strong>
        {label && (
          <span className="rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">
            {label}
          </span>
        )}
      </div>
      <p className="leading-relaxed text-slate-600">{item.description}</p>
      <dl className="my-5 grid grid-cols-[1fr_auto] gap-2 border-y border-slate-200 py-4">
        {parent && parent.value > 0 && (
          <>
            <dt>Share of {parent.name}</dt>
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
      <p>ONS Appendix A · Published {published}</p>
      {item.cell ? (
        <a
          href={sourceUrl(item.cell)}
          className="mt-2 inline-block font-mono text-xs text-teal-800 hover:underline"
        >
          {item.cell} · {item.id}
        </a>
      ) : (
        <p className="mt-1 text-slate-500">Calculated from signed components</p>
      )}
    </aside>
  );
}
