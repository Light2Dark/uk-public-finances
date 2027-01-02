import { Check, Copy } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import explorerDark from "./assets/explorer-dark.png";
import explorerLight from "./assets/explorer-light.png";
import { CalculationVideo } from "./CalculationVideo";
import { diagram } from "./diagram";
import { Dropdown } from "./Dropdown";
import { craSheet, recordLink } from "./evidence";
import { money, poundsBillions, poundsMillions } from "./format";
import { sheetLink } from "./library";
import { sourceUrl } from "./source";
import { Bridge } from "./spending/Bridge";
import bridge from "./spending/bridge.json";
import controls from "./spending/controls.json";
import { editions, publishedOn } from "./spending/editions";
import { reconcile } from "./spending/model";
import { ServiceHistory } from "./spending/ServiceHistory";
import { verificationPrompt } from "./verification";
import localAccounts from "./workbook-data/PSA6H_3.json";

const local = diagram("Local government", "Economic category");
const localRow = localAccounts.rows.findIndex((row) => row[0] === "Apr 2025 to Mar 2026");
const [, revenue, expenditure, , , borrowing] = localAccounts.rows[localRow] ?? [];
if (
  typeof revenue !== "number" ||
  typeof expenditure !== "number" ||
  typeof borrowing !== "number" ||
  expenditure - revenue !== borrowing ||
  borrowing * 1e6 !== local.borrowing.value
) {
  throw Error("Local government accounts do not reconcile");
}
const gross = { revenue, expenditure, borrowing };

const model = diagram("Public sector", "Function");
const pension = model.routes.find((r) => r.item.programmeCode === "S032A044");
const revision = model.routes.find((r) => r.item.id === "revision")?.item;
const goods = bridge.find((row) => row.label === "Goods and services");
if (!pension || !revision || !goods) {
  throw Error("Missing guide examples");
}
const goodsGap = reconcile(goods.base, goods.adjustment, goods.earlier);
const goodsGapLater = reconcile(goods.base, goods.adjustment, goods.control);
const example = pension;
const change = revision;
const earlier = model.total - change.value;
const explorer =
  "#/spending?" + new URLSearchParams({ scope: model.scope, by: model.by, node: example.item.id });
const lenses = [
  ["Function", "Education", "The service the spending supports"],
  ["Department", "Department for Education", "The department responsible for the funding"],
  ["Economic category", "Staff costs", "The type of cost incurred"],
  ["Geography", "London", "Where the spending is attributed"],
  ["Spending type", "Current spending", "Day-to-day spending rather than investment"],
] as const;

