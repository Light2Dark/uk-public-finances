import { ArrowLeft, Scan } from "lucide-react";

import { type Route, type Item } from "./accounts";
import { groupOptions, type Diagram } from "./diagram";
import { Dropdown } from "./Dropdown";
import { evidence } from "./evidence";
import { money } from "./format";
import { sheetLink } from "./library";
import { published, sourceUrl } from "./source";
import { editions, publishedOn } from "./spending/editions";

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

export function Inspector({
  model,
  original,
  route,
  select,
  focus,
  group,
}: {
  model: Diagram;
  original: Item | undefined;
  route: Route;
  focus: (() => void) | undefined;
  group: (axis: string) => void;
  select: (item: Item) => void;
}) {
  const { left, total } = model;
  const { item, ancestors } = route;
  const proof = evidence(route);
  const parent = ancestors.at(-1);
  const available = groupOptions(route);
  const groupedBy = item.children[0]?.dimension?.field;
  const geographic = [
    groupedBy,
    item.dimension?.field,
    ...ancestors.map((node) => node.dimension?.field),
  ].some((field) => field === "Country" || field === "Region");
  const originalAxis = original?.children[0]?.dimension?.field;
  const options = Array.from(
    new Set([
      ...(groupedBy ? [groupedBy] : []),
      ...(originalAxis ? [originalAxis] : []),
      ...available,
    ]),
  );
  const ranked = [...item.children].sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const largest = Math.abs(ranked[0]?.value ?? 0) || 1;
  const funding = left.includes(ancestors[0] ?? item);
  const label = item === model.borrowing ? "Borrowing" : item.value < 0 ? "Deduction" : null;
  return (
    <aside aria-live="polite" className="self-start rounded-xl bg-slate-50 p-6 text-sm">
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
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
        {focus && item.children.length > 0 && (
          <button
            className="group relative shrink-0 px-2 font-medium text-teal-800 hover:bg-transparent hover:text-teal-950"
            onClick={focus}
            aria-label="Focus on branch"
            aria-describedby="focus-tip"
          >
            <Scan aria-hidden />
            <span className="leading-none">Focus</span>
            <span
              id="focus-tip"
              role="tooltip"
              className="pointer-events-none invisible absolute right-0 bottom-full z-10 mb-2 w-max rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-normal text-white group-hover:visible group-focus-visible:visible"
            >
              Show only this branch in the diagram
            </span>
          </button>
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
      {item.description && <p className="leading-relaxed text-slate-600">{item.description}</p>}
      {geographic && (
        <p className="mt-2 leading-relaxed text-slate-600">
          <strong className="font-medium">Estimated regional shares.</strong> Treasury and
          departments estimate some allocations based on who benefits from the spending.
        </p>
      )}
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
      {options.length > 1 || (!groupedBy && available.length > 0) ? (
        <div className="mb-3 flex items-center justify-between gap-2 text-sm">
          <span>Breakdown by</span>
          <Dropdown
            ariaLabel="Breakdown by"
            value={groupedBy ?? ""}
            onValueChange={group}
            placeholder="Choose…"
            align="end"
            contentClassName="min-w-44"
            options={options.map((axis) => ({
              value: axis,
              label: axis === "Spending type" ? "Current / capital" : axis,
            }))}
          />
        </div>
      ) : (
        item.children.length > 0 && (
          <h3>
            {groupedBy ?? "Components"} · {ranked.length}
          </h3>
        )
      )}
      {item.children.length > 0 && (
        <>
          <div key={item.id + groupedBy} className="max-h-80 overflow-y-auto pr-1">
            {ranked.map((n) => (
              <button
                key={n.id}
                className="relative mb-1 w-full justify-between pb-3 text-left"
                onClick={() => select(n)}
              >
                <span>{n.name}</span>
                <b className="shrink-0">{money(n.value)}</b>
                <span aria-hidden className="absolute inset-x-1 bottom-1 h-1 rounded bg-slate-200">
                  <span
                    className="block h-full rounded"
                    style={{
                      width: (Math.abs(n.value) / largest) * 100 + "%",
                      background:
                        n.value < 0
                          ? "var(--color-borrowing)"
                          : funding
                            ? "var(--color-funding)"
                            : "var(--color-spending)",
                    }}
                  />
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      <h3 className="mt-5">Source</h3>
      {item.dimension ? (
        <p>
          HM Treasury · {publishedOn(editions.cra)}
          <br />
          Country and Regional Analysis
        </p>
      ) : (
        <p>{item.source ?? "ONS Appendix A · Published " + published}</p>
      )}
      {item.revision && (
        <div className="mt-2 grid gap-2 tabular-nums">
          <a
            className="flex justify-between text-teal-800 underline"
            href={sheetLink("ons_september", item.revision.previousCell)}
          >
            <span>{publishedOn(editions.ons_september)}</span>
            {money(item.revision.before)}
          </a>
          <a
            className="flex justify-between text-teal-800 underline"
            href={sourceUrl(item.revision.cell)}
          >
            <span>{publishedOn(editions.ons)}</span>
            {money(item.revision.after)}
          </a>
        </div>
      )}
      {!item.revision && (
        <div className="mt-2 grid gap-1">
          {proof.provenance === "Calculated" && !item.inputs && !item.dimension && (
            <p className="text-slate-500">{proof.method}</p>
          )}
          {proof.links.map((link) => (
            <a
              key={link.url}
              href={link.url}
              className="text-teal-800 underline underline-offset-2"
            >
              {link.label}
              {item.cell ? " · " + item.id : ""}
            </a>
          ))}
          {item.dimension && (
            <details key={item.id} className="mt-1 text-slate-600">
              <summary className="cursor-pointer text-teal-800">How this is calculated</summary>
              {item.programmeCode && (
                <p className="mt-2">
                  Programme code: <code>{item.programmeCode}</code>
                </p>
              )}
              <p className="mt-2">{proof.method}</p>
            </details>
          )}
        </div>
      )}
    </aside>
  );
}
