import { Download, ExternalLink, Search } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { craSheet, dimensions } from "./evidence";
import { datasets, sheetLink, type dataset } from "./library";
import { filterRows, type Grid } from "./sourceRows";
import { publishedOn } from "./spending/editions";

type Source = ReturnType<typeof dataset>;
const link = "text-teal-800 hover:underline underline-offset-4";
function Links({ source: s }: { source: Source }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
      <a className={link + " inline-flex items-center gap-1"} href={s.download} download>
        <Download size={14} />
        {s.extract ? "Download extract" : s.id === "ons" ? "Download archive" : "Download original"}
      </a>
      <a className={link + " inline-flex items-center gap-1"} href={s.publication}>
        Open publication <ExternalLink size={13} />
      </a>
    </div>
  );
}
function Catalogue() {
  const [query, setQuery] = useState("");
  const matches = datasets.filter((s) =>
    [s.title, s.publisher, s.description, s.year, s.id]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <article className="mx-auto my-10 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Sources</h1>
        <label className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm focus-within:border-teal-600">
          <Search />
          <input
            type="search"
            placeholder="Find a dataset or publisher"
            aria-label="Find a dataset or publisher"
            className="w-56 outline-none"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      {!matches.length && <p className="mt-8">No matching sources.</p>}
      {[...new Set(matches.map((s) => s.publisher))].map((publisher) => (
        <section key={publisher} className="mt-9">
          <h2 className="border-b border-slate-300 pb-2 text-lg font-semibold">{publisher}</h2>
          {matches
            .filter((s) => s.publisher === publisher)
            .map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 py-5"
              >
                <div>
                  <a href={sheetLink(s.id)} className="font-semibold hover:underline">
                    {s.title}
                  </a>
                  <p className="my-1 text-sm text-slate-600">{s.description}</p>
                  <p className="text-xs text-slate-500">
                    {s.year} · Published {publishedOn(s)}
                    {s.extract ? " · Selected records" : ""}
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:items-end">
                  <a href={sheetLink(s.id)} className={link + " text-sm font-medium"}>
                    View data →
                  </a>
                  <Links source={s} />
                </div>
              </div>
            ))}
        </section>
      ))}
    </article>
  );
}
function column(index: number): string {
  return (
    (index >= 26 ? column(Math.floor(index / 26) - 1) : "") + String.fromCharCode(65 + (index % 26))
  );
}
const pageSize = 50;
function Table({
  data,
  source,
  sheet,
  params,
}: {
  data: Grid;
  source: Source;
  sheet: string;
  params: URLSearchParams;
}) {
  const [search, setSearch] = useState(params.get("search") ?? "");
  const [field, setField] = useState(() => Number(params.get("column") ?? -1));
  const query = useDeferredValue(search.trim().toLowerCase());
  const cell = params.get("cell")?.toUpperCase() ?? "";
  const target = useRef<HTMLAnchorElement>(null);
  const isCra = source.id === "cra" && sheet === craSheet;
  const oscar = source.id.startsWith("oscar");
  const records = isCra || oscar;
  const filters = isCra ? [...dimensions].filter(([key]) => params.has(key)) : [];
  const columns = useMemo(
    () =>
      Array.from({ length: data.reduce((n, row) => Math.max(n, row.length), 0) }, (_, i) =>
        column(i),
      ),
    [data],
  );
  const rows = useMemo(() => {
    return filterRows(data, params, source.id, sheet, query, field);
  }, [data, params, source.id, sheet, query, field]);
  const cellParams = new URLSearchParams(params);
  cellParams.set("sheet", sheet);
  cellParams.delete("cell");
  cellParams.delete("search");
  cellParams.delete("column");
  if (query) {
    cellParams.set("search", query);
    if (field >= 0) {
      cellParams.set("column", String(field));
    }
  }
  const cellPrefix = sheetLink(source.id) + "?" + cellParams.toString() + "&cell=";
  const rowNumber = Number(cell.replace(/^[A-Z]+/, ""));
  const [page, setPage] = useState(() =>
    Math.max(0, Math.floor(rows.findIndex((r) => r.n === rowNumber) / pageSize)),
  );
  const active = Math.min(page, Math.max(0, Math.ceil(rows.length / pageSize) - 1));
  const start = active * pageSize;
  const visible = rows.slice(start, start + pageSize);
  useEffect(() => {
    target.current?.scrollIntoView({ block: "center", inline: "center" });
  }, [cell, active]);
  const amountIndex = isCra
    ? params.has("year")
      ? (data[0]?.indexOf(params.get("year") ?? "") ?? -1)
      : 18
    : oscar
      ? (data[0]?.indexOf("AMOUNT") ?? -1)
      : -1;
  const total =
    amountIndex < 0 ? null : rows.reduce((n, r) => n + Number(r.row[amountIndex] ?? 0) * 1000, 0);
  const missingTarget =
    Boolean(cell) &&
    (!columns.includes(cell.replace(/\d+$/, "")) || !rows.some((r) => r.n === rowNumber));
  return (
    <>
      {missingTarget && (
        <p role="alert" className="my-3 text-sm">
          Cell {cell} is unavailable in the current selection.
        </p>
      )}
      {(params.has("org") || params.has("group")) && (
        <p className="my-3 text-sm">
          Filtered records · {params.get("org") ?? params.get("group")}{" "}
          {params.has("welsh") ? " · Welsh submissions excluded" : ""}
          {params.has("scottish") ? " · Scottish capital provision excluded" : ""}{" "}
          <a className={link} href={sheetLink(source.id, sheet)}>
            Clear filters
          </a>
        </p>
      )}
      {filters.length > 0 && (
        <div className="my-3 flex flex-wrap gap-2 text-sm">
          {filters.map(([key]) => (
            <span key={key} className="rounded bg-teal-50 px-2 py-1 text-teal-800">
              {key} · {params.get(key)}
            </span>
          ))}
          <a className={link} href={sheetLink(source.id, sheet)}>
            Clear filters
          </a>
        </div>
      )}
      <div className="my-4 flex flex-wrap items-center gap-3 text-sm">
        <select
          aria-label="Search column"
          className="max-w-60 rounded border border-slate-300 bg-white p-2"
          value={field}
          onChange={(e) => {
            setField(Number(e.target.value));
            setPage(0);
          }}
        >
          <option value={-1}>All columns</option>
          {columns.map((name, i) => (
            <option key={name} value={i}>
              {name}
              {records ? " · " + String(data[0]?.[i] ?? "") : ""}
            </option>
          ))}
        </select>
        <input
          aria-label="Filter rows"
          type="search"
          className="rounded border border-slate-300 px-3 py-2"
          placeholder="Filter rows"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
        <span className="ml-auto tabular-nums">
          {rows.length.toLocaleString("en-GB")} rows
          {total !== null && Number.isFinite(total) && (
            <>
              {" "}
              · {(isCra && params.get("year")) || source.year} sum{" "}
              <strong>£{total.toLocaleString("en-GB")}</strong> · cells in £ thousands
            </>
          )}
        </span>
      </div>
      {oscar && (
        <p className="text-xs text-slate-500">
          The sum includes signed offsets. OSCAR rows can overlap across budgets and services and
          should not be used as a national spending total.
        </p>
      )}
      <div className="flex items-center justify-between py-2 text-sm">
        <span>
          {rows.length ? start + 1 : 0}–{start + visible.length} of {rows.length}
        </span>
        <div>
          <button
            disabled={!active}
            className="disabled:opacity-40"
            onClick={() => setPage(active - 1)}
          >
            ← Previous
          </button>
          <button
            disabled={start + pageSize >= rows.length}
            className="disabled:opacity-40"
            onClick={() => setPage(active + 1)}
          >
            Next →
          </button>
        </div>
      </div>
      <div className="max-h-[65vh] overflow-auto rounded-lg border border-slate-200">
        <table className="ledger">
          <thead>
            <tr>
              <th className="left-0 z-20!">Row</th>
              {columns.map((name, i) => (
                <th key={name} className={i === amountIndex ? "bg-teal-50!" : ""}>
                  {name}
                  {records && <div className="max-w-64 text-xs">{data[0]?.[i]}</div>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map(({ row, n }) => (
              <tr key={n}>
                <th className="sticky left-0">{n}</th>
                {columns.map((name, i) => {
                  const ref = name + n;
                  const value = row[i];
                  const selected = cell === ref;
                  return (
                    <td
                      key={name}
                      className={selected ? "bg-teal-100 ring-2 ring-teal-700 ring-inset" : ""}
                    >
                      {(value !== null && value !== undefined) || selected ? (
                        <a
                          ref={selected ? target : null}
                          href={cellPrefix + ref}
                          className="block w-max max-w-80 hover:underline"
                          title={ref}
                        >
                          {String(value ?? "—")}
                        </a>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
function Data({
  source,
  index,
  params,
}: {
  source: Source;
  index: number;
  params: URLSearchParams;
}) {
  const [data, setData] = useState<Grid>();
  const [failed, setFailed] = useState(false);
  const sheet = source.sheets[index] ?? "";
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch("/source-data/" + source.sha256 + "/" + index + ".bin", {
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        throw Error("Missing sheet");
      }
      const decoded: unknown = await new Response(
        response.body.pipeThrough(new DecompressionStream("gzip")),
      ).json();
      if (!Array.isArray(decoded) || !decoded.every(Array.isArray)) {
        throw Error("Invalid worksheet");
      }
      setData(decoded);
    }
    void load().catch(() => {
      if (!controller.signal.aborted) {
        setFailed(true);
      }
    });
    return () => controller.abort();
  }, [source, index]);
  if (failed) {
    return (
      <p role="alert">
        This worksheet could not load.{" "}
        <a className={link} href={source.download}>
          Download the file
        </a>
      </p>
    );
  }
  return data ? (
    <Table key={params.toString()} data={data} source={source} sheet={sheet} params={params} />
  ) : (
    <output>Loading worksheet…</output>
  );
}
export default function Sources({ hash }: { hash: string }) {
  const [path, query] = hash.split("?");
  const source = datasets.find((s) => path === "#/sources/" + s.id);
  if (!source) {
    return <Catalogue />;
  }
  const params = new URLSearchParams(query);
  const sheet = params.get("sheet") ?? (source.id === "cra" ? craSheet : (source.sheets[0] ?? ""));
  const index = source.sheets.findIndex((name) => name === sheet);
  return (
    <article className="my-7">
      <a className={link + " text-sm"} href="#/sources">
        ← All sources
      </a>
      <h1 className="mt-4 text-2xl font-semibold">{source.title}</h1>
      <p className="my-2 text-sm text-slate-600">
        {source.publisher} · {source.year} · Published {publishedOn(source)}
      </p>
      <Links source={source} />
      <details className="my-3 text-xs text-slate-500">
        <summary className="cursor-pointer">File verification</summary>
        <p className="break-all">SHA-256 · {source.sha256}</p>
      </details>
      <label className="text-sm">
        Worksheet{" "}
        <select
          value={sheet}
          onChange={(e) => {
            location.hash = sheetLink(source.id, e.target.value);
          }}
          className="max-w-full rounded border border-slate-300 bg-white p-2"
        >
          {source.sheets.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {index < 0 ? (
        <p>Worksheet unavailable.</p>
      ) : (
        <Data key={source.id + ":" + index} source={source} index={index} params={params} />
      )}
    </article>
  );
}
