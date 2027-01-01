import { money, receipts, rows, total } from "./accounts";
import { published, sourceUrl, workbookUrl } from "./source";
import { Bridge } from "./spending/Bridge";
import { ServiceHistory } from "./spending/ServiceHistory";
import metadata from "./workbook-data/metadata.json";

function seriesLink(flow: "control" | "borrowing" | "spending", series: string) {
  const cell = rows.find((row) => row.flow === flow && row.series === series)?.source_cell;
  if (!cell) {
    throw new Error("Missing source for " + series);
  }
  return sourceUrl(cell);
}

export function Methodology() {
  const borrowing = total - receipts;
  const share = receipts / total;
  return (
    <article className="methodology mx-auto my-10 max-w-[68ch] leading-7">
      <h1 className="mb-4 text-3xl font-semibold tracking-tight">Methodology</h1>
      <p>
        The public sector view excludes public sector banks. It combines central and local receipts
        with implied receipts for public corporations, funded pension schemes and the Bank of
        England. For these three sectors we subtract borrowing from expenditure.
      </p>
      <p>
        Function, geography, department and current or capital spending use{" "}
        <a href="https://www.gov.uk/government/statistics/country-and-regional-analysis-2026">
          Treasury CRA
        </a>
        . Economic categories use{" "}
        <a href="https://www.gov.uk/government/statistics/public-spending-statistics-release-november-2026">
          November Table 10
        </a>
        . Each has its own accounting adjustments. Both reach £1,365.598bn before the £2.601bn
        difference to the later ONS total. The sector view uses ONS directly.
      </p>
      <p>
        Local government contributes £85.742bn after consolidation. The{" "}
        <a href={sourceUrl("PSA6H_3!C63")}>separate local account</a> shows £264.980bn of
        expenditure against £249.007bn of revenue. Both presentations give £15.973bn of net
        borrowing. Central government includes grants to councils but excludes councils’ own
        spending.
      </p>

      <h2>How did central government fund spending?</h2>
      <p>
        To the nearest pound, for every £100 spent, receipts covered £{Math.round(share * 100)} and
        borrowing covered the remaining £{100 - Math.round(share * 100)}.
      </p>
      <figure className="my-6 rounded-xl bg-slate-50 p-4 text-sm sm:p-6">
        <div className="flex justify-between gap-2 font-medium">
          <a href={seriesLink("control", "ANBV")} className="text-funding">
            Receipts <strong className="block text-base sm:text-xl">{money(receipts)}</strong>
          </a>
          <a href={seriesLink("borrowing", "-NMFJ")} className="text-right text-borrowing">
            Borrowing <strong className="block text-base sm:text-xl">{money(borrowing)}</strong>
          </a>
        </div>
        <div aria-hidden="true" className="mt-3 flex h-6 overflow-hidden rounded bg-flow-borrowing">
          <div className="bg-funding" style={{ width: share * 100 + "%" }} />
        </div>
        <div aria-hidden="true" className="my-3 h-6 rounded bg-spending" />
        <a
          href={seriesLink("control", "DU3N")}
          className="flex flex-wrap justify-between gap-2 font-medium text-spending"
        >
          Total spending <strong className="text-base sm:text-xl">{money(total)}</strong>
        </a>
        <figcaption className="mt-4 text-slate-600">
          Receipts + net borrowing = total spending. Select a figure to see its workbook cell.
        </figcaption>
      </figure>

      <h2>How do the figures add up?</h2>
      <p>
        We add each entry once and keep its sign. For example,
        <a href={seriesLink("spending", "-MF6Q")}> public service pension contributions</a> reduce
        the cost of paying benefits. Each group already includes its deductions.
      </p>
      <p>
        We check receipts and spending against the published totals and verify that borrowing covers
        the difference. The checks use whole pounds before display formatting.
      </p>

      <Bridge />
      <ServiceHistory />
      <p>
        Read the signed figures for exact amounts. The diagram gives small flows a minimum visible
        width and fits each split to its net parent. Deductions can make the positive components
        larger than the parent. A connection through the centre does not earmark a tax for a
        particular service.
      </p>
      <h2>Where do the figures come from?</h2>
      <p>
        The Office for National Statistics (ONS) published the{" "}
        <a href={workbookUrl}>source workbook</a> on {published} with its{" "}
        <a href={metadata.bulletin}>Public sector finances bulletin</a>. Later releases may revise
        these figures.
      </p>

      <h2>How can I reproduce the figures?</h2>
      <p>
        Follow the{" "}
        <a href="https://github.com/Light2Dark/uk-public-finances#build-the-datasets">
          repository setup instructions
        </a>{" "}
        and run{" "}
        <code className="rounded bg-slate-100 px-1.5 py-1 text-sm whitespace-nowrap">
          uv run finances run
        </code>
        . The{" "}
        <a href="https://github.com/Light2Dark/uk-public-finances/blob/HEAD/docs/methodology.md">
          technical methodology
        </a>{" "}
        explains source versions, rounding and checks across datasets.
      </p>
    </article>
  );
}
