import { useState } from "react";

import { numberMillions } from "../format";
import { oscarLink, sheetLink } from "../library";
import history from "./service-history.json";

const fields = ["Year", "OSCAR", "Regional", "Gap", "Adjustment", "Unresolved"];
const years = [...new Set(history.map((row) => row.year))].sort();

export function ServiceHistory() {
  const [year, setYear] = useState("");
  const visible = history.filter((row) => !year || row.year === year);
  return (
    <div>
      <p className="mb-3 text-sm">
        From 2021–22 to 2025–26, we compare current spending in OSCAR with Treasury’s regional
        figures for the same organisation and subfunction. All amounts are in millions of pounds.
      </p>
      <p className="text-sm">
        The gap is the OSCAR amount minus the regional figure. Adding the signed adjustment gives
        the unresolved difference. These tests leave the Explorer totals unchanged.
      </p>
      <label className="my-4 flex items-center gap-4 text-sm">
        Financial year
        <select
          className="min-h-11 rounded-md border border-slate-300 px-3 text-base"
          value={year}
          onChange={(e) => setYear(e.target.value)}
        >
          <option value="">All years</option>
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </label>
      {(["ESC066", "HOF034"] as const).map((org) => (
        <details key={org} className="my-3 rounded-lg border border-slate-300 p-4 text-sm">
          <summary className="cursor-pointer font-semibold">
            {org === "ESC066"
              ? "Electricity Settlements Company · recurring adjustment"
              : "Home Office · year-specific adjustments"}
          </summary>
          <p className="my-3">
            {org === "ESC066"
              ? "For energy (SUB040300), remove net purchases from the other goods and services purchase account in programme X066A099. The match recurs across five years. Treasury has not confirmed the reason."
              : "For immigration and citizenship (SUB030101), test selected immigration receipts from X034A149. The matching income codes change by year. In 2025–26 only row 29204 matches. These retrospective matches do not establish a general rule."}
          </p>
          <div className="overflow-auto">
            <table className="comparison w-full text-right whitespace-nowrap tabular-nums">
              <thead>
                <tr>
                  {fields.map((title) => (
                    <th className="p-1 first:text-left" key={title}>
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible
                  .filter((item) => item.org === org)
                  .map((item) => {
                    const gap = item.oscar - item.cra;
                    const adjustment = item.entries.reduce((sum, entry) => sum + entry.amount, 0);
                    return (
                      <tr className="border-t border-slate-200" key={item.year}>
                        <th className="p-1 text-left">{item.year}</th>
                        {[item.oscar, item.cra, gap, adjustment, gap + adjustment].map(
                          (value, i) => (
                            <td
                              data-label={fields[i + 1]}
                              className="p-1 last:font-semibold"
                              key={i}
                            >
                              {numberMillions(value)}
                            </td>
                          ),
                        )}
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer">Source rows and signed adjustments</summary>
            {visible
              .filter((item) => item.org === org)
              .map((item) => (
                <p key={item.year} className="my-2">
                  <a
                    className="underline"
                    href={
                      oscarLink(item.year) +
                      "?org=" +
                      org +
                      "&sub=" +
                      (org === "ESC066" ? "SUB040300" : "SUB030101")
                    }
                  >
                    OSCAR {item.year}
                  </a>{" "}
                  ·{" "}
                  <a
                    className="underline"
                    href={
                      sheetLink("cra") +
                      "?org=" +
                      org +
                      "&sub=" +
                      (org === "ESC066" ? "SUB040300" : "SUB030101")
                    }
                  >
                    Regional rows
                  </a>
                  {item.entries.map((entry) => (
                    <a
                      className="ml-3 underline"
                      key={entry.row}
                      href={oscarLink(item.year, entry.row)}
                    >
                      Row {entry.row} ({entry.esa}) {numberMillions(entry.amount)}
                    </a>
                  ))}
                  {!item.entries.length && " · No adjustment"}
                </p>
              ))}
            <a className="underline" href={sheetLink("cra")}>
              Regional database · November 2026
            </a>
          </details>
        </details>
      ))}
    </div>
  );
}
