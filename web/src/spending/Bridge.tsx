import { useState } from "react";

import { rows } from "../accounts";
import { Dropdown } from "../Dropdown";
import { exactPounds, money } from "../format";
import { sheetLink } from "../library";
import { workbookUrl } from "../source";
import bridge from "./bridge.json";
import { capitalControl, capitalScenario, comparisonBase } from "./capital";
import capital from "./capital.json";
import { editions, publishedOn } from "./editions";
import { reconcile } from "./model";

const fields = ["Category / ONS series", "OSCAR", "Table 8 adjustment", "ONS", "Remaining gap"];
const display = (n: number) => (Math.abs(n) < 1e6 ? exactPounds(n) : money(n));
function novemberRef(cell: string, component?: string) {
  return "Table_8_" + cell.slice(1, 4) + "!" + (component ?? cell.slice(5));
}
export function Bridge() {
  const [edition, setEdition] = useState<"earlier" | "control">("earlier");
  const [excludeWelsh, setExcludeWelsh] = useState(false);
  const [excludeScottish, setExcludeScottish] = useState(false);
  const excluded = { welsh: excludeWelsh, scottish: excludeScottish };
  const { capitalSteps, estimate } = capitalScenario(excluded);
  const base = (row: (typeof bridge)[number]) => comparisonBase(row, excluded);
  const earlier = edition === "earlier";
  const difference = (row: (typeof bridge)[number]) =>
    reconcile(base(row), row.adjustment, row[edition]);
  const absolute = bridge.reduce((total, row) => total + Math.abs(difference(row)), 0);

  return (
    <div className="text-sm">
      <p>
        We compare seven categories of central government spending in departmental accounts (OSCAR)
        with ONS national accounts. They cover part of central government spending, and the two
        sources may include different activities.
      </p>
      <p className="mt-2">
        The remaining gap is the ONS figure minus OSCAR and Treasury’s Table 8 adjustment. Treasury
        rounds each adjustment to the nearest £100m, so a small gap may come from rounding. Rounding
        alone cannot confirm a match, and the adjustments cannot be assigned to individual
        functions.
      </p>

      <div className="my-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          ONS edition
          <Dropdown
            ariaLabel="ONS edition"
            value={edition}
            onValueChange={(next) => setEdition(next === "earlier" ? "earlier" : "control")}
            options={[
              {
                value: "earlier",
                label: publishedOn(editions.ons_september) + " · Treasury baseline",
              },
              { value: "control", label: publishedOn(editions.ons) + " · Later estimate" },
            ]}
          />
        </div>
        <a href={earlier ? sheetLink("ons_september") : workbookUrl}>Open ONS workbook</a>
      </div>
      <p className="text-slate-600">
        The September edition matches Treasury’s national total. The November edition is the later
        ONS estimate used for headline spending in the Explorer. Switching only changes the
        comparison below.
      </p>

      <div className="mt-4 overflow-auto">
        <table className="comparison w-full text-right text-sm tabular-nums">
          <thead>
            <tr>
              {fields.map((x) => (
                <th className="p-2 first:text-left" key={x}>
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bridge.map((r) => (
              <tr className="border-t border-slate-200" key={r.label}>
                <td className="p-2 text-left">
                  {r.label}
                  <div className="text-xs text-slate-500">
                    {r.series.map((series) => {
                      const ref = rows.find(
                        (line) => line.series === series && line.flow === "spending",
                      )?.source_cell;
                      return (
                        <a
                          className="mr-2 underline"
                          key={series}
                          href={sheetLink(earlier ? "ons_september" : "ons", ref)}
                        >
                          {series}
                        </a>
                      );
                    })}
                  </div>
                </td>
                {[base(r), r.adjustment, r[edition], difference(r)].map((v, i) => (
                  <td
                    data-label={fields[i + 1]}
                    key={i}
                    className="p-2 whitespace-nowrap last:font-semibold"
                    title={exactPounds(v)}
                  >
                    {i === 0 ? (
                      <a
                        className="underline"
                        href={
                          sheetLink("oscar") +
                          "?group=" +
                          r.series[0] +
                          (excludeWelsh && r.welshSubmitted ? "&welsh=1" : "") +
                          (excludeScottish && r.scottishProvision ? "&scottish=1" : "")
                        }
                      >
                        {display(v)}
                      </a>
                    ) : i === 1 ? (
                      <a className="underline" href={sheetLink("november", novemberRef(r.cell))}>
                        {display(v)}
                      </a>
                    ) : (
                      display(v)
                    )}
                    {i === 1 && (
                      <details className="text-xs">
                        <summary className="cursor-pointer py-1 text-teal-700">{r.cell}</summary>
                        <dl className="w-56 max-w-full space-y-2 py-2 text-left whitespace-normal">
                          {r.components.map((component) => (
                            <div key={component.cell} className="flex justify-between gap-3">
                              <dt>
                                <a
                                  href={sheetLink("november", novemberRef(r.cell, component.cell))}
                                >
                                  {component.cell} · {component.label}
                                </a>
                              </dt>
                              <dd className="whitespace-nowrap">{display(component.amount)}</dd>
                            </div>
                          ))}
                        </dl>
                      </details>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3" aria-live="polite">
        Combined size of gaps, ignoring direction:{" "}
        <strong title={exactPounds(absolute)}>{display(absolute)}</strong>
      </p>

      <details className="my-4 rounded-lg border border-slate-300 p-4">
        <summary className="cursor-pointer font-semibold">Sensitivity scenarios</summary>
        <p className="my-3">
          These tests affect only the comparison and estimate below. Welsh submissions improve the
          match to spending by service but worsen the match to budget totals. Scotland’s confirmed
          building purchase has no direct match under unallocated spending in Treasury’s regional
          data. Table 8 adjustments stay fixed.
        </p>
        <label className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={excludeWelsh}
            onChange={(event) => setExcludeWelsh(event.target.checked)}
          />
          Exclude Welsh submitted final outturn
        </label>
        <label className="mt-2 flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={excludeScottish}
            onChange={(event) => setExcludeScottish(event.target.checked)}
          />
          Exclude Scottish capital provision (X075A523)
        </label>
      </details>

      <details className="my-4 rounded-lg border border-slate-300 p-4">
        <summary className="cursor-pointer font-semibold">Capital formation method</summary>
        <p className="my-3">
          Capital formation uses capital budgets only. Table 8(c) F33 already includes a disposal
          adjustment, so the {display(capital.disposals)} of resource entries is excluded. Before
          exclusions, the mapped OSCAR base includes {display(capital.inventories)} of inventories
          and {display(capital.valuables)} of valuables identified by ESA codes P52 and P53. Table
          8(c) F10 removes {display(Math.abs(capital.publishedRemoval))} for budget inventories and
          valuables,{" "}
          {display(Math.abs(capital.publishedRemoval) - (capital.inventories + capital.valuables))}{" "}
          more than the {display(capital.inventories + capital.valuables)} mapped here.
        </p>
      </details>

      <details className="my-4 rounded-lg border border-slate-300 p-4">
        <summary className="cursor-pointer font-semibold">
          Estimated capital formation coverage
        </summary>
        <p className="my-3">
          This estimate uses the later ONS figures published on {publishedOn(editions.ons)}. It
          assumes all missing capital spending on defence operations and intelligence qualifies as
          capital formation, then replaces the mapped budget inventories and valuables with ONS
          ANMY. The budgets do not confirm this assumption, and the estimate does not change the
          table or Explorer.
        </p>
        <dl className="divide-y divide-slate-200 tabular-nums">
          {capitalSteps.map((step) => (
            <div className="flex justify-between gap-3 py-2" key={step.name}>
              <dt>
                {"url" in step ? (
                  <a className="underline" href={step.url}>
                    {step.name}
                  </a>
                ) : (
                  step.name
                )}
              </dt>
              <dd>{exactPounds(step.amount)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3 py-2 font-semibold">
            <dt>Estimated capital formation</dt>
            <dd>{exactPounds(estimate)}</dd>
          </div>
          <div className="flex justify-between gap-3 py-2">
            <dt>ONS · MS5Z</dt>
            <dd>{exactPounds(capitalControl)}</dd>
          </div>
          <div className="flex justify-between gap-3 py-2 font-semibold">
            <dt>ONS less estimate</dt>
            <dd>{exactPounds(capitalControl - estimate)}</dd>
          </div>
        </dl>
        <p className="mt-2">
          Treasury rounds Table 8(c) F10 and F33 to £100m, but F10 exceeds the mapped inventories
          and valuables by{" "}
          {display(Math.abs(capital.publishedRemoval) - (capital.inventories + capital.valuables))},
          so the estimate removes the mapped amount instead of applying F10. Exact arithmetic here
          does not imply precision in the underlying estimates.
        </p>
      </details>

      <a className="text-teal-700 underline" href={sheetLink("november", "Table_8_(b)")}>
        Treasury budget tables · {publishedOn(editions.november)}
      </a>
    </div>
  );
}
