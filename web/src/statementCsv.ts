import { csvFormatRows } from "d3-dsv";

import type { Item } from "./accounts";
import type { Diagram } from "./diagram";
import { evidence } from "./evidence";

export function statementName(item: Item) {
  return item.name === "Contrib. & receipts" ? "Contribution & receipts" : item.name;
}

export function statementCsv(model: Diagram) {
  return csvFormatRows([
    [
      "Scope",
      "Spending by",
      "Flow",
      "Account path",
      "ONS series",
      "Programme code",
      "Source or cell",
      "Amount (GBP)",
      "Calculation",
      "Source links",
    ],
    ...model.routes
      .filter(({ item }) => !item.children.length)
      .map(({ item, ancestors }) => {
        const proof = evidence({ item, ancestors });
        return [
          model.scope,
          model.by,
          item === model.borrowing
            ? "Borrowing"
            : model.left.includes(ancestors[0] ?? item)
              ? "Receipts"
              : "Expenditure",
          [...ancestors, item].map(statementName).join(" / "),
          item.cell ? item.id : "",
          item.programmeCode ?? "",
          item.cell ?? item.source ?? "",
          String(item.value),
          proof.method,
          proof.links
            .map((link) =>
              typeof location === "undefined" ? link.url : new URL(link.url, location.href).href,
            )
            .join(" | "),
        ];
      }),
  ]);
}
