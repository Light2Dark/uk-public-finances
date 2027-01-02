import { line, type Item } from "../accounts";
import { programmeItem } from "../programmes";
import { editions, publishedOn } from "./editions";
import { decode } from "./model";
import raw from "./services.txt?raw";

export const services = decode(raw);
export const craSource =
  "HM Treasury · Country and Regional Analysis · " + publishedOn(editions.cra);

export function branches(dimensions: string[], data = services, prefix = "cra") {
  const fields = dimensions.map((name) => {
    const index = data.fields.indexOf(name);
    if (index < 0) {
      throw Error("Unknown source classification field: " + name);
    }
    return index;
  });
  function branch(records: number[][], depth: number, parent: string): Item[] {
    const axis = fields[depth];
    if (axis === undefined) {
      return [];
    }
    const buckets = new Map<number, number[][]>();
    for (const row of records) {
      const code = row[axis];
      if (code === undefined) {
        throw Error("Unknown CRA dimension");
      }
      const bucket = buckets.get(code) ?? [];
      bucket.push(row);
      buckets.set(code, bucket);
    }
    return [...buckets]
      .map(([code, records]) => {
        const id = parent + "." + code;
        const label = data.labels[axis]?.[code] ?? "Unknown";
        const name =
          dimensions[depth] === "Country" || dimensions[depth] === "Region"
            ? label
                .replace(/^ENGLAND_/, "")
                .toLowerCase()
                .replace(/\b[a-z]+/g, (word) =>
                  word === "uk"
                    ? "UK"
                    : word === "and" || word === "the"
                      ? word
                      : word.charAt(0).toUpperCase() + word.slice(1),
                )
            : label === "TES_CUR"
              ? "Current"
              : label === "TES_CAP"
                ? "Capital"
                : label.replace(/^\d+(?:\.\d+)*\.?\s+/, "");
        const amount = records.reduce((n, r) => n + (r.at(-1) ?? 0), 0);
        const item = line(
          id,
          name,
          amount,
          label === "TES_CUR"
            ? "Day-to-day spending, such as paying staff, buying supplies and carrying out routine repairs."
            : label === "TES_CAP"
              ? "Investment in long-lasting assets, such as building schools, buying hospital equipment or upgrading roads."
              : "",
          craSource,
          branch(records, depth + 1, id),
        );
        const field = dimensions[depth] ?? "";
        const children =
          field === "Country" && item.children.length === 1 && item.children[0]?.name === name
            ? item.children[0].children
            : item.children;
        return {
          ...(field === "Programme" ? programmeItem(item, label) : item),
          children,
          dimension: { field, label },
        };
      })
      .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  }
  return branch(data.rows, 0, prefix);
}
