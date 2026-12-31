import { csvParse } from "d3-dsv";
declare const __ONS_CSV__: string;
const rows = csvParse(__ONS_CSV__);
export const accounts = rows.filter((r) => ["receipts", "borrowing", "spending"].includes(r.flow));
export type Item = {
  id: string;
  name: string;
  description: string;
  value: number;
  children: Item[];
  cell?: string;
};
function line(id: string, name: string): Item {
  const row = accounts.find((r) => r.series === id);
  if (!row || !row.amount_gbp || !Number.isSafeInteger(Number(row.amount_gbp)))
    throw new Error("Invalid ONS series " + id);
  return {
    id,
    name,
    description: row.label,
    value: Number(row.amount_gbp),
    cell: row.source_cell,
    children: [],
  };
}
export const sum = (items: Item[]) => items.reduce((s, n) => s + n.value, 0);
function group(name: string, children: Item[], description: string): Item {
  return { id: name, name, children, description, value: sum(children) };
}
export const left = [
  group(
    "Income & wealth",
    [
      group(
        "Personal taxes",
        [
          line("LISB", "Self assessment"),
          line("MS62", "Capital gains tax"),
          line("MS6W", "PAYE"),
          line("MF6X", "Other income tax"),
        ],
        "Includes PAYE, self assessment, capital gains and the signed other income tax line.",
      ),
      group(
        "Business taxes",
        [
          line("CPRN", "Corporation tax"),
          line("ACCJ", "Petroleum tax"),
          line("MF6Z", "Misc. business tax"),
        ],
        "Corporation tax and other business taxes, including petroleum revenue tax.",
      ),
    ],
    "Taxes on personal and business income, gains and wealth.",
  ),
  group(
    "Production taxes",
    [
      line("NZGF", "VAT"),
      group(
        "Product duties",
        [line("MF6V", "Alcohol"), line("GTAO", "Tobacco"), line("CUDG", "Fuel duty")],
        "Alcohol, tobacco and fuel duties.",
      ),
      line("CUKY", "Business rates"),
      group(
        "Stamp duties",
        [line("BKST", "Share stamp duty"), line("MM9F", "Land stamp duty")],
        "Duties on shares and land transactions.",
      ),
      line("EKED", "Business vehicles"),
      line("FV2H", "Customs duties"),
      line("MF6W", "Other production"),
    ],
    "VAT, duties, business rates and other taxes on production.",
  ),
  group(
    "Contrib. & receipts",
    [
      line("AIIH", "Social contributions"),
      line("LIQP", "Interest & dividends"),
      group(
        "Other receipts",
        [
          line("NRLN", "Operating surplus"),
          line("NMCK", "Rent"),
          line("MF75", "Other receipts (n.e.c.)"),
        ],
        "Includes imputed operating surplus, rent and remaining receipts.",
      ),
    ],
    "Compulsory social contributions, investment income and other receipts.",
  ),
  group(
    "Other taxes",
    [
      line("DH7A", "TV licence"),
      line("CDDZ", "Household vehicles"),
      line("KIH3", "Bank levy"),
      line("MF72", "Other taxes (n.e.c.)"),
    ],
    "Includes the TV licence, household vehicle duty and bank levy.",
  ),
  line("-NMFJ", "Net borrowing"),
];
export const right = [
  group(
    "Goods & services",
    [
      line("NMBG", "Staff costs"),
      line("-MUT5", "Output offset"),
      line("MF76", "Purchases"),
      line("NSRN", "Depreciation"),
    ],
    "Staff, purchases and depreciation, less the adjustment for output.",
  ),
  group(
    "Net social benefits",
    [
      line("QYRJ", "NI fund benefits"),
      line("NZGO", "Social assistance"),
      group(
        "Service pensions",
        [line("MF77", "Pension payments"), line("-MF6Q", "Contributions")],
        "Public service pension payments less contributions. This excludes the State Pension.",
      ),
    ],
    "National Insurance fund benefits, social assistance and public service pensions net of contributions.",
  ),
  group(
    "Transfers & grants",
    [
      group(
        "International",
        [
          line("M9LH", "EU contributions"),
          line("NMDZ", "Paid abroad"),
          line("-NMDL", "From abroad"),
        ],
        "EU budget contributions and net current transfers abroad.",
      ),
      line("QYJR", "Local government"),
      line("NMFC", "Other grants"),
    ],
    "Current transfers to local government, overseas transfers and other grants.",
  ),
  group(
    "Gross investment",
    [
      line("MS5Z", "Capital formation"),
      group(
        "Transfers in",
        [
          line("-NMGL", "From local govt"),
          line("-MM9G", "From public corps"),
          line("-ANNN", "From private sector"),
        ],
        "Capital transfers received reduce net spending.",
      ),
      group(
        "Transfers out",
        [
          line("MF78", "To local govt"),
          line("MF79", "To public corps"),
          line("ANNI", "To private sector"),
          line("MF7A", "To BoE APF fund"),
        ],
        "Capital grants and transfers to other sectors, including the Asset Purchase Facility fund.",
      ),
    ],
    "Gross capital formation plus outward capital transfers less transfers received.",
  ),
  group(
    "Subsidies & interest",
    [line("NMCD", "Subsidies"), line("NMFX", "Interest")],
    "Subsidies and central government interest expenditure.",
  ),
];

export const total = sum(right);
if (sum(left) !== total) throw new Error("Receipts and borrowing do not match spending");
export const receipts = sum(left.filter((n) => n.id !== "-NMFJ"));
for (const [category, amount] of Object.entries({ receipts, spending: total })) {
  if (
    amount !== Number(rows.find((r) => r.flow === "control" && r.category === category)?.amount_gbp)
  )
    throw new Error("ONS control mismatch for " + category);
}
export function paths(items: Item[], parents: Item[] = []): Item[][] {
  return items.flatMap((item) => {
    const path = [...parents, item];
    return [path, ...paths(item.children, path)];
  });
}
export const routes = paths([...left, ...right]);
export const money = (n: number) =>
  n === 0
    ? "£0"
    : (n < 0 ? "−" : "") +
      "£" +
      (Math.abs(n) / (Math.abs(n) < 1e9 ? 1e6 : 1e9)).toLocaleString("en-GB", {
        maximumFractionDigits: 3,
      }) +
      (Math.abs(n) < 1e9 ? "m" : "bn");