function Salary() {
  const [selected, setSelected] = useState(0);
  const [, value, description] = lenses[selected] ?? lenses[0];
  return (
    <figure className="my-6 rounded-xl bg-slate-50 p-5 sm:p-7">
      <figcaption className="mb-4 text-sm font-medium">
        Classify the same salary payment in different ways
      </figcaption>
      <div className="grid gap-4 md:grid-cols-[13rem_3rem_minmax(0,1fr)] md:items-stretch md:gap-x-0">
        <div className="self-start rounded-xl border border-slate-200 bg-white p-4 md:self-center">
          <p className="text-xs font-semibold tracking-widest text-slate-500 uppercase">
            One payment
          </p>
          <strong className="mt-1 block font-brand text-lg text-spending">Teacher’s salary</strong>
          <p className="text-sm text-slate-600">A school in London</p>
        </div>
        <svg
          className="hidden h-full w-full md:block"
          viewBox="0 0 48 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {lenses.map(([name], i) => (
            <path
              key={name}
              d={`M 0 50 C 24 50 24 ${10 + i * 20} 48 ${10 + i * 20}`}
              fill="none"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              className={selected === i ? "stroke-teal-600" : "stroke-slate-300"}
            />
          ))}
        </svg>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="divide-y divide-slate-200 md:grid md:h-80 md:grid-rows-5">
            {lenses.map(([name, option], i) => (
              <button
                key={name}
                type="button"
                aria-pressed={selected === i}
                onClick={() => setSelected(i)}
                className="flex min-h-16 w-full flex-col justify-center px-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600 aria-pressed:bg-teal-50"
              >
                <span className="text-xs text-slate-500">{name}</span>
                <span className="text-sm font-semibold aria-pressed:text-teal-800">{option}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div aria-live="polite" className="mt-4 border-t border-slate-200 pt-4 text-sm">
        <p className="text-slate-600">
          <strong className="font-medium text-slate-800">{value}</strong> — {description}
        </p>
      </div>
    </figure>
  );
}

function VerifyPrompt() {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const prompt = verificationPrompt(location.origin);
  const promptField = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const field = promptField.current;
    if (!field) {
      return;
    }
    let width = 0;
    const resize = () => {
      const current = field.clientWidth;
      if (!current) {
        return;
      }
      width = current;
      field.style.height = "auto";
      field.style.height = field.scrollHeight + field.offsetHeight - field.clientHeight + "px";
    };
    resize();
    const observer = new ResizeObserver(() => {
      if (field.clientWidth && field.clientWidth !== width) {
        resize();
      }
    });
    observer.observe(field);
    return () => observer.disconnect();
  }, [prompt]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div className="mt-6 rounded-xl bg-slate-50 p-5 max-[350px]:p-3 sm:p-7">
      <h3 className="mb-3 text-sm font-semibold tracking-normal text-slate-800 normal-case">
        Verify with your AI
      </h3>
      <div className="relative">
        <textarea
          ref={promptField}
          readOnly
          aria-label="Verification prompt"
          spellCheck={false}
          rows={8}
          value={prompt}
          className="block w-full resize-none overflow-hidden rounded-lg border border-slate-200 bg-white p-4 pr-12 font-mono text-[12px] leading-relaxed max-[380px]:text-[11px] max-[350px]:py-3 max-[350px]:pr-9 max-[350px]:pl-3 sm:text-sm"
        />
        <button
          type="button"
          aria-label="Copy prompt"
          title="Copy prompt"
          className="absolute top-2 right-2 border border-slate-300 bg-white sm:border-0"
          onClick={() => void copy()}
        >
          {status === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
        </button>
      </div>
      <output
        aria-live="polite"
        className={status === "failed" ? "mt-2 block text-sm text-amber-800" : "sr-only"}
      >
        {status === "copied"
          ? "Prompt copied"
          : status === "failed"
            ? "Could not copy automatically. Select the prompt above."
            : ""}
      </output>
    </div>
  );
}

type Step = {
  name: string;
  body: ReactNode;
  detail?: {
    summary: string;
    sections: readonly { label: string; body: ReactNode }[];
  };
};

