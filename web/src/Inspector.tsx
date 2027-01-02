import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, Scan, ChevronUp, X } from "lucide-react";
import { useRef, useCallback, useState } from "react";

import { type Route, type Item } from "./accounts";
import { groupOptions, type Diagram } from "./diagram";
import { Dropdown } from "./Dropdown";
import { evidence } from "./evidence";
import { money } from "./format";
import { sheetLink } from "./library";
import { sourceUrl } from "./source";
import { editions, publishedOn } from "./spending/editions";

function share(value: number, total: number) {
  if (!(value > 0) || !(total > 0)) {
    return;
  }
  const ratio = value / total;
  if (ratio > 1) {
    return;
  }
  return ratio.toLocaleString("en-GB", {
    style: "percent",
    maximumFractionDigits: 2,
    ...(ratio < 0.0001 && { maximumSignificantDigits: 1 }),
  });
}

type SheetSize = "peek" | "full";
export function Inspector({
  active,
  compact,
  sheet,
  expand,
  dismiss,
  model,
  original,
  route,
  select,
  focus,
  group,
}: {
  active: boolean;
  compact: boolean;
  sheet: SheetSize;
  expand: () => void;
  dismiss: () => void;
  model: Diagram;
  original: Item | undefined;
  route: Route;
  focus: (() => void) | undefined;
  group: (axis: string) => void;
  select: (item: Item) => void;
}) {
  const { left, total } = model;
  const { item, ancestors } = route;
  const opener = useRef<Element | null>(null);
  const amount = useRef<HTMLDivElement>(null);
  const [summaryId, setSummaryId] = useState<string>();
  const positions = useRef(new Map<string, number>());
  const depth = useRef(ancestors.length);
  const restore = useCallback(
    (panel: HTMLDivElement | null) => {
      if (!panel || !compact || sheet !== "full") {
        return;
      }
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.rootBounds) {
            setSummaryId(
              !entry.isIntersecting && entry.boundingClientRect.bottom <= entry.rootBounds.top
                ? item.id
                : undefined,
            );
          }
        },
        { root: panel },
      );
      if (amount.current) {
        observer.observe(amount.current);
      }
      const previous = depth.current;
      depth.current = ancestors.length;
      if (!opener.current?.isConnected) {
        opener.current = document.activeElement;
      }
      panel.focus({ preventScroll: true });
      panel.scrollTop = positions.current.get(item.id) ?? 0;
      if (
        previous !== ancestors.length &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        const offset = previous < ancestors.length ? 18 : -18;
        panel.animate(
          [
            { transform: "translateX(" + offset + "px)", opacity: 0.65 },
            { transform: "translateX(0)", opacity: 1 },
          ],
          { duration: 160, easing: "ease-out" },
        );
      }
      return () => {
        observer.disconnect();
        positions.current.set(item.id, panel.scrollTop);
      };
    },
    [item.id, ancestors.length, compact, sheet],
  );
  const proof = evidence(route);
  const parent = ancestors.at(-1);
  const available = groupOptions(route);
  const groupedBy = item.children[0]?.dimension?.field;
  const geographic = [
    groupedBy,
    item.dimension?.field,
    ...ancestors.map((node) => node.dimension?.field),
  ].some((field) => field === "Country" || field === "Region");
  const originalAxis = original?.children[0]?.dimension?.field;
  const options = Array.from(
    new Set([
      ...(groupedBy ? [groupedBy] : []),
      ...(originalAxis ? [originalAxis] : []),
      ...available,
    ]),
  );
  const ranked = [...item.children].sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const largest = Math.abs(ranked[0]?.value ?? 0) || 1;
  const funding = left.includes(ancestors[0] ?? item);
  const revision = [item, ...ancestors].some(
    (node) => node.id === "revision" || node.id.startsWith("revision-"),
  );
  const totalShare = share(item.value, total);
  const parentShare = parent ? share(item.value, parent.value) : undefined;
  const label =
    item === model.borrowing
      ? "Borrowing"
      : revision
        ? item.value < 0
          ? "Downward revision"
          : item.value > 0
            ? "Upward revision"
            : null
        : item.value < 0
          ? "Deduction"
          : null;
  const compactFigure =
    money(item.value) +
    (totalShare
      ? ` · ${totalShare} of ${funding ? "funding" : "spending"}`
      : label
        ? ` · ${label}`
        : "");
  const navigation = (
    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
      {parent ? (
        <button className="-ml-1.5 min-w-0" onClick={() => select(parent)}>
          <ArrowLeft aria-hidden="true" className="shrink-0" />
          <span className={compact ? "truncate" : undefined}>{parent.name}</span>
        </button>
      ) : funding ? (
        "Funding"
      ) : (
        "Spending"
      )}
      {focus && item.children.length > 0 && (
        <button
          className="group relative shrink-0 px-2 font-medium text-teal-800 hover:bg-transparent hover:text-teal-950"
          onClick={focus}
          aria-label="Focus on branch"
          aria-describedby="focus-tip"
        >
          <Scan aria-hidden />
          <span className="leading-none">Focus</span>
          <span
            id="focus-tip"
            role="tooltip"
            className="pointer-events-none invisible absolute right-0 bottom-full z-10 mb-2 w-max rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-normal text-white group-hover:visible group-focus-visible:visible"
          >
            Show only this branch in the diagram
          </span>
        </button>
      )}
    </div>
  );
  const content = (
    <aside
      aria-label="Selected account"
      aria-live="polite"
      data-size={sheet}
      className={
        compact ? "account-sheet text-sm" : "self-start rounded-xl bg-slate-50 p-6 text-sm"
      }
    >
      {compact &&
        (sheet === "peek" ? (
          <div className="flex shrink-0 items-center border-b border-slate-200 px-2">
            <button className="min-w-0 flex-1 text-left" onClick={expand}>
              <ChevronUp className="shrink-0" />
              <span className="min-w-0">
                <strong className="block truncate">{item.name}</strong>
                {compactFigure}
              </span>
            </button>
            <button className="size-11 justify-center" onClick={dismiss} aria-label="Close details">
              <X />
            </button>
          </div>
        ) : (
          <div className="shrink-0 border-b border-slate-200">
            <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 py-2">
              {summaryId === item.id ? (
                <span className="min-w-0 flex-1">
                  <strong className="block truncate">{item.name}</strong>
                  <span className="block truncate text-xs text-slate-500">{compactFigure}</span>
                </span>
              ) : (
                <div className="min-w-0 flex-1">{navigation}</div>
              )}
              <button
                className="-mr-3.5 size-11 shrink-0 justify-center"
                onClick={dismiss}
                aria-label="Close details"
              >
                <X />
              </button>
            </div>
          </div>
        ))}
      <div
        tabIndex={compact && sheet === "full" ? -1 : undefined}
        ref={restore}
        key={item.id}
        hidden={compact && sheet === "peek"}
        className={
          compact
            ? "min-h-0 flex-1 overflow-y-auto overscroll-contain p-4" +
              (sheet === "full" ? " mx-auto w-full max-w-2xl" : "")
            : ""
        }
      >
        {!compact && navigation}
        <h2 className="text-xl font-semibold lg:mt-3">{item.name}</h2>
        <div ref={amount} className="my-2 flex flex-wrap items-center gap-2">
          <strong
            className="text-3xl tracking-tight"
            style={{
              color: label
                ? "var(--color-borrowing)"
                : funding
                  ? "var(--color-funding)"
                  : "var(--color-spending)",
            }}
          >
            {money(item.value)}
          </strong>
          {label && (
            <span className="rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">
              {label}
            </span>
          )}
        </div>
        {item.description && <p className="leading-relaxed text-slate-600">{item.description}</p>}
        {geographic && (
          <p className="mt-2 leading-relaxed text-slate-600">
            <strong className="font-medium">Estimated regional shares.</strong> Treasury and
            departments estimate some allocations based on who benefits from the spending.
          </p>
        )}
        {(parentShare || totalShare) && (
          <dl className="my-5 grid grid-cols-[1fr_auto] gap-2 border-y border-slate-200 py-4">
            {parentShare && (
              <>
                <dt>Share of {parent?.name}</dt>
                <dd>{parentShare}</dd>
              </>
            )}
            {totalShare && (
              <>
                <dt>Share of {funding ? "funding" : "spending"}</dt>
                <dd>{totalShare}</dd>
              </>
            )}
          </dl>
        )}
        {options.length > 1 || (!groupedBy && available.length > 0) ? (
          <div className="mb-3 flex items-center justify-between gap-2 text-sm">
            <span>Breakdown by</span>
            <Dropdown
              ariaLabel="Breakdown by"
              value={groupedBy ?? ""}
              onValueChange={group}
              placeholder="Choose…"
              align="end"
              contentClassName="min-w-44"
              options={options.map((axis) => ({
                value: axis,
                label: axis === "Spending type" ? "Current / capital" : axis,
              }))}
            />
          </div>
        ) : (
          item.children.length > 0 && (
            <h3 className={parentShare || totalShare ? undefined : "mt-5"}>
              {groupedBy ?? "Components"} · {ranked.length}
            </h3>
          )
        )}
        {item.children.length > 0 && (
          <>
            <div key={item.id + groupedBy} className="lg:max-h-80 lg:overflow-y-auto lg:pr-1">
              {ranked.map((n) => (
                <button
                  key={n.id}
                  className="relative mb-1 w-full items-start! justify-between gap-2 pb-3 text-left"
                  onClick={() => select(n)}
                >
                  <span className="text-[13px] leading-snug">{n.name}</span>
                  <b className="shrink-0">{money(n.value)}</b>
                  <span
                    aria-hidden
                    className="absolute inset-x-1 bottom-1 h-1 rounded bg-slate-200"
                  >
                    <span
                      className="block h-full rounded"
                      style={{
                        width: (Math.abs(n.value) / largest) * 100 + "%",
                        background:
                          n.value < 0
                            ? "var(--color-borrowing)"
                            : funding
                              ? "var(--color-funding)"
                              : "var(--color-spending)",
                      }}
                    />
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
        <h3 className="mt-5">Source</h3>
        {item.dimension ? (
          <p>
            HM Treasury · {publishedOn(editions.cra)}
            <br />
            Country and Regional Analysis
          </p>
        ) : (
          <p>{item.source ?? "ONS Appendix A · Published " + publishedOn(editions.ons)}</p>
        )}
        {item.revision && (
          <div className="mt-2 grid gap-2 tabular-nums">
            <a
              className="flex justify-between text-teal-800 underline"
              href={sheetLink("ons_september", item.revision.previousCell)}
            >
              <span>{publishedOn(editions.ons_september)}</span>
              {money(item.revision.before)}
            </a>
            <a
              className="flex justify-between text-teal-800 underline"
              href={sourceUrl(item.revision.cell)}
            >
              <span>{publishedOn(editions.ons)}</span>
              {money(item.revision.after)}
            </a>
          </div>
        )}
        {!item.revision && (
          <div className="mt-2 grid gap-1">
            {proof.provenance === "Calculated" && !item.inputs && !item.dimension && (
              <p className="text-slate-500">{proof.method}</p>
            )}
            {proof.links.map((link) => (
              <a
                key={link.url}
                href={link.url}
                className="text-teal-800 underline underline-offset-2"
              >
                {link.label}
                {item.cell ? " · " + item.id : ""}
              </a>
            ))}
            {item.dimension && (
              <details key={item.id} className="mt-1 text-slate-600">
                <summary className="cursor-pointer text-teal-800">How this is calculated</summary>
                {item.programmeCode && (
                  <p className="mt-2">
                    Programme code: <code>{item.programmeCode}</code>
                  </p>
                )}
                <p className="mt-2">{proof.method}</p>
              </details>
            )}
          </div>
        )}
      </div>
    </aside>
  );
  if (!compact || sheet === "peek") {
    return content;
  }
  return (
    <Dialog.Root
      open={active}
      onOpenChange={(open) => {
        if (!open) {
          dismiss();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-20 outline-none"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener.current instanceof HTMLElement || opener.current instanceof SVGElement) {
              opener.current.focus({ preventScroll: true });
            }
          }}
        >
          <Dialog.Title className="sr-only">{item.name}</Dialog.Title>
          {content}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
