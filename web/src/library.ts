import { workbookUrl, sourceUrl } from "./source";
import library from "./workbook-data/library.json";
import metadata from "./workbook-data/metadata.json";

export type Dataset = keyof typeof library;
const archive = import.meta.glob<string>("../../sources/archive/*.xlsx", {
  eager: true,
  query: "?url",
  import: "default",
});
const gov = "https://www.gov.uk/government/";
const stats = gov + "statistics/";
const ons = "https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance/";
const pesa = stats + "public-expenditure-statistical-analyses-2026";
const cra = stats + "country-and-regional-analysis-2026";
const pss = stats + "public-spending-statistics-release-november-2026";
const treasury = "HM Treasury";
const office = "Office for National Statistics";
const archivedEntry = archive["../../sources/archive/" + metadata.archive];
if (!archivedEntry) {
  throw Error("Missing archived ONS workbook");
}
const archived: string = archivedEntry;
function oscar(year: string): [string, string, string, string] {
  return [
    treasury,
    "OSCAR · " + year,
    "Departmental outturn records and economic classifications.",
    gov + "publications/oscar-annual-release-november-2026",
  ];
}
const catalogue: Record<Dataset, [string, string, string, string]> = {
  ons: [
    office,
    "Public sector finances · November 2026",
    "Headline receipts, borrowing and spending by sector.",
    metadata.bulletin,
  ],
  ons_september: [
    office,
    "Public sector finances · September 2026",
    "Earlier estimates matching Treasury’s spending total.",
    ons + "bulletins/publicsectorfinances/september2026",
  ],
  capital: [
    office,
    "Public sector finances time series",
    "Quarterly capital formation, inventories and valuables (£m).",
    ons + "datasets/publicsectorfinances",
  ],
  cra: [
    treasury,
    "Country and Regional Analysis · Database",
    "Spending by service, department, programme and region.",
    cra,
  ],
  regions: [
    treasury,
    "Country and Regional Analysis · Chapter A",
    "Regional controls and national accounting adjustments.",
    cra,
  ],
  november: [
    treasury,
    "Public Spending Statistics · Budgets",
    "Departmental totals and Table 8 adjustments.",
    pss,
  ],
  tes: [
    treasury,
    "Public Spending Statistics · Services",
    "Spending by function and economic category.",
    pss,
  ],
  oscar: oscar("2025–26"),
  "oscar_2024-25": oscar("2024–25"),
  "oscar_2023-24": oscar("2023–24"),
  "oscar_2022-23": oscar("2022–23"),
  "oscar_2021-22": oscar("2021–22"),
  chapter1: [treasury, "PESA · Chapter 1", "Departmental budgets and managed expenditure.", pesa],
  functions: [treasury, "PESA · Chapter 5", "Public services by function and spending type.", pesa],
  annex: [treasury, "PESA · Annex E", "Departmental budget controls.", pesa],
  hmrc: [
    "HM Revenue & Customs",
    "Tax and National Insurance receipts",
    "Annual and monthly cash receipts.",
    stats + "hmrc-tax-and-nics-receipts-for-the-uk",
  ],
  dwp: [
    "Department for Work and Pensions",
    "Benefit expenditure and caseloads",
    "Benefit outturn and claimant counts.",
    stats + "benefit-expenditure-and-caseload-tables-2026",
  ],
  mod: [
    "Ministry of Defence",
    "Annual report and accounts",
    "Operations expenditure from statements 1.1 and 1.2 (£ thousands).",
    gov + "publications/ministry-of-defence-annual-report-and-accounts-2025-to-2026",
  ],
  reserve: [
    "Scottish Government",
    "Fiscal framework outturn report",
    "Provisional reserve additions from Table 19 (£).",
    "https://www.gov.scot/publications/fiscal-framework-outturn-report-2026/pages/10/",
  ],
};
export function dataset(id: Dataset) {
  const [publisher, title, description, publication] = catalogue[id];
  const record = library[id];
  const extract = record.sheets[0] === "Extract";
  const year = id.startsWith("oscar_") ? id.slice(6).replace("-", "–") : "2025–26";
  return {
    ...record,
    id,
    publisher,
    title,
    description,
    publication,
    extract,
    year,
    download: id === "ons" ? archived : record.url,
  };
}
export const datasets = Object.keys(catalogue)
  .filter((key): key is Dataset => Object.hasOwn(catalogue, key))
  .map(dataset);
export function sheetLink(id: Dataset, ref?: string) {
  if (id === "ons") {
    return ref ? sourceUrl(ref) : workbookUrl;
  }
  const [sheet, cell] = ref?.split("!") ?? [];
  const query = new URLSearchParams();
  if (sheet) {
    query.set("sheet", sheet);
  }
  if (cell) {
    query.set("cell", cell);
  }
  return "#/sources/" + id + (query.size ? "?" + query.toString() : "");
}
export function oscarLink(year: string, row?: number) {
  const source = datasets.find(
    (d) => d.id.startsWith("oscar") && d.year === year.replace("-", "–"),
  );
  return source ? sheetLink(source.id, row ? "!CL" + row : undefined) : "#/sources";
}
