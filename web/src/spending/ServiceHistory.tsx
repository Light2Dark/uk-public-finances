import { useState } from "react";

import { Dropdown } from "../Dropdown";
import { numberMillions } from "../format";
import { oscarLink, sheetLink } from "../library";
import history from "./service-history.json";

const fields = ["Year", "OSCAR", "Regional", "Gap", "Adjustment", "Unresolved"];
const years = [...new Set(history.map((row) => row.year))].sort();
const comparisons = {
  ESC066: {
    title: "Electricity Settlements Company · recurring adjustment",
    description:
      "For energy (SUB040300), remove net purchases from the other goods and services purchase account in programme X066A099. The match recurs across five years. Treasury has not confirmed the reason.",
    subfunction: "SUB040300",
  },
  HOF034: {
    title: "Home Office · year-specific adjustments",
    description:
      "For immigration and citizenship (SUB030101), test selected immigration receipts from X034A149. The matching income codes change by year. In 2025–26 only row 29204 matches. These retrospective matches do not establish a general rule.",
    subfunction: "SUB030101",
  },
} as const;

export function ServiceHistory() {
  const [year, setYear] = useState("all");
  const visible = history.filter((row) => year === "all" || row.year === year);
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
      <div className="my-4 flex items-center gap-4 text-sm">
        <label htmlFor="service-history-year">Financial year</label>
        <Dropdown
          id="service-history-year"
          value={year}
          onValueChange={setYear}
          options={[
            { value: "all", label: "All years" },
            ...years.map((y) => ({ value: y, label: y })),
          ]}
        />
      </div>
      {Object.entries(comparisons).map(([org, { title, description, subfunction }]) => {
        const items = visible.filter((item) => item.org === org);
        const query = "?org=" + org + "&sub=" + subfunction;
        return (
          <details key={org} className="my-3 rounded-lg border border-slate-300 p-4 text-sm">
            <summary className="cursor-pointer font-semibold">{title}</summary>
            <p className="my-3">{description}</p>
            <div className="overflow-auto">
              <table className="comparison w-full text-right whitespace-nowrap tabular-nums">
                <thead>
                  <tr>
                    {fields.map((label) => (
                      <th className="p-1 first:text-left" key={label}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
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
              {items.map((item) => (
                <p key={item.year} className="my-2">
                  <a className="underline" href={oscarLink(item.year) + query}>
                    OSCAR {item.year}
                  </a>{" "}
                  ·{" "}
                  <a className="underline" href={sheetLink("cra") + query}>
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
        );
      })}
    </div>
  );
}
