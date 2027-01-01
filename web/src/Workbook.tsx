import { Download, Search } from "lucide-react";
import { useMemo, useEffect, useLayoutEffect, useRef, useState } from "react";

import { rows } from "./accounts";
import { dataset } from "./library";
import { searchWorkbook, type Figure } from "./search/workbook";
import { published, resolveSource, sourceUrl, workbookUrl } from "./source";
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
        {records

          .map((record) => (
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
          ))}
      </tbody>
    </table>
  );
}

function Worksheet({ sheet, cell }: { sheet: string; cell: string }) {
  const [worksheet, setWorksheet] = useState<Sheet>();
  const [failed, setFailed] = useState(false);
  const target = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const load = loaders[`./workbook-data/${sheet}.json`];
    if (load) {
      void load()
        .then(setWorksheet)
        .catch(() => setFailed(true));
    }
  }, [sheet]);
  useLayoutEffect(() => {
    target.current?.scrollIntoView({ block: "center", inline: "center" });
  }, [worksheet, cell]);
  if (failed || !loaders[`./workbook-data/${sheet}.json`]) {
    return (
      <p>
        Unable to open this worksheet. <a href={workbookUrl}>Return to Master</a>
      </p>
    );
  }
  if (!worksheet) {
    return <p>Loading worksheet…</p>;
  }
  const data = worksheet.rows;
  const columns = Array.from({ length: Math.max(...data.map((row) => row.length)) }, (_, i) =>
    String.fromCharCode(65 + i),
  );
  const numericColumns = columns.map(
    (_, j) => j > 0 && data.some((row) => typeof row[j] === "number"),
  );
  const x = columns.indexOf(cell[0] ?? "");
  const y = Number(cell.slice(1)) - 1;
  const value = data[y]?.[x];
  const record = rows.find((row) => row.source_cell === sheet + "!" + cell);
  return (
    <>
      <div className="flex items-center gap-4 border-b border-slate-200 py-2 text-sm">
        <strong className="px-3 text-teal-800">{cell}</strong>
        <span className="max-h-20 overflow-auto">
          {x < 0 || !data[y]
            ? "Cell unavailable"
            : record
              ? `${record.label} · ${record.series} · £${number.format(Number(record.amount_gbp))}`
              : String(value ?? "Empty cell")}
        </span>
      </div>
      <div className="min-h-0 flex-1 scroll-pt-9 scroll-pl-48 overflow-auto md:scroll-pl-68">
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
  const active = useRef<HTMLAnchorElement>(null);
  useLayoutEffect(() => {
    active.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [hash]);
  return (
    <section className="flex h-[calc(100dvh-8rem)] min-h-96 flex-col">
      <div className="flex flex-wrap items-center gap-4 py-5">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">ONS · November 2026</h1>
        <search
          className="relative"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) {
              setOpen(false);
            }
          }}
        >
          <label className="flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm focus-within:border-teal-700">
            <Search />
            <input
              type="search"
              aria-label="Search workbook"
              placeholder="Account, series or sheet!cell"
              onFocus={() => setOpen(true)}
              className="outline-none"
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
                        <span className="shrink-0 text-teal-800">
                          {item.amount < 0 ? "−" : ""}£{number.format(Math.abs(item.amount))}
                        </span>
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
        <a
          href={file}
          download={metadata.archive}
          className="flex items-center gap-2 text-sm text-teal-800"
        >
          <Download size={16} />
          Download XLSX
        </a>
      </div>
      <div className="flex min-h-0 flex-1 flex-col border border-slate-200">
        {!route ? (
          <p role="alert" className="p-4">
            Unknown workbook or worksheet reference.{" "}
            <a className="text-teal-800 underline" href={workbookUrl}>
              Return to Master
            </a>
          </p>
        ) : sheet === master ? (
          <div className="overflow-auto">
            <Master accounts={accounts} />
          </div>
        ) : (
          <Worksheet key={sheet} sheet={sheet} cell={cell} />
        )}
      </div>
      <details className="text-xs text-slate-500">
        <summary className="cursor-pointer">Archive verification</summary>
        <p className="break-all">SHA-256 · {ons.sha256}</p>
      </details>
      <nav aria-label="Worksheets" className="flex overflow-x-auto bg-slate-50 text-sm">
        {[master, ...sheets].map((name) => (
          <a
            key={name}
            ref={sheet === name ? active : null}
            aria-current={sheet === name ? "page" : undefined}
            className="shrink-0 border-b-2 border-transparent px-4 py-3 hover:bg-slate-100 aria-[current=page]:border-teal-700 aria-[current=page]:bg-teal-50 aria-[current=page]:font-semibold aria-[current=page]:text-teal-900"
            href={name === master ? workbookUrl : sourceUrl(name + "!A1")}
          >
            {name}
          </a>
        ))}
      </nav>
      <a
        className="self-start pt-2 text-xs text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-teal-800"
        href={metadata.bulletin}
        target="_blank"
        rel="noopener noreferrer"
      >
        ONS Public Sector Finances · Published {published}
      </a>
    </section>
  );
}
