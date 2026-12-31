import { Download, Search } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { rows } from "./accounts";
import { published, resolveSource, sourceUrl, workbookUrl } from "./source";
import metadata from "./workbook-data/metadata.json";
import { displayNumber, search, type Sheet, index, loaders, sheets } from "./worksheet";

const archives = import.meta.glob<string>("../../sources/archive/*.xlsx", {
  eager: true,
  query: "?url",
  import: "default",
});
const file = archives["../../sources/archive/" + metadata.archive];
const master = "Master";
const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 10 });
const fields = ["Flow", "Category", "Account", "Series", "Source", "Amount (£)"];
const records = rows.map((row) => [
  row.flow,
  row.category,
  row.label,
  row.series,
  row.source_cell,
  Number(row.amount_gbp),
]);

function Master({ query }: { query: string }) {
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
          .filter((record) => record.join(" ").toLowerCase().includes(query))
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
  const matches = search(index, query);
  const active = useRef<HTMLAnchorElement>(null);
  useLayoutEffect(() => {
    active.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [hash]);
  const direct = /^(?:([\w ]+)!)?([a-s]\d{1,3})$/i.exec(query);
  const destination =
    direct &&
    (sheets.find((name) => name.toLowerCase() === direct[1]) ??
      (!direct[1] && sheet !== master ? sheet : null));
  return (
    <section className="flex h-[calc(100dvh-8rem)] min-h-96 flex-col">
      <div className="flex flex-wrap items-center gap-4 py-5">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Workbook</h1>
        <div className="relative">
          <label className="flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm focus-within:border-teal-700">
            <Search />
            <input
              type="search"
              aria-label="Search workbook"
              placeholder="Label, series or sheet!cell"
              className="outline-none"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setLimit(50);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setInput("");
                }
              }}
            />
          </label>
          {query && (
            <div className="absolute right-0 z-30 mt-1 max-h-64 w-full overflow-auto rounded-md border border-slate-200 bg-white text-xs shadow-lg sm:w-96">
              {destination && (
                <a
                  className="block p-3 text-teal-800"
                  onClick={() => setInput("")}
                  href={sourceUrl(destination + "!" + direct[2]?.toUpperCase())}
                >
                  Go to {destination}!{direct[2]?.toUpperCase()}
                </a>
              )}
              {matches.length > 0 && (
                <p className="px-3 py-2 text-slate-500">
                  {matches.length} {matches.length === 1 ? "match" : "matches"}
                </p>
              )}
              {matches.slice(0, limit).map(({ ref, label }) => (
                <a
                  key={ref}
                  onClick={() => setInput("")}
                  href={sourceUrl(ref)}
                  className="block truncate px-3 py-2 hover:bg-slate-100"
                >
                  <b className="mr-2 text-teal-800">{ref}</b>
                  {label}
                </a>
              ))}
              {matches.length > limit && (
                <button className="w-full text-teal-800" onClick={() => setLimit(limit + 50)}>
                  Show more results
                </button>
              )}
              {!destination && !matches.length && <p className="p-3">No worksheet labels found</p>}
            </div>
          )}
        </div>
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
            <Master query={query} />
          </div>
        ) : (
          <Worksheet key={sheet} sheet={sheet} cell={cell} />
        )}
      </div>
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