const steps: Step[] = [
  {
    name: "Collect",
    body: (
      <>
        We download and archive the exact edition of each source workbook, recording its SHA-256
        checksum so the same figures can always be reproduced.
      </>
    ),
  },
  {
    name: "Standardise",
    body: (
      <>
        Treasury records amounts in thousands of pounds. For the South East,{" "}
        <a href={sheetLink("cra", craSheet + "!S10956")}>cell S10956</a> shows 21,248,579, which
        corresponds to £21,248,579,000.
      </>
    ),
  },
  {
    name: "Classify",
    body: (
      <>
        Programme code S032A044 identifies the State Pension. Its regional entries are grouped under
        old age within social protection.
      </>
    ),
  },
  {
    name: "Reconcile",
    body: (
      <>
        We add the <a href={recordLink(example)}>contributing records</a> once each. They total{" "}
        {money(example.item.value)} for this programme; deductions are kept negative. For 2025–26,
        66 of 87 comparable departmental controls are within rounding of November Treasury figures.
        The four published national totals leave a net residual of £1.030bn; summing the 87
        departmental controls gives £1.029bn because Treasury’s rounded total rows differ from the
        sum of rounded department rows by £1m.
      </>
    ),
    detail: {
      summary: "What remains in the departmental residual",
      sections: [
        {
          label: "Within rounding",
          body: (
            <>
              We set a rounding tolerance of £500,000 per rounded control. Treasury publishes
              controls in whole millions, so a difference of up to £500,000 from one control row is
              fine. Where a department has two control rows, the tolerance is £1m. 66 of 87
              comparable controls fall within tolerance. The four published national total rows
              leave £1.030bn; the sum of the 87 departmental controls is £1.029bn.
            </>
          ),
        },
        {
          label: "Timing and boundary sensitivities, not deductions",
          body: (
            <>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                <li>
                  <strong>£488m</strong> of net submitted OSCAR entries, mostly Welsh Government.
                  Excluding them moves all four Welsh controls within £241k, but changes the
                  total-row residual after supplements to +£542m and leaves other controls
                  unresolved; Education resource DEL worsens from −£0.370m to −£4.537m.
                </li>
                <li>
                  <strong>£358m</strong> of provisional Scottish reserve additions are the nearest
                  published match, but they do not establish a common accounting boundary. No
                  reserve amount is deducted.
                </li>
                <li>
                  <strong>£66m gross</strong> of Machinery of Government transfers and unallocated
                  provision across six departments nets to £0 across those departments. This is a
                  separate scenario, excluded from the baseline.
                </li>
              </ul>
            </>
          ),
        },
        {
          label: "Separate national-accounts check",
          body: (
            <>
              The seven-group comparison of central government national-accounts spending against
              OSCAR plus Treasury Table 8 adjustments is a separate reconciliation. Its{" "}
              <strong>£245m</strong> goods-and-services gap covers only part of central government
              spending and is not part of the departmental residual above. It must not be added to
              the £1.030bn.
            </>
          ),
        },
        {
          label: "Still unresolved",
          body: (
            <>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                <li>
                  <strong>~£200m</strong> of the Scottish gap beyond the provisional reserve
                  additions.
                </li>
                <li>
                  <strong>~£16m</strong> in smaller departmental residuals.
                </li>
              </ul>
              <p className="mt-2">
                We do not zero these differences away, but we record them in the quality report. The
                separate national-accounts goods-and-services gap also remains unresolved.
              </p>
            </>
          ),
        },
      ],
    },
  },
  {
    name: "Verify",
    body: (
      <>
        We run staging validation assertions, reconciliation guards and SQL tests: accounting
        identities balance, records and totals are complete, units and rounding stay inside
        tolerance, and controls match the detail. Any failure stops the build before published files
        are replaced.
      </>
    ),
  },
  {
    name: "Publish",
    body: (
      <>
        The <a href={explorer}>State Pension branch</a> links to the records behind the figure so
        the calculation can be reproduced. A quality report records evidence, status and any
        remaining difference alongside the datasets.
      </>
    ),
  },
];
const guideSections = [
  ["intro", "Overview"],
  ["data", "Data sources"],
  ["calculation", "Data calculation"],
  ["scopes", "Scopes and groupings"],
  ["revisions", "Spending revisions"],
  ["uncertainty", "Uncertainty"],
  ["checks", "Check the work"],
  ["reference", "Technical reference"],
] as const;

