import { Search } from "lucide-react";
import { useMemo, useEffect, useLayoutEffect, useRef, useState } from "react";

import { rows } from "./accounts";
import { gridColumns, parseCell } from "./columns";
import { exactPounds } from "./format";
import { dataset } from "./library";
import { useCompact } from "./Mobile";
import { searchWorkbook, type Figure } from "./search/workbook";
import { resolveSource, sourceUrl, workbookUrl } from "./source";
import { publishedOn } from "./spending/editions";
import { PanelNotice, TableLoading } from "./Status";
import { DownloadLink, SheetTabs, SourceViewer, TableFrame, searchField } from "./Viewer";
import metadata from "./workbook-data/metadata.json";
import { displayNumber, type Sheet, loaders, sheets } from "./worksheet";

const ons = dataset("ons");
const file = ons.download;
const master = "Master";
const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 10 });
const fields = ["Flow", "Category", "Account", "Series", "Source", "Amount (£)"];
function Master({ accounts }: { accounts: Figure[] }) {
  const records = accounts.map((row) => [
    row.flow,
    row.category,
    row.label,
    row.series,
    row.ref,
    row.amount,
  ]);
  return (
    <table className="ledger">
      <thead>
        <tr>
          {fields.map((field) => (
            <th key={field}>{field}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {records.length === 0 ? (
          <tr>
            <td colSpan={fields.length} className="px-3 py-4 text-left! text-slate-600">
              No accounts match this search.
            </td>
          </tr>
        ) : (
          records.map((record) => (
            <tr key={record[4]}>
              {record.map((value, i) => (
                <td key={fields[i]}>
                  {i === 4 ? (
                    <a className="text-teal-800 hover:underline" href={sourceUrl(String(value))}>
                      {value}
                    </a>
                  ) : typeof value === "number" ? (
                    number.format(value)
                  ) : (
                    value
                  )}
                </td>
              ))}
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}

function Worksheet({ sheet, cell }: { sheet: string; cell: string }) {
  const compact = useCompact();
  const [pinned, setPinned] = useState(false);
  const [worksheet, setWorksheet] = useState<Sheet>();
  const [failed, setFailed] = useState(false);
  const target = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let active = true;
    const load = loaders[`./workbook-data/${sheet}.json`];
    if (load) {
      void load().then(
        (result) => {
          if (active) {
            setWorksheet(result);
          }
        },
        () => {
          if (active) {
            setFailed(true);
          }
        },
      );
    }
    return () => {
      active = false;
    };
  }, [sheet]);
  useLayoutEffect(() => {
    target.current?.scrollIntoView({ block: "center", inline: "center" });
  }, [worksheet, cell, pinned]);
  if (failed || !loaders[`./workbook-data/${sheet}.json`]) {
    return (
      <PanelNotice tone="error" title="Unable to open this worksheet.">
        <a className="text-teal-800 underline-offset-4 hover:underline" href={workbookUrl}>
          Return to Master
        </a>
      </PanelNotice>
    );
  }
  if (!worksheet) {
    return <TableLoading label="Loading worksheet…" />;
  }
  const data = worksheet.rows;
  const columns = gridColumns(data);
  const numericColumns = columns.map(
    (_, j) => j > 0 && data.some((row) => typeof row[j] === "number"),
  );
  const position = parseCell(cell);
  const x = position?.column ?? -1;
  const y = position?.row ?? -1;
  const value = data[y]?.[x];
  const record = rows.find((row) => row.source_cell === sheet + "!" + cell);
  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 text-sm">
        <strong className="px-3 text-teal-800">{cell}</strong>
        <details key={cell} open={!compact} className="min-w-0 flex-1">
          <summary className="cursor-pointer truncate py-3 lg:hidden">
            {record?.label ?? String(value ?? "Empty cell")}
          </summary>
          <div className="max-h-32 overflow-auto pb-2 wrap-anywhere lg:pt-2">
            {x < 0 || x >= columns.length || !data[y]
              ? "Cell unavailable"
              : record
                ? `${record.label} · ${record.series} · ${exactPounds(Number(record.amount_gbp))}`
                : String(value ?? "Empty cell")}
          </div>
        </details>
        <button
          className="shrink-0 text-xs text-teal-800 md:hidden"
          aria-pressed={pinned}
          onClick={() => setPinned(!pinned)}
        >
          {pinned ? "Unpin A" : "Pin A"}
        </button>
      </div>
      <div
        data-pinned={pinned}
        className="worksheet min-h-0 flex-1 scroll-pt-9 scroll-pl-48 overflow-auto md:scroll-pl-68"
      >
        <table className="ledger original">
          <thead>
            <tr>
              <th aria-label="Row" />
              {columns.map((col, j) => (
                <th key={col} data-axis={x === j}>
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={i} data-axis={i === y}>
                <th>{i + 1}</th>
                {columns.map((col, j) => {
                  const address = col + (i + 1);
                  const v = row[j];
                  const selected = cell === address;
                  return (
                    <td key={col} data-axis={j === x} data-numeric={numericColumns[j]}>
                      <button
                        ref={selected ? target : null}
                        aria-label={address + " " + String(v ?? "")}
                        aria-pressed={selected}
                        title={String(v ?? "")}
                        onClick={() => {
                          location.hash = sourceUrl(sheet + "!" + address);
                        }}
                      >
                        {typeof v === "number" && j > 0 ? (
                          <span className="block text-right whitespace-nowrap">
                            {displayNumber(v, worksheet.formats[address])}
                          </span>
                        ) : (
                          <span className="cell-label">{v}</span>
                        )}
                      </button>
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

export default function Workbook({ hash }: { hash: string }) {
  const route = resolveSource(hash, sheets);
  const { sheet, cell } = route ?? { sheet: "", cell: "" };
  const [limit, setLimit] = useState(50);
  const [input, setInput] = useState("");
  const query = input.trim().toLowerCase();
  const { direct, accounts, labels } = useMemo(() => searchWorkbook(query, sheet), [query, sheet]);
  const suggestions = accounts.filter((item) => item.ref !== direct);
  const first = direct ?? suggestions[0]?.ref ?? labels[0]?.ref;
  const [open, setOpen] = useState(false);
  function navigateResults(e: React.KeyboardEvent<HTMLElement>) {
    const container = e.currentTarget.closest("search");
    if (!container) {
      return;
    }

    if (!open || !query || e.nativeEvent.isComposing) {
      return;
    }
    const controls = Array.from(container.querySelectorAll<HTMLElement>("input, a, button"));
    if (e.key === "Escape") {
      e.preventDefault();
      controls[0]?.focus();
      setInput("");
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const position = controls.findIndex((control) => control === e.target);
      controls[position + (e.key === "ArrowDown" ? 1 : -1)]?.focus();
    }
  }
  return (
    <SourceViewer
      title={ons.title}
      publication={{
        href: metadata.bulletin,
        label: `${ons.publisher} · Published ${publishedOn(ons)}`,
      }}
      tabs={
        <SheetTabs
          active={sheet}
          tabs={[master, ...sheets].map((name) => ({
            name,
            href: name === master ? workbookUrl : sourceUrl(name + "!A1"),
          }))}
        />
      }
      toolbar={
        <search
          className="relative"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) {
              setOpen(false);
              setInput("");
              setLimit(50);
            }
          }}
        >
          <label className={searchField}>
            <Search />
            <input
              type="search"
              aria-label="Search workbook"
              placeholder="Account, series or sheet!cell"
              onFocus={() => setOpen(true)}
              className="w-72 outline-none"
              value={input}
              onChange={(e) => {
                setOpen(true);
                setInput(e.target.value);
                setLimit(50);
              }}
              onKeyDown={(e) => {
                navigateResults(e);
                if (e.key === "Enter" && query && first && !e.nativeEvent.isComposing) {
                  location.hash = sourceUrl(first);
                  setInput("");
                  e.currentTarget.blur();
                }
              }}
            />
          </label>
          {open && query && (
            <div
              key={query}
              className="absolute right-0 z-30 mt-1 max-h-[min(28rem,55dvh)] w-full overflow-auto rounded-md border border-slate-200 bg-white text-xs shadow-lg sm:w-[min(28rem,80vw)]"
            >
              {direct && (
                <a
                  className="block p-3 font-medium text-teal-800 hover:bg-slate-50"
                  href={sourceUrl(direct)}
                  onKeyDown={navigateResults}
                  onClick={() => setInput("")}
                >
                  Go to {direct}
                </a>
              )}
              {suggestions.length > 0 && (
                <>
                  <p className="bg-slate-50 px-3 py-2 font-medium text-slate-600">
                    2025–26 figures · {suggestions.length}
                  </p>
                  {suggestions.slice(0, limit).map((item) => (
                    <a
                      key={item.ref}
                      href={sourceUrl(item.ref)}
                      onKeyDown={navigateResults}
                      onClick={() => setInput("")}
                      className="block px-3 py-2 hover:bg-teal-50"
                    >
                      <span className="flex justify-between gap-2 text-sm font-medium">
                        <span>{item.name}</span>
                        <span className="shrink-0 text-teal-800">{exactPounds(item.amount)}</span>
                      </span>
                      <span className="text-slate-500">
                        {item.context} · {item.series} · {item.ref}
                      </span>
                    </a>
                  ))}
                </>
              )}
              {labels.length > 0 && (
                <>
                  <p className="bg-slate-50 px-3 py-2 font-medium text-slate-600">
                    Worksheet matches · {labels.length}
                  </p>
                  {labels.slice(0, limit).map(({ ref, label }) => (
                    <a
                      key={ref}
                      href={sourceUrl(ref)}
                      onKeyDown={navigateResults}
                      onClick={() => setInput("")}
                      className="block px-3 py-2 hover:bg-teal-50"
                    >
                      <b className="mr-2 text-teal-800">{ref}</b>
                      {label}
                    </a>
                  ))}
                </>
              )}
              {Math.max(suggestions.length, labels.length) > limit && (
                <button
                  className="w-full text-teal-800"
                  onKeyDown={navigateResults}
                  onClick={() => setLimit(limit + 50)}
                >
                  Show more results
                </button>
              )}
              {!first && <p className="p-3">No matching figures or worksheet cells</p>}
            </div>
          )}
        </search>
      }
      actions={
        <DownloadLink href={file} filename={metadata.archive}>
          Download XLSX
        </DownloadLink>
      }
    >
      <TableFrame>
        {!route ? (
          <PanelNotice tone="error" title="Unknown workbook or worksheet reference.">
            <a className="text-teal-800 underline-offset-4 hover:underline" href={workbookUrl}>
              Return to Master
            </a>
          </PanelNotice>
        ) : sheet === master ? (
          <div className="min-h-0 flex-1 overflow-auto">
            <Master accounts={accounts} />
          </div>
        ) : (
          <Worksheet key={sheet} sheet={sheet} cell={cell} />
        )}
      </TableFrame>
    </SourceViewer>
  );
}
