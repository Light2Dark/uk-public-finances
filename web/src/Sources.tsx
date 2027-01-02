import { Search } from "lucide-react";
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { gridColumns, parseCell } from "./columns";
import { craSheet } from "./evidence";
import { exactPounds } from "./format";
import { datasets, sheetLink, type dataset } from "./library";
import { useCompact } from "./Mobile";
import { craDimensions } from "./schema";
import { workbookUrl } from "./source";
import {
  filterRows,
  loadRecordSets,
  needsRecordSets,
  recordTotal,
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
        <label className="flex w-full items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm focus-within:border-teal-600 sm:w-auto">
          <Search />
          <input
            type="search"
            placeholder="Find a dataset or publisher"
            aria-label="Find a dataset or publisher"
            className="min-w-0 flex-1 outline-none sm:w-56"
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
              <div
                key={s.id}
                className="relative flex flex-wrap items-center justify-between gap-1 py-4 sm:gap-4"
              >
                <div>
                  <a
                    href={sheetLink(s.id)}
                    className="font-semibold after:absolute after:inset-0 hover:underline"
                  >
                    {s.title}
                  </a>
                  <p className="my-1 text-sm text-slate-600">
                    {s.description}{" "}
                    <span className="block text-xs text-slate-500 sm:inline">
                      <span className="hidden sm:inline">· </span>Published {publishedOn(s)}
                      {s.extract ? " · Selected records" : ""}
                    </span>
                  </p>
                </div>
                <span aria-hidden className={link + " text-sm font-medium"}>
                  View data →
                </span>
              </div>
            ))}
        </section>
      ))}
    </article>
  );
}

