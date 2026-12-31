export type Sheet = {
  rows: (number | string | null)[][];
  formats: Record<string, string>;
};
export type Index = Record<string, Record<string, string>>;

export const index =
  Object.values(
    import.meta.glob<Index>("./workbook-data/index.json", { eager: true, import: "default" }),
  )[0] ?? {};
export const loaders = import.meta.glob<Sheet>(
  ["./workbook-data/*.json", "!./workbook-data/index.json", "!./workbook-data/metadata.json"],
  {
    import: "default",
  },
);
export const sheets = Object.keys(index);

const integer = new Intl.NumberFormat("en-GB");
const decimal = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const plainDecimal = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  useGrouping: false,
});

export function displayNumber(value: number, format = "#,##0") {
  switch (format) {
    case "#,##0":
      return integer.format(value);
    case "#,##0.0":
      return decimal.format(value);
    case "0.0":
      return plainDecimal.format(value);
    default:
      return String(value);
  }
}

export function search(index: Index, query: string) {
  const exact = [];
  const partial = [];
  if (query) {
    for (const [sheet, labels] of Object.entries(index)) {
      for (const [cell, label] of Object.entries(labels)) {
        const ref = sheet + "!" + cell;
        if (
          label.toLowerCase() === query ||
          label.toLowerCase() === "-" + query ||
          ref.toLowerCase() === query
        ) {
          exact.push({ ref, label });
        } else if ((ref + " " + label).toLowerCase().includes(query)) {
          partial.push({ ref, label });
        }
      }
    }
  }
  return [...exact, ...partial];
}
