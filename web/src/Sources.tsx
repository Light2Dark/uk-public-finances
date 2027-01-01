import { Search } from "lucide-react";
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { columnName } from "./columns";
import { craSheet } from "./evidence";
import { datasets, sheetLink, type dataset } from "./library";
import { craDimensions } from "./schema";
import {
  filterRows,
  loadRecordSets,
  needsRecordSets,
  sourceKind,
  type Grid,
  type RecordSets,
} from "./sourceRows";
import { publishedOn } from "./spending/editions";
import { PanelNotice, TableLoading } from "./Status";
import { DownloadLink, SheetTabs, SourceViewer, TableFrame, searchField } from "./Viewer";

type Source = ReturnType<typeof dataset>;
const link = "text-teal-800 hover:underline underline-offset-4";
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
        <section key={publisher} className="mt-8 border-t border-slate-200 pt-6 first:border-t-0">
          <h2 className="text-lg font-semibold">{publisher}</h2>
          {matches
            .filter((s) => s.publisher === publisher)
            .map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <a href={sheetLink(s.id)} className="font-semibold hover:underline">
                    {s.title}
                  </a>
                  <p className="my-1 text-sm text-slate-600">
                    {s.description}{" "}
                    <span className="text-xs text-slate-500">
                      · Published {publishedOn(s)}
                      {s.extract ? " · Selected records" : ""}
                    </span>
                  </p>
                </div>
                <a href={sheetLink(s.id)} className={link + " text-sm font-medium"}>
                  View data →
                </a>
              </div>
            ))}
        </section>
      ))}
    </article>
  );
}
const rowHeight = 32;
const overscan = 8;
const initialRows = 60;
const columnWidth = 184;
const rowNumberWidth = 52;
function TableView({
  data,
  source,
  sheet,
  params,
  columns,
  query,
  recordSets,
}: {
  data: Grid;
  source: Source;
  sheet: string;
  params: URLSearchParams;
  columns: string[];
  query: string;
  recordSets?: RecordSets | undefined;
}) {
  const cell = params.get("cell")?.toUpperCase() ?? "";
  const scrollRef = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLAnchorElement>(null);
  const frame = useRef(0);
  const { isCra, records } = sourceKind(source.id, sheet);
  const filters = isCra ? [...craDimensions].filter(([key]) => params.has(key)) : [];
  const rows = useMemo(() => {
    return filterRows(data, params, source.id, sheet, query, recordSets);
  }, [data, params, source.id, sheet, query, recordSets]);
  const cellParams = new URLSearchParams(params);
  cellParams.set("sheet", sheet);
  cellParams.delete("cell");
  cellParams.delete("search");
  if (query) {
    cellParams.set("search", query);
  }
  const cellPrefix = sheetLink(source.id) + "?" + cellParams.toString() + "&cell=";
  const rowNumber = Number(cell.replace(/^[A-Z]+/, ""));
  const targetIndex = useMemo(() => rows.findIndex((r) => r.n === rowNumber), [rows, rowNumber]);
  const initialStart = targetIndex >= 0 ? Math.max(0, targetIndex - 20) : 0;
  const [range, setRange] = useState(() => ({
    start: initialStart,
    end: Math.min(rows.length, initialStart + initialRows),
  }));
  useLayoutEffect(() => {
    if (targetIndex < 0 || !scrollRef.current) {
      return;
    }
    scrollRef.current.scrollTop = Math.max(0, (targetIndex - 4) * rowHeight);
  }, [targetIndex]);
  useEffect(() => {
    if (cell) {
      target.current?.scrollIntoView({ block: "nearest", inline: "center" });
    }
  }, [cell]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  function syncRange() {
    const scroller = scrollRef.current;
    if (!scroller) {
      return;
    }
    const start = Math.max(0, Math.floor(scroller.scrollTop / rowHeight) - overscan);
    const count = Math.ceil(scroller.clientHeight / rowHeight) + overscan * 2;
    const end = Math.min(rows.length, start + count);
    setRange((previous) =>
      previous.start === start && previous.end === end ? previous : { start, end },
    );
  }
  function onScroll() {
    if (frame.current) {
      return;
    }
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      syncRange();
    });
  }
  const start = Math.min(range.start, Math.max(0, rows.length - 1));
  const end = Math.min(range.end, rows.length);
  const visible = rows.slice(start, end);
  const topHeight = start * rowHeight;
  const bottomHeight = Math.max(0, (rows.length - end) * rowHeight);
  const tableWidth = rowNumberWidth + columns.length * columnWidth;
  const missingTarget =
    Boolean(cell) &&
    (!columns.includes(cell.replace(/\d+$/, "")) || !rows.some((r) => r.n === rowNumber));
  return (
    <>
      {missingTarget && (
        <p role="alert" className="border-b border-slate-200 px-3 py-2 text-sm">
          Cell {cell} is unavailable in the current selection.
        </p>
      )}
      {(params.has("org") || params.has("group") || filters.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2 text-sm">
          {(params.has("org") || params.has("group")) && (
            <span>
              Filtered records · {params.get("org") ?? params.get("group")}{" "}
              {params.has("welsh") ? "· Welsh submissions excluded" : ""}
              {params.has("scottish") ? "· Scottish capital provision excluded" : ""}
            </span>
          )}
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
      <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-auto">
        <table className="ledger table-fixed" style={{ width: tableWidth, minWidth: "100%" }}>
          <colgroup>
            <col style={{ width: rowNumberWidth }} />
            {columns.map((name) => (
              <col key={name} style={{ width: columnWidth }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className="left-0 z-20! overflow-hidden whitespace-nowrap">Row</th>
              {columns.map((name, i) => (
                <th key={name} className="overflow-hidden whitespace-nowrap">
                  {name}
                  {records && (
                    <div className="truncate text-xs" title={String(data[0]?.[i] ?? "")}>
                      {data[0]?.[i]}
                    </div>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {topHeight > 0 && (
              <tr aria-hidden style={{ height: topHeight, pointerEvents: "none" }}>
                <td colSpan={columns.length + 1} style={{ border: 0, padding: 0 }}>
                  {"\u00a0"}
                </td>
              </tr>
            )}
            {visible.map(({ row, n }) => (
              <tr key={n} style={{ height: rowHeight }}>
                <th className="sticky left-0 overflow-hidden whitespace-nowrap">{n}</th>
                {columns.map((name, i) => {
                  const ref = name + n;
                  const value = row[i];
                  const selected = cell === ref;
                  return (
                    <td
                      key={name}
                      className={
                        "overflow-hidden whitespace-nowrap" +
                        (selected ? " bg-teal-100 ring-2 ring-teal-700 ring-inset" : "")
                      }
                    >
                      {(value !== null && value !== undefined) || selected ? (
                        <a
                          ref={selected ? target : null}
                          href={cellPrefix + ref}
                          className="block truncate hover:underline"
                          title={value === null || value === undefined ? ref : String(value)}
                        >
                          {String(value ?? "—")}
                        </a>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            ))}
            {bottomHeight > 0 && (
              <tr aria-hidden style={{ height: bottomHeight, pointerEvents: "none" }}>
                <td colSpan={columns.length + 1} style={{ border: 0, padding: 0 }}>
                  {"\u00a0"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="border-t border-slate-200 bg-slate-50 px-3 py-1 text-sm text-slate-600">
        <div className="flex items-center justify-end">
          <span className="tabular-nums">
            {rows.length.toLocaleString("en-GB")} {rows.length === 1 ? "row" : "rows"}
          </span>
        </div>
      </div>
    </>
  );
}
function FilteredTableView({
  data,
  source,
  sheet,
  params,
  columns,
  query,
}: {
  data: Grid;
  source: Source;
  sheet: string;
  params: URLSearchParams;
  columns: string[];
  query: string;
}) {
  const [recordSets, setRecordSets] = useState<RecordSets>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void loadRecordSets().then(
      (sets) => {
        if (active) {
          setRecordSets(sets);
        }
      },
      () => {
        if (active) {
          setFailed(true);
        }
      },
    );
    return () => {
      active = false;
    };
  }, []);
  if (failed) {
    return (
      <PanelNotice tone="error" title="Filtered records could not load.">
        <a className={link} href={sheetLink(source.id, sheet)}>
          Show all rows
        </a>
      </PanelNotice>
    );
  }
  if (!recordSets) {
    return <TableLoading label="Loading filtered records…" />;
  }
  return (
    <TableView
      key={params.toString() + ":" + query}
      data={data}
      source={source}
      sheet={sheet}
      params={params}
      columns={columns}
      query={query}
      recordSets={recordSets}
    />
  );
}
function SourceDetail({
  source,
  index,
  params,
}: {
  source: Source;
  index: number;
  params: URLSearchParams;
}) {
  const sheet = source.sheets[index] ?? "";
  const [data, setData] = useState<Grid>();
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState(params.get("search") ?? "");
  const query = useDeferredValue(search.trim().toLowerCase());
  const needsRecords = needsRecordSets(source.id, params);
  useEffect(() => {
    if (needsRecords) {
      void loadRecordSets().catch(() => {});
    }
  }, [needsRecords]);
  useEffect(() => {
    if (index < 0) {
      return;
    }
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
  const columns = useMemo(
    () =>
      data
        ? Array.from({ length: data.reduce((n, row) => Math.max(n, row.length), 0) }, (_, i) =>
            columnName(i),
          )
        : [],
    [data],
  );
  return (
    <SourceViewer
      title={source.title}
      actions={
        <DownloadLink href={source.download}>
          {source.extract ? "Download extract" : "Download original"}
        </DownloadLink>
      }
      toolbar={
        <label className={searchField}>
          <Search />
          <input
            aria-label="Filter rows"
            type="search"
            className="w-72 outline-none"
            placeholder="Filter rows"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      }
      publication={{
        href: source.publication,
        label: `${source.publisher} · Published ${publishedOn(source)}`,
      }}
      tabs={
        <SheetTabs
          active={sheet}
          tabs={source.sheets.map((name) => ({ name, href: sheetLink(source.id, name) }))}
        />
      }
    >
      <TableFrame>
        {index < 0 ? (
          <PanelNotice title="Worksheet unavailable." />
        ) : failed ? (
          <PanelNotice tone="error" title="This worksheet could not load.">
            <a className={link} href={source.download}>
              Download the file
            </a>
          </PanelNotice>
        ) : !data ? (
          <TableLoading label="Loading worksheet…" />
        ) : needsRecords ? (
          <FilteredTableView
            data={data}
            source={source}
            sheet={sheet}
            params={params}
            columns={columns}
            query={query}
          />
        ) : (
          <TableView
            key={params.toString() + ":" + query}
            data={data}
            source={source}
            sheet={sheet}
            params={params}
            columns={columns}
            query={query}
          />
        )}
      </TableFrame>
    </SourceViewer>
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
    <SourceDetail key={source.id + ":" + index} source={source} index={index} params={params} />
  );
}