const overscan = 8;
const initialRows = 60;
const columnWidth = 184;
const rowNumberWidth = 52;
function TableView({
  mode,
  setMode,
  data,
  source,
  sheet,
  params,
  columns,
  query,
  recordSets,
}: {
  mode: "table" | "record" | undefined;
  setMode: (mode: "table" | "record") => void;
  data: Grid;
  source: Source;
  sheet: string;
  params: URLSearchParams;
  columns: string[];
  query: string;
  recordSets?: RecordSets | undefined;
}) {
  const compact = useCompact();
  const rowHeight = compact ? 44 : 32;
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
  const position = parseCell(cell);
  const rowNumber = position ? position.row + 1 : -1;
  const targetIndex = useMemo(() => rows.findIndex((r) => r.n === rowNumber), [rows, rowNumber]);
  const recordView = mode ? mode === "record" : compact && targetIndex >= 0;
  const selectedRow = rows[targetIndex];
  const initialStart = targetIndex >= 0 ? Math.max(0, targetIndex - 20) : 0;
  const targetColumn = position?.column ?? -1;
  const [viewportWidth, setViewportWidth] = useState(0);
  const [range, setRange] = useState(() => ({
    start: initialStart,
    end: Math.min(rows.length, initialStart + initialRows),
  }));
  useLayoutEffect(() => {
    if (targetIndex < 0 || !scrollRef.current) {
      return;
    }
    scrollRef.current.scrollTop = Math.max(0, (targetIndex - 4) * rowHeight);
  }, [targetIndex, recordView, rowHeight]);
  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || recordView) {
      return;
    }
    const measure = () => setViewportWidth(scroller.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [recordView]);
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!cell || recordView || !scroller || targetColumn < 0) {
      return;
    }
    const visibleColumns = Math.max(
      1,
      Math.floor(Math.max(0, scroller.clientWidth - rowNumberWidth) / columnWidth),
    );
    const start = Math.max(0, targetColumn - visibleColumns + 1);
    scroller.scrollLeft = start * columnWidth;
  }, [cell, recordView, targetColumn, viewportWidth, columns.length]);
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
  const visibleColumns = Math.max(
    1,
    Math.floor(Math.max(0, viewportWidth - rowNumberWidth) / columnWidth),
  );
  const firstVisibleColumn = targetColumn >= 0 ? Math.max(0, targetColumn - visibleColumns + 1) : 0;
  const trailing =
    targetColumn >= 0 && tableWidth > viewportWidth
      ? Math.max(0, firstVisibleColumn * columnWidth - (tableWidth - viewportWidth))
      : 0;
  const selectedColumn = targetColumn;
  const missingTarget =
    Boolean(cell) && (selectedColumn < 0 || columns[selectedColumn] === undefined || !selectedRow);
  const fields = columns.map((column, index) => ({ column, index }));
  if (selectedColumn > 0) {
    fields.unshift(...fields.splice(selectedColumn, 1));
  }
  const showTotal =
    filters.length > 0 || params.has("org") || params.has("group") || Boolean(query);
  const total = useMemo(
    () => (showTotal ? recordTotal(rows, source.id, sheet) : undefined),
    [rows, source.id, sheet, showTotal],
  );
  return (
    <>
      {missingTarget && (
        <p role="alert" className="border-b border-slate-200 px-3 py-2 text-sm">
          Cell {cell} is unavailable in the current selection.
        </p>
      )}
      {(params.has("org") || params.has("group") || filters.length > 0) && (
        <details open={!compact} className="shrink-0 border-b border-slate-200 text-sm">
          <summary className="cursor-pointer px-3 py-3 font-medium text-teal-800 lg:hidden">
            Applied filters ({filters.length || 1})
          </summary>
          <div className="flex max-h-36 flex-wrap items-center gap-2 overflow-y-auto px-3 py-2 wrap-anywhere lg:max-h-none">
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
            <a className={link + " max-lg:hidden"} href={sheetLink(source.id, sheet)}>
              Clear filters
            </a>
          </div>
          <a
            className={link + " inline-flex min-h-11 items-center px-3 lg:hidden"}
            href={sheetLink(source.id, sheet)}
          >
            Clear filters
          </a>
        </details>
      )}
      {rows.length === 0 && (
        <output className="p-3 text-sm">
          No matching rows. Try another search or clear the filters.
        </output>
      )}
      {showTotal && total !== undefined && rows.length > 0 && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-3 py-2 text-sm">
          <span className="text-slate-600">
            Sum of {rows.length.toLocaleString("en-GB")} matching records
          </span>
          <strong className="text-slate-900 tabular-nums" title={exactPounds(total)}>
            {exactPounds(total)}
          </strong>
        </div>
      )}
      {selectedRow && !missingTarget && (
        <div className="flex shrink-0 items-center justify-between gap-2 px-2 text-sm">
          <button
            className="text-teal-800"
            onClick={() => setMode(recordView ? "table" : "record")}
          >
            {recordView ? "Show table" : "Show record"}
          </button>
          <strong>Row {selectedRow.n}</strong>
          <div className="flex">
            {([-1, 1] as const).map((step) => {
              const adjacent = rows[targetIndex + step];
              return (
                <button
                  key={step}
                  className="size-11 justify-center text-teal-800 disabled:opacity-30"
                  disabled={!adjacent}
                  aria-label={step < 0 ? "Previous row" : "Next row"}
                  onClick={() => {
                    if (adjacent) {
                      location.hash = cellPrefix + cell.replace(/\d+$/, String(adjacent.n));
                    }
                  }}
                >
                  {step < 0 ? "←" : "→"}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {recordView && selectedRow && !missingTarget ? (
        <dl className="min-h-0 flex-1 divide-y divide-slate-200 overflow-auto text-sm">
          {fields.map(({ column, index: i }) => {
            const address = column + selectedRow.n;
            const selected = address === cell;
            return (
              <div key={column} className={selected ? "bg-teal-50 px-3 py-2" : "px-3 py-2"}>
                <dt className="text-xs wrap-anywhere text-slate-600">
                  <a
                    ref={selected ? target : null}
                    href={cellPrefix + address}
                    className="font-semibold text-teal-800 underline"
                  >
                    {address}
                  </a>{" "}
                  {records && data[0]?.[i]}
                </dt>
                <dd className="mt-1 text-left wrap-anywhere">
                  {String(selectedRow.row[i] ?? "—")}
                </dd>
              </div>
            );
          })}
        </dl>
      ) : (
        <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-auto">
          <div
            style={{
              width: Math.max(tableWidth, viewportWidth) + trailing,
              paddingRight: trailing,
            }}
          >
            <table className="ledger table-fixed" style={{ width: tableWidth, minWidth: "100%" }}>
              <colgroup>
                <col style={{ width: rowNumberWidth }} />
                {columns.map((name) => (
                  <col key={name} style={{ width: columnWidth }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th className="row-pin left-0 z-20! overflow-hidden whitespace-nowrap">Row</th>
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
                    <th className="row-pin sticky left-0 z-10 overflow-hidden whitespace-nowrap">
                      <a
                        className="block text-teal-800"
                        aria-label={"Open row " + n}
                        href={cellPrefix + "A" + n}
                      >
                        {n}
                      </a>
                    </th>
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
        </div>
      )}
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
  const [mode, setMode] = useState<"table" | "record">();
  const [data, setData] = useState<Grid>();
  const [failed, setFailed] = useState(false);
  const savedSearch = params.get("search") ?? "";
  const [search, setSearch] = useState(savedSearch);
  useEffect(() => {
    function restoreSearch() {
      const next = new URLSearchParams(location.hash.split("?")[1]);
      setSearch(next.get("search") ?? "");
    }
    window.addEventListener("hashchange", restoreSearch);
    return () => window.removeEventListener("hashchange", restoreSearch);
  }, []);
  function filter(value: string) {
    setSearch(value);
    const next = new URLSearchParams(params);
    if (value) {
      next.set("search", value);
    } else {
      next.delete("search");
    }
    history.replaceState(null, "", location.hash.split("?")[0] + "?" + next.toString());
  }
  const query = useDeferredValue(search.trim().toLowerCase());
  const needsRecords = needsRecordSets(source.id, params);
  const [recordSets, setRecordSets] = useState<RecordSets>();
  const [recordsFailed, setRecordsFailed] = useState(false);
  if (!needsRecords && recordsFailed) {
    setRecordsFailed(false);
  }
  useEffect(() => {
    if (!needsRecords) {
      return;
    }
    let active = true;
    void loadRecordSets().then(
      (sets) => {
        if (active) {
          setRecordSets(sets);
        }
      },
      () => {
        if (active) {
          setRecordsFailed(true);
        }
      },
    );
    return () => {
      active = false;
    };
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
  const columns = useMemo(() => (data ? gridColumns(data) : []), [data]);
  return (
    <SourceViewer
      title={source.title}
      actions={
        <DownloadLink href={source.download}>
          {source.extract ? "Download extract" : "Download original"}
        </DownloadLink>
      }
      toolbar={
        source.sheets.length > 0 ? (
          <label className={searchField}>
            <Search />
            <input
              aria-label="Filter rows"
              type="search"
              className="w-72 outline-none"
              placeholder="Filter rows"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
          </label>
        ) : undefined
      }
      publication={{
        href: source.publication,
        label: `${source.publisher} · Published ${publishedOn(source)}`,
      }}
      tabs={
        source.sheets.length > 0 ? (
          <SheetTabs
            active={sheet}
            tabs={source.sheets.map((name) => ({ name, href: sheetLink(source.id, name) }))}
          />
        ) : undefined
      }
    >
      <TableFrame>
        {index < 0 ? (
          source.sheets.length === 0 ? (
            <PanelNotice title="This dataset is published as a workbook.">
              <a className={link} href={workbookUrl}>
                Open the ONS workbook
              </a>
            </PanelNotice>
          ) : (
            <PanelNotice title="Worksheet unavailable." />
          )
        ) : failed ? (
          <PanelNotice tone="error" title="This worksheet could not load.">
            <a className={link} href={source.download}>
              Download the file
            </a>
          </PanelNotice>
        ) : !data ? (
          <TableLoading label="Loading worksheet…" />
        ) : needsRecords && recordsFailed ? (
          <PanelNotice tone="error" title="Filtered records could not load.">
            <a className={link} href={sheetLink(source.id, sheet)}>
              Show all rows
            </a>
          </PanelNotice>
        ) : needsRecords && !recordSets ? (
          <TableLoading label="Loading filtered records…" />
        ) : (
          <TableView
            mode={mode}
            setMode={setMode}
            key={params.toString() + ":" + query}
            data={data}
            source={source}
            sheet={sheet}
            params={params}
            columns={columns}
            query={query}
            recordSets={needsRecords ? recordSets : undefined}
          />
        )}
      </TableFrame>
    </SourceViewer>
  );
}
export default function Sources({ hash }: { hash: string }) {
  const [path, query] = hash.split("?");
  const source = datasets.find((s) => path === "#/sources/" + s.id);
  return (
    <>
      <div hidden={!!source}>
        <Catalogue />
      </div>
      {source && <DatasetView source={source} query={query} />}
    </>
  );
}
function DatasetView({ source, query }: { source: Source; query: string | undefined }) {
  const params = new URLSearchParams(query);
  const sheet = params.get("sheet") ?? (source.id === "cra" ? craSheet : (source.sheets[0] ?? ""));
  const index = source.sheets.findIndex((name) => name === sheet);
  return (
    <SourceDetail key={source.id + ":" + index} source={source} index={index} params={params} />
  );
}
