import { ChevronDown, ChevronRight, Download } from "lucide-react";
import { Fragment, useMemo, useState } from "react";

import { type Item } from "./accounts";
import type { Diagram } from "./diagram";
import { evidence } from "./evidence";
import { sourceUrl } from "./source";
import { statementCsv, statementName } from "./statementCsv";

export function Statement({ model }: { model: Diagram }) {
  const { left, right, routes, total, receipts, borrowing } = model;
  const sections = [
    { name: "Receipts", roots: left.filter((item) => item !== borrowing), amount: receipts },
    { name: "Expenditure", roots: right, amount: total },
  ];
  const references = useMemo(
    () =>
      new Map(
        routes.filter((r) => !r.item.children.length).map((r) => [r.item.id, evidence(r).links]),
      ),
    [routes],
  );
  const groups = routes.filter(({ item }) => item.children.length).map(({ item }) => item.id);
  const download = useMemo(
    () => "data:text/csv;charset=utf-8," + encodeURIComponent(statementCsv(model)),
    [model],
  );

  const [expanded, setExpanded] = useState(new Set<string>());
  const [unit, setUnit] = useState(1e6);
  const format = new Intl.NumberFormat("en-GB", {
    maximumFractionDigits: 3,
    minimumFractionDigits: unit === 1e9 ? 3 : 0,
  });
  function amount(value: number) {
    const digits = format.format(Math.abs(value) / unit);
    return value < 0 ? "(" + digits + ")" : digits;
  }
  function toggle(item: Item) {
    const next = new Set(expanded);
    if (next.has(item.id)) {
      next.delete(item.id);
    } else {
      next.add(item.id);
    }
    setExpanded(next);
  }
  function figures(value: number, depth: number, sumDepth?: number, final = false) {
    const column = Math.min(depth, 2);
    const rule = sumDepth === undefined ? undefined : Math.min(sumDepth, 2);
    return [2, 1, 0].map((position) => {
      const active = position === column;
      return (
        <td
          key={position}
          className={active ? "text-right whitespace-nowrap" : "hidden lg:table-cell"}
        >
          <div
            className={`ml-auto w-fit min-w-[10ch] py-1.5 lg:min-w-[12ch] ${position === rule ? "border-t border-slate-500" : ""} ${active && rule !== undefined && position !== rule ? "max-lg:border-t max-lg:border-slate-500" : ""} ${active && final ? "border-b-4 border-double border-teal-800" : ""}`}
          >
            {active ? (
              <span className={value < 0 ? "text-amber-800" : undefined}>{amount(value)}</span>
            ) : (
              "\u00a0"
            )}
          </div>
        </td>
      );
    });
  }
  function rows(items: readonly Item[], depth = 0): React.ReactNode {
    return items.map((item) => {
      const open = item.children.length > 0 && expanded.has(item.id);
      const indent = { paddingLeft: depth + "em" };
      return (
        <Fragment key={item.id}>
          <tr className="hover:bg-slate-50">
            <th scope="row" colSpan={open ? 4 : 1} className="font-normal" style={indent}>
              {item.children.length ? (
                <button
                  className={`w-full text-left font-semibold hover:bg-transparent! ${open ? "pt-4" : ""}`}
                  aria-expanded={open}
                  onClick={() => toggle(item)}
                >
                  <ChevronRight aria-hidden className={open ? "shrink-0 rotate-90" : "shrink-0"} />
                  {statementName(item)}
                </button>
              ) : (
                <div className="py-1.5 pr-2 pl-3 lg:pl-7">
                  {statementName(item)}{" "}
                  {!item.cell &&
                    references.get(item.id)?.map((link) => (
                      <a
                        href={link.url}
                        key={link.url}
                        className="ml-2 text-xs text-teal-800 underline"
                      >
                        {link.label}
                      </a>
                    ))}
                  {item.cell && (
                    <a
                      href={sourceUrl(item.cell)}
                      title={item.sourceLabel}
                      className="inline-block text-xs text-teal-800 hover:underline lg:ml-2"
                    >
                      {item.id} · {item.cell}
                    </a>
                  )}
                </div>
              )}
            </th>
            {!open && figures(item.value, depth)}
          </tr>
          {open && (
            <>
              {rows(item.children, depth + 1)}
              <tr className="font-semibold">
                <th scope="row" style={indent} className="font-semibold">
                  <span className="block py-2 pl-7">Total {statementName(item)}</span>
                </th>
                {figures(item.value, depth, depth + 1)}
              </tr>
            </>
          )}
        </Fragment>
      );
    });
  }
  const allOpen = groups.every((id) => expanded.has(id));
  return (
    <section aria-labelledby="statement" className="mt-16 border-t border-slate-200 pt-10 pb-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h2 id="statement" className="text-3xl font-semibold tracking-tight">
          Financial statement
        </h2>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <div className="relative">
            <select
              className="cursor-pointer appearance-none rounded-md border border-slate-300 bg-white py-1.5 pr-9 pl-3 focus-visible:outline-teal-700"
              aria-label="Statement units"
              value={unit}
              onChange={(event) => setUnit(Number(event.target.value))}
            >
              <option value={1}>Pounds</option>
              <option value={1e6}>£ million</option>
              <option value={1e9}>£ billion</option>
            </select>
            <ChevronDown
              aria-hidden
              size={16}
              className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-600"
            />
          </div>
          <button onClick={() => setExpanded(new Set(allOpen ? [] : groups))}>
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
          <a
            href={download}
            download={model.scope + "-" + model.by.replace("/", "-") + "-2025-26.csv"}
            className="inline-flex items-center gap-1.5 text-teal-800 hover:underline"
          >
            <Download size={16} />
            Download CSV
          </a>
        </div>
      </div>
      <div className="md:mx-8 xl:mx-20">
        <table aria-labelledby="statement" className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 bg-white text-xs text-slate-500">
            <tr className="border-y border-slate-200">
              <th scope="col" className="py-3">
                Account
              </th>
              {["Detail", "Subtotal", "Total"].map((label) => (
                <th
                  key={label}
                  scope="col"
                  className={`w-[18%] text-right whitespace-nowrap ${label === "Total" ? "" : "hidden lg:table-cell"}`}
                >
                  <span className="hidden lg:inline">{label} · </span>
                  {unit === 1 ? "£" : unit === 1e6 ? "£m" : "£bn"}
                </th>
              ))}
            </tr>
          </thead>
          {sections.map(({ name, roots, amount: value }) => (
            <tbody key={name}>
              <tr>
                <th
                  scope="rowgroup"
                  colSpan={4}
                  className="pt-8 pb-3 text-xl font-semibold tracking-tight"
                >
                  {name}
                </th>
              </tr>
              {rows(roots)}
              <tr className="font-bold text-teal-900">
                <th scope="row" className="py-4">
                  Total {name.toLowerCase()}
                </th>
                {figures(value, 0, 0, true)}
              </tr>
            </tbody>
          ))}
          <tfoot className="font-bold text-teal-900">
            <tr>
              <th scope="row" className="py-6 text-lg">
                {borrowing.name}
                <span className="block text-xs font-normal text-slate-500">
                  Expenditure less receipts{" "}
                  {borrowing.cell && (
                    <a className="text-teal-800 hover:underline" href={sourceUrl(borrowing.cell)}>
                      {borrowing.id} · {borrowing.cell}
                    </a>
                  )}
                </span>
              </th>
              {figures(borrowing.value, 0, undefined, true)}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
