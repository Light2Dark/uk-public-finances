import { useEffect, useMemo, useState } from "react";

import { money } from "../accounts";
import type { Route } from "../accounts";
import { programmeTitle } from "../diagram";
import budgets from "./budgets.txt?url";
import { editions, publishedOn } from "./editions";
import { decode, project, resolveFilters, type Selection, type Snapshot } from "./model";
import services from "./services.txt?url";
import transactions from "./transactions.txt?url";

const treasury = "https://www.gov.uk/government/";
const views = [
  {
    title: "Public services",
    raw: services,
    source: "Treasury CRA · " + publishedOn(editions.cra),
    url: treasury + "statistics/country-and-regional-analysis-2026",
    note: "Whole public sector. Regional allocations include estimates. Debt interest sits within general public services.",
  },
  {
    title: "Budget costs",
    raw: budgets,
    source: "Treasury OSCAR · " + publishedOn(editions.oscar),
    url: treasury + "publications/oscar-annual-release-november-2026",
    note: "Mapped DEL and departmental AME include offsets and £488.188m of submitted records alongside confirmed amounts. Excludes supplements and spending outside these budgets.",
  },
  {
    title: "Service costs",
    raw: transactions,
    source: "Treasury OSCAR · " + publishedOn(editions.oscar),
    url: treasury + "publications/oscar-annual-release-november-2026",
    note: "Only TES current and capital records. Includes local government but omits items such as public debt interest. Budget is unclassified outside mapped budgets.",
  },
] as const;
const exact = (n: number) =>
  n.toLocaleString("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });
const display = (n: number) => (Math.abs(n) < 1e6 ? exact(n) : money(n));
function groupAmount(group: { count: number; amount: number } | undefined) {
  return group?.count ? display(group.amount) : "—";
}
function resultAmount(result: ReturnType<typeof project>) {
  return result.sources.length ? display(result.total) : "No nonzero records";
}

type Step = Selection & { compare?: number };
type Filters = { selected: { field: string; label: string }[] };
function Breakdown({ data, selected }: { data: Snapshot } & Filters) {
  const initial = resolveFilters(data, selected);
  const availableAxis = (i: number) => !initial.some((step) => step.field === i);
  const preferred = data.fields.indexOf(
    data.fields.includes("Economic category") ? "Economic category" : "Region",
  );

  const [path, setPath] = useState<Step[]>(initial);
  const [field, setField] = useState(
    !initial.length
      ? 0
      : availableAxis(preferred)
        ? preferred
        : data.fields.findIndex((_, i) => availableAxis(i)),
  );
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [pin, setPin] = useState<number>();
  const current = useMemo(() => project(data, path, field), [data, path, field]);
  const comparison = useMemo(
    () =>
      path.some((p) => p.compare !== undefined)
        ? project(
            data,
            path.map((p) => ({ ...p, code: p.compare ?? p.code })),
            field,
          )
        : undefined,
    [data, path, field],
  );
  const other = new Map(comparison?.groups.map((g) => [g.code, g]));
  const primary = new Set(current.groups.map((g) => g.code));
  const combined = [
    ...current.groups,
    ...(comparison?.groups
      .filter((g) => !primary.has(g.code))
      .map((g) => ({ ...g, amount: 0, count: 0 })) ?? []),
  ];
  const term = query.trim().toLowerCase();
  const filtered = combined.filter(
    (g) =>
      g.label.toLowerCase().includes(term) ||
      name({ field, code: g.code }).toLowerCase().includes(term),
  );
  const visible = filtered.slice(page * 12, page * 12 + 12);
  const available = data.fields
    .map((label, i) => ({ label, i }))
    .filter((d) => !path.some((p) => p.field === d.i));
  function reset(next: Step[], axis: number) {
    setPath(next);
    setField(axis);
    setQuery("");
    setPage(0);
    setPin(undefined);
  }
  const previous = path.at(-1);
  const siblings = useMemo(
    () =>
      previous
        ? project(data, path.slice(0, -1), previous.field).groups.filter(
            (g) => g.code !== previous.code,
          )
        : [],
    [data, path, previous],
  );
  function name(s: Selection) {
    const label = data.labels[s.field]?.[s.code] ?? "";
    return data.fields[s.field] === "Programme"
      ? programmeTitle(label)
      : label.replace(/^ENGLAND_/, "");
  }
  const next = available.find((d) => d.i !== field);
  const scale = visible.reduce((n, g) => n + Math.abs(g.amount), 0) || 1;
  const band = visible.length * 21;
  const height = visible.length * 50 + band;
  const thickness = (amount: number) => (band * Math.abs(amount)) / scale;
  let offset = 0;
  return (
    <>
      <div className="my-5 flex flex-wrap items-center gap-2 text-sm">
        <button className="text-teal-700 underline" onClick={() => reset([], 0)}>
          All spending
        </button>
        {path.map((p, i) => (
          <button
            className="text-left text-teal-700"
            key={p.field}
            onClick={() => reset(path.slice(0, i), p.field)}
          >
            › {name(p)}
            {p.compare !== undefined && " vs " + name({ field: p.field, code: p.compare })} ×
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="max-w-xl text-sm">{previous ? name(previous) : "Net expenditure"}</p>
          <strong
            className="text-3xl tracking-tight tabular-nums"
            title={current.sources.length ? exact(current.total) : undefined}
          >
            {resultAmount(current)}
          </strong>
          {comparison && <span> vs {resultAmount(comparison)}</span>}
          {previous &&
            siblings.length > 0 &&
            !path.slice(0, -1).some((p) => p.compare !== undefined) && (
              <label className="mt-2 block text-sm">
                Compare with{" "}
                <select
                  className="max-w-56 rounded border border-slate-300 bg-white p-1"
                  value={previous.compare ?? ""}
                  onChange={(e) => {
                    const last = { field: previous.field, code: previous.code };
                    reset(
                      [
                        ...path.slice(0, -1),
                        e.target.value === "" ? last : { ...last, compare: Number(e.target.value) },
                      ],
                      field,
                    );
                  }}
                >
                  <option value="">None</option>
                  {siblings.map((g) => (
                    <option key={g.code} value={g.code}>
                      {name({ field: previous.field, code: g.code })}
                    </option>
                  ))}
                </select>
              </label>
            )}
        </div>
        {available.length > 0 && (
          <label className="text-sm">
            Group by{" "}
            <select
              className="rounded border border-slate-300 bg-white p-2"
              value={field}
              onChange={(e) => reset(path, Number(e.target.value))}
            >
              {available.map((d) => (
                <option key={d.i} value={d.i}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {field >= 0 && (
          <input
            className="rounded border border-slate-300 p-2 text-sm"
            aria-label="Filter groups"
            placeholder="Find a group…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        )}
      </div>
      {field >= 0 && (
        <>
          <p className="my-4 text-sm text-slate-600">
            {comparison
              ? "Select a group to narrow both sides. Ribbons show the first selection. A dash means no records in the snapshot. £0 means the recorded amounts cancel out."
              : pin === undefined
                ? "Select a group to drill down. Pin one and select another to compare their breakdowns."
                : "Comparing with " + name({ field, code: pin }) + ". Select another group."}{" "}
            Widths use absolute amounts on this page. Amber indicates offsets.
          </p>
          <div className="grid grid-cols-[18%_1fr] md:grid-cols-[32%_1fr]">
            <svg
              className="w-full"
              style={{ height }}
              viewBox={`0 0 100 ${height || 1}`}
              preserveAspectRatio="none"
              aria-hidden
            >
              {visible.map((g, i) => {
                const width = thickness(g.amount);
                const start = visible.length * 25 + offset;
                offset += width;
                const end = visible.length * 25 + offset;
                const y = i * 50 + 25 + offset - width / 2;
                const half = width / 2;
                return (
                  <path
                    key={g.code}
                    fill={
                      g.amount < 0 ? "var(--color-flow-borrowing)" : "var(--color-flow-spending)"
                    }
                    opacity=".65"
                    d={`M0 ${start} C45 ${start} 55 ${y - half} 100 ${y - half} V${y + half} C55 ${y + half} 45 ${end} 0 ${end}Z`}
                  />
                );
              })}
            </svg>
            <div className="min-w-0">
              {visible.map((g) => (
                <div
                  key={g.code}
                  style={{ height: 50 + thickness(g.amount) }}
                  className="flex items-center gap-2 border-b border-slate-200 pl-2 text-sm hover:bg-slate-50"
                >
                  <button
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                    title={g.label + " · " + (g.count ? exact(g.amount) : "No records")}
                    onClick={() =>
                      reset(
                        [
                          ...path,
                          {
                            field,
                            code: g.code,
                            ...(pin !== undefined && pin !== g.code ? { compare: pin } : {}),
                          },
                        ],
                        next?.i ?? -1,
                      )
                    }
                  >
                    <span className="line-clamp-2 break-all sm:break-normal">
                      {name({ field, code: g.code })}
                    </span>
                    <span className="text-right whitespace-nowrap tabular-nums">
                      {groupAmount(g)}
                      {comparison && (
                        <span className="block text-xs text-slate-500">
                          vs {groupAmount(other.get(g.code))}
                        </span>
                      )}
                    </span>
                  </button>
                  {!comparison && (
                    <button
                      className="text-xs text-teal-700 aria-pressed:underline"
                      aria-pressed={pin === g.code}
                      onClick={() => setPin(pin === g.code ? undefined : g.code)}
                    >
                      {pin === g.code ? "Unpin" : "Pin"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="my-4 flex gap-5 text-sm">
            <button disabled={!page} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            {filtered.length
              ? `${page * 12 + 1}–${page * 12 + visible.length} of ${filtered.length}`
              : "No matching groups"}
            <button disabled={(page + 1) * 12 >= filtered.length} onClick={() => setPage(page + 1)}>
              Next
            </button>
          </div>
        </>
      )}
      {[current, comparison].map(
        (result, index) =>
          result && (
            <details key={index} className="my-4 text-sm">
              <summary>
                {comparison && (index === 0 ? "First selection · " : "Comparison · ")}
                {result.sources.length
                  ? exact(result.total) +
                    " across " +
                    result.sources.length.toLocaleString() +
                    " nonzero source rows"
                  : "No nonzero source records"}
              </summary>
              {result.sources.length > 0 && (
                <p className="my-2">
                  Workbook rows {result.sources.slice(0, 100).join(", ")}
                  {result.sources.length > 100 ? " … Narrow the selection for more detail." : ""}
                </p>
              )}
            </details>
          ),
      )}
    </>
  );
}
function SnapshotView({ url, selected }: { url: string } & Filters) {
  const [data, setData] = useState<Snapshot>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw Error("Snapshot unavailable");
        }
        setData(decode(await response.text()));
      } catch {
        if (!controller.signal.aborted) {
          setFailed(true);
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [url]);
  if (failed) {
    return (
      <p role="alert">
        Could not load spending data.{" "}
        <button className="underline" onClick={() => location.reload()}>
          Reload
        </button>
      </p>
    );
  }
  return data ? (
    <Breakdown data={data} selected={selected} />
  ) : (
    <output>Loading spending records…</output>
  );
}

export default function BreakdownFlow({ route, back }: { route: Route; back: () => void }) {
  const [index, setIndex] = useState(route.item.dimension ? 0 : 2);
  const view = views[index] ?? views[0];
  const dimensions = [...route.ancestors, route.item].flatMap((x) =>
    x.dimension ? [x.dimension] : [],
  );
  const selected =
    index === 0
      ? dimensions
      : dimensions.filter((d) => d.field === "Function" && d.label !== "EU transactions");
  return (
    <section className="min-w-0">
      <button className="mb-3 text-sm text-teal-700" onClick={back}>
        ← Back to flows
      </button>
      <div className="mb-3 flex flex-wrap gap-2">
        {views.map((v, i) => (
          <button
            key={v.title}
            aria-pressed={index === i}
            className="border border-slate-200 text-sm aria-pressed:bg-teal-100"
            onClick={() => setIndex(i)}
          >
            {v.title}
          </button>
        ))}
      </div>
      <p className="max-w-3xl text-sm text-slate-600">
        <a href={view.url} className="underline">
          {view.source}
        </a>{" "}
        · {view.note}{" "}
        {index !== 0 && "OSCAR totals differ from CRA. Only matching functions carry over."}
      </p>
      {!selected.length && (
        <p className="mt-2 text-sm">
          Showing the full dataset. This selection has no matching filter in this view.
        </p>
      )}
      <SnapshotView key={view.raw} url={view.raw} selected={selected} />
    </section>
  );
}
