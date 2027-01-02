import { ChevronRight } from "lucide-react";
import { Fragment, useMemo, useState } from "react";

import { type Item } from "./accounts";
import type { Diagram } from "./diagram";
import { Dropdown } from "./Dropdown";
import { evidence } from "./evidence";
import { sourceUrl } from "./source";
import { statementCsv, statementName } from "./statementCsv";
import { DownloadLink } from "./Viewer";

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
    if (value !== 0 && Number(digits.replace(/,/g, "")) === 0) {
      const smallest = unit === 1 ? "1" : "0.001";
      return value < 0 ? ">−" + smallest : "<" + smallest;
    }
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
          className={active ? "text-right align-top whitespace-nowrap" : "hidden lg:table-cell"}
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
      const indent = { paddingLeft: "min(" + depth + "em, 8vw)" };
      return (
        <Fragment key={item.id}>
          <tr className="hover:bg-slate-50">
            {/* Zero max-width makes an auto-laid-out leaf column shrink instead of following nowrap text. */}
            <th
              scope="row"
              colSpan={open ? 4 : 1}
              className={`${item.children.length ? "" : "max-w-0"} font-normal`}
              style={indent}
            >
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
                <div className="flex min-w-0 flex-col gap-0.5 py-1.5 pr-2 pl-7 lg:flex-row lg:items-baseline lg:gap-2">
                  <span className="min-w-0 lg:truncate" title={statementName(item)}>
                    {statementName(item)}
                  </span>
                  {!item.cell &&
                    references.get(item.id)?.map((link) => (
                      <a
                        href={link.url}
                        key={link.url}
                        title={link.label}
                        aria-label={
                          link.shortLabel && link.shortLabel !== link.label ? link.label : undefined
                        }
                        className="shrink-0 text-xs whitespace-nowrap text-teal-800 underline"
                      >
                        {link.shortLabel ?? link.label}
                      </a>
                    ))}
                  {item.cell && (
                    <a
                      href={sourceUrl(item.cell)}
                      title={item.sourceLabel}
                      className="shrink-0 text-xs whitespace-nowrap text-teal-800 hover:underline"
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
    <section
      aria-labelledby="statement"
      className="statement pt-5 pb-8 lg:mt-16 lg:border-t lg:border-slate-200 lg:pt-10"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h2 id="statement" className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Financial statement
        </h2>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Dropdown
            ariaLabel="Statement units"
            value={String(unit)}
            onValueChange={(next) => setUnit(Number(next))}
            options={[
              { value: "1", label: "Pounds" },
              { value: "1000000", label: "£ million" },
              { value: "1000000000", label: "£ billion" },
            ]}
          />
          <button onClick={() => setExpanded(new Set(allOpen ? [] : groups))}>
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
          <DownloadLink
            href={download}
            filename={model.scope + "-" + model.by.replace("/", "-") + "-2025-26.csv"}
          >
            Download CSV
          </DownloadLink>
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
                  className={`w-24 text-right whitespace-nowrap ${label === "Total" ? "" : "hidden lg:table-cell"}`}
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