export default function About() {
  const [jump, setJump] = useState("");
  const reconciliation = useRef<HTMLDetailsElement>(null);
  function showReconciliation() {
    const panel = reconciliation.current;
    if (!panel) {
      return;
    }
    panel.open = true;
    panel.querySelector("summary")?.focus({ preventScroll: true });
    panel.scrollIntoView();
  }
  return (
    <article className="about mx-auto mt-0 mb-8 max-w-3xl leading-7 lg:my-16">
      <div className="-mx-4 flex min-h-11 items-center gap-3 px-4 text-sm lg:hidden">
        <span className="shrink-0 text-slate-500">Jump to</span>
        <Dropdown
          ariaLabel="Jump to"
          value={jump}
          onValueChange={(value) => {
            setJump(value);
            document.getElementById(value)?.focus();
            document.getElementById(value)?.scrollIntoView();
          }}
          placeholder="Choose a section"
          options={guideSections.map(([value, label]) => ({ value, label }))}
          className="min-w-0 flex-1"
        />
      </div>
      <section id="intro" tabIndex={-1}>
        <h2>What is this?</h2>
        <p>
          This site brings together official statistics to show how the UK’s public finances fit
          together. The goal is to break receipts, borrowing and spending down to the most detailed
          line item the data supports, up to a sensible point. Figures are drawn from official
          publications and mapped onto one framework.
        </p>
        <p>
          The site is inspired by Hannah Ritchie’s{" "}
          <a
            href="https://ukbynumbers.org/public-spending/"
            target="_blank"
            rel="noopener noreferrer"
          >
            ukbynumbers.org
          </a>{" "}
          and F-G Fernandez’s{" "}
          <a href="https://cartobudget.fgfm.dev/" target="_blank" rel="noopener noreferrer">
            cartobudget
          </a>
          . It is an independent project and non-partisan site.
        </p>
        <p>
          I’m{" "}
          <a
            href="https://www.linkedin.com/in/shahmir-varqha"
            target="_blank"
            rel="noopener noreferrer"
          >
            Shahmir Varqha
          </a>
          , a software engineer interested in economics and finance. I built this site with AI
          assistance to gather, research and visualise the data. All the code can be found on{" "}
          <a
            href="https://github.com/Light2Dark/uk-public-finances"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </a>
          . <a href="mailto:Sham9871@gmail.com">Contact me</a> if there are issues.
        </p>
      </section>
      <section id="data" tabIndex={-1}>
        <h2>Where does the data come from?</h2>
        <ul className="my-3 list-disc space-y-1 pl-5">
          <li>
            <a href={sheetLink("ons")}>Office for National Statistics (ONS)</a> provides headline
            receipts, spending and borrowing.
          </li>
          <li>
            <a href="#/sources/cra">HM Treasury (HMT)</a> provides spending by function, department,
            geography and economic category.
          </li>
          <li>
            <a href="#/sources/oscar">Online System for Central Accounting and Reporting (OSCAR)</a>{" "}
            provides programme-level records reported by departments.
          </li>
          <li>
            <a href="#/sources/hmrc">HM Revenue and Customs (HMRC)</a> and{" "}
            <a href="#/sources/dwp">Department for Work and Pensions (DWP)</a> tables are used to
            cross-check specific totals.
          </li>
        </ul>
        <p>
          <a href="#/sources">Browse all sources</a> to inspect each dataset, download the editions
          used or open the original publications.
        </p>
      </section>
      <section id="calculation" tabIndex={-1}>
        <h2>Data calculation</h2>
        <p>
          We will use the 2025–26 State Pension figure as an illustrative example, starting from one
          regional entry in Treasury’s Country and Regional Analysis.
        </p>
        <CalculationVideo />
        <ol className="my-6">
          {steps.map((step, i) => (
            <li
              key={step.name}
              className="relative flex gap-4 pb-5 not-last:before:absolute not-last:before:top-7 not-last:before:bottom-0 not-last:before:left-3.5 not-last:before:border-l not-last:before:border-teal-600 last:pb-0"
            >
              <span className="size-7 shrink-0 rounded-full bg-teal-50 text-center text-sm leading-7 font-semibold text-teal-800">
                {i + 1}
              </span>
              <div>
                <strong className="block">{step.name}</strong>
                {step.body}
                {step.detail && (
                  <details className="mt-3 text-sm">
                    <summary className="cursor-pointer font-medium text-teal-800">
                      {step.detail.summary}
                    </summary>
                    <div className="mt-3 space-y-3">
                      {step.detail.sections.map((section) => (
                        <div key={section.label}>
                          <p className="font-medium">{section.label}</p>
                          <div className="mt-1 pl-4 leading-6 text-slate-600">{section.body}</div>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section id="scopes" tabIndex={-1}>
        <h2>Why are there different scopes and different groupings</h2>
        <p>
          The Explorer can show spending for the public sector, central government or local
          government. The scopes overlap, so the same activity can appear in more than one.
        </p>
        <ul className="my-3 list-disc space-y-1 pl-5">
          <li>
            <strong>Central government</strong> — national departments and agencies.
          </li>
          <li>
            <strong>Local government</strong> — councils.
          </li>
          <li>
            <strong>Public sector</strong> — central and local government plus public corporations,
            public sector pension schemes and the Bank of England, with transfers between public
            bodies cancelled out.
          </li>
        </ul>
        <p>
          Our figures follow the{" "}
          <a
            href="https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance/methodologies/publicsectorfinancesandgovernmentdeficitanddebtunderthemaastrichttreatyqmi"
            target="_blank"
            rel="noopener noreferrer"
          >
            ONS headline definition
          </a>
          , which excludes public sector banks because their balance sheets would distort debt and
          borrowing. The last one, NatWest, was{" "}
          <a
            href="https://www.ons.gov.uk/news/statementsandletters/classificationreviewofthenatwestgroupplcanditssubsidiaries"
            target="_blank"
            rel="noopener noreferrer"
          >
            reclassified to the private sector
          </a>{" "}
          with effect from 1 June 2024 (announced in August 2024).
        </p>
        <p>
          Central government spending includes grants paid to councils. The ONS subtracts those
          grants from local government spending, so money paid out once and then spent by councils
          is not counted twice. In the local account, the grant appears as negative spending rather
          than as a matching receipt.
        </p>
        <figure className="my-6">
          <img
            src={explorerLight}
            alt="Annotated Explorer screenshot with arrows pointing to the Scope, View by and Breakdown by controls."
            className="theme-light-image w-full rounded-xl border border-slate-200"
          />
          <img
            src={explorerDark}
            alt="Annotated Explorer screenshot with arrows pointing to the Scope, View by and Breakdown by controls."
            className="theme-dark-image w-full rounded-xl border border-slate-200"
          />
        </figure>
        <p>
          <strong>View by</strong> chooses the grouping used across the whole diagram. Groupings
          describe the same transaction from different angles. A teacher’s salary at a school in
          London, for example, is counted as education (function), funded through the Department for
          Education (department), recorded as staff costs (economic category), attributed to London
          (geography) and treated as current spending (spending type).
        </p>
        <Salary />
        <p>
          The published tables do not allow an individual payslip to be traced; the example is
          illustrative.
        </p>
        <p>
          <strong>Breakdown by</strong> changes the grouping of the selected branch. It is offered
          only when the underlying records support it.
        </p>
      </section>
      <section id="revisions" tabIndex={-1}>
        <h2>Why did total managed expenditure change by {money(-change.value)}?</h2>
        <p>
          Official publications report different totals for headline spending in the financial year
          ending March 2026. The ONS updated its estimate after Treasury published its regional
          analysis.
        </p>
        <div className="mt-4 flex items-baseline justify-end pb-1 text-[11px] font-semibold tracking-widest text-slate-500 uppercase">
          Total managed expenditure
        </div>
        <ol className="mb-4 divide-y divide-slate-200 border-y border-slate-200 text-sm tabular-nums">
          {(
            [
              [
                editions.ons_september,
                "ONS September edition",
                earlier,
                sheetLink("ons_september", "PSA6L!H63"),
              ],
              [
                editions.cra,
                "Treasury regional analysis",
                controls["A.1a!F30"],
                sheetLink("regions", "A.1a!F30"),
              ],
              [editions.ons, "ONS November edition", model.total, sourceUrl("PSA6L!H63")],
            ] as const
          ).map(([edition, label, value, url]) => (
            <li className="flex flex-wrap items-baseline gap-x-4 py-3" key={label}>
              <time dateTime={edition.date} className="w-28 text-slate-500">
                {publishedOn(edition)}
              </time>
              <a href={url}>{label}</a>
              <strong className="ml-auto">{money(value)}</strong>
            </li>
          ))}
        </ol>
        <p>
          Notice that the November ONS edition reports <strong>{money(model.total)}</strong>, while
          the September edition reported <strong>{money(earlier)}</strong>. For the Explorer, we use
          the later ONS total for headline spending. The Function, Economic category, Geography,
          Department and Current / capital views use Treasury detail that still sums to the earlier
          estimate; the Sector view uses the later ONS sector figures directly.
        </p>
        <p>
          We resolve this discrepancy without guessing which services changed: in the views that
          reconcile to Treasury, we keep the published detail and show the {money(-change.value)}{" "}
          gap under{" "}
          <a href="#/spending?node=revision&open=revision">
            <strong>Reconciliation → Release difference</strong>
          </a>
          . This tells us how the estimate moved as more information arrived.
        </p>
        <details>
          <summary>See how the revision splits by sector</summary>
          <div className="mt-3 text-sm tabular-nums">
            {change.children.map((item) => (
              <div key={item.id} className="flex justify-between gap-3 py-1">
                <span>{item.name}</span>
                <strong>
                  {item.value > 0 ? "+" : ""}
                  {money(item.value)}
                </strong>
              </div>
            ))}
            <div className="mt-1 flex justify-between gap-3 pt-1 font-semibold">
              <span>Total</span>
              <strong className="border-t border-slate-200 pt-1">{money(change.value)}</strong>
            </div>
          </div>
        </details>
      </section>
      <section id="uncertainty" tabIndex={-1}>
        <h2>Where is there uncertainty?</h2>
        <h3 className="mb-1 text-base tracking-normal text-slate-800 normal-case">
          Estimated regional spending
        </h3>
        <p>Treasury sometimes estimates how much each region benefits from a shared service.</p>
        <p>
          Imagine a London hospital spends £100m. If London residents receive 80% of the benefit and
          South East residents receive the rest, Treasury might allocate £80m to London and £20m to
          the South East. The split is an estimate even when the total is known.
        </p>
        <p>
          <a href="#/spending?by=Geography">Explore spending by geography →</a>
        </p>
        <h3 className="mt-7 mb-1 text-base tracking-normal text-slate-800 normal-case">
          Unresolved differences
        </h3>
        <p>Sometimes two sources still disagree after we account for known differences.</p>
        <p>
          For 2025–26, in its 21 October 2026 edition the ONS reported{" "}
          <strong>{poundsMillions(goodsGap)} more</strong> in central government spending on goods
          and services than departmental accounts showed after Treasury adjustments. Its 22 December
          edition reduced that gap to {poundsMillions(goodsGapLater)}. We haven’t been able to
          explain the remaining difference.
        </p>
        <button
          type="button"
          className="mt-2 -ml-1.5 text-teal-800 underline decoration-current/40 underline-offset-4"
          onClick={showReconciliation}
        >
          See the reconciliation for {publishedOn(editions.ons_september)} ↓
        </button>
      </section>
      <section id="checks" tabIndex={-1}>
        <h2>Check the work</h2>
        <p>
          You can also <a href="#/sources">browse all sources</a>, download the files or follow the{" "}
          <a href="https://github.com/Light2Dark/uk-public-finances#build-the-datasets">
            instructions for rebuilding the data
          </a>
          .
        </p>
        <VerifyPrompt />
      </section>
      <section id="reference" tabIndex={-1}>
        <h2>Technical reference</h2>
        <details>
          <summary>Accounting definitions</summary>
          <p>
            The ONS <a href={sourceUrl("PSA6H_3!C" + (localRow + 1))}>local government account</a>{" "}
            shows {poundsBillions(gross.expenditure * 1e6)} in gross spending and{" "}
            {poundsBillions(gross.revenue * 1e6)} in revenue. The Explorer uses ONS’s
            national-accounts net presentation for{" "}
            <a href="#/spending?scope=Local+government">local government spending</a>,{" "}
            {poundsBillions(local.total)}, in which central-government grants, market output and
            other transactions within and between public bodies are netted off. Net borrowing stays
            at {poundsBillions(gross.borrowing * 1e6)} in both accounts.
          </p>
          <p>
            For public corporations, funded pension schemes and the Bank of England, we subtract net
            borrowing from expenditure to work out receipts. We check that receipts plus borrowing
            equal expenditure before rounding to display the figures.
          </p>
        </details>
        <details>
          <summary>How spending is classified</summary>
          <p>
            The function, department, geography and current or capital views use the same{" "}
            <a href="#/sources/cra">Treasury service records</a>. The economic category view uses{" "}
            <a href={sheetLink("tes", "Table_10")}>Table 10</a>. The two sources can give different
            totals for services.
          </p>
          <p>
            We show any difference between the sum of the records and the published total as a
            residual. We then apply Treasury’s accounting adjustments once to reach total managed
            expenditure.
          </p>
          <p>
            Small flows have a minimum width in the diagram. Use the signed amounts to compare them,
            including deductions such as{" "}
            <a href={sourceUrl("PSA6E_2!F63")}>pension contributions</a>. The diagram does not trace
            individual taxes to specific services.
          </p>
        </details>
        <details ref={reconciliation}>
          <summary>Central government reconciliation</summary>
          <Bridge />
        </details>
        <details>
          <summary>Historical comparisons</summary>
          <ServiceHistory />
        </details>
        <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <a href="https://github.com/Light2Dark/uk-public-finances/blob/HEAD/docs/methodology.md">
            Technical methodology ↗
          </a>
          <a href="https://github.com/Light2Dark/uk-public-finances/blob/HEAD/docs/research.md">
            Investigation notes ↗
          </a>
        </p>
      </section>
    </article>
  );
}
