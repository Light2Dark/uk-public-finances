import * as Select from "@radix-ui/react-select";
import { ArrowLeft, Scan, Check, ChevronDown } from "lucide-react";

import { money, type Route, type Item } from "./accounts";
import { groupOptions, type Diagram } from "./diagram";
import { evidence } from "./evidence";
import { sheetLink } from "./library";
import { published, sourceUrl } from "./source";
import { editions, publishedOn } from "./spending/editions";

function share(value: number, total: number) {
  const ratio = value / total;
  const magnitude = Math.abs(ratio);
  const percentage = magnitude.toLocaleString("en-GB", {
    style: "percent",
    maximumFractionDigits: 2,
    ...(magnitude < 0.0001 && { maximumSignificantDigits: 1 }),
  });
  return ratio < 0 ? "−" + percentage : percentage;
}

export function Inspector({
  model,
  original,
  route,
  select,
  focus,
  group,
}: {
  model: Diagram;
  original: Item | undefined;
  route: Route;
  focus: (() => void) | undefined;
  group: (axis: string) => void;
  select: (item: Item) => void;
}) {
  const { left, total } = model;
  const { item, ancestors } = route;
  const proof = evidence(route);
  const parent = ancestors.at(-1);
  const available = groupOptions(route);
  const groupedBy = item.children[0]?.dimension?.field;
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
  const label = item === model.borrowing ? "Borrowing" : item.value < 0 ? "Deduction" : null;
  return (
    <aside aria-live="polite" className="self-start rounded-xl bg-slate-50 p-6 text-sm">
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
        {parent ? (
          <button className="-ml-1.5" onClick={() => select(parent)}>
            <ArrowLeft aria-hidden="true" />
            {parent.name}
          </button>
        ) : funding ? (
          "Funding"
        ) : (
          "Spending"
        )}
        {focus && item.children.length > 0 && (
          <button className="shrink-0" onClick={focus} aria-label="Focus on branch">
            <Scan aria-hidden />
            Focus
          </button>
        )}
      </div>
      <h2 className="mt-3 text-xl font-semibold">{item.name}</h2>
      <div className="my-2 flex flex-wrap items-center gap-2">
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
      <p className="leading-relaxed text-slate-600">{item.description}</p>
      <dl className="my-5 grid grid-cols-[1fr_auto] gap-2 border-y border-slate-200 py-4">
        {parent && parent.value > 0 && (
          <>
            <dt>Share of {parent.name}</dt>
            <dd>{share(item.value, parent.value)}</dd>
          </>
        )}
        <dt>Share of {funding ? "funding" : "spending"}</dt>
        <dd>{share(item.value, total)}</dd>
      </dl>
      {options.length > 1 || (!groupedBy && available.length > 0) ? (
        <div className="mb-3 flex items-center justify-between gap-2 text-sm">
          <span>Breakdown by</span>
          <Select.Root value={groupedBy ?? ""} onValueChange={group}>
            <Select.Trigger
              aria-label="Breakdown by"
              className="h-8 min-w-0 justify-between rounded-md border border-slate-300 bg-white px-2 text-sm shadow-xs"
            >
              <Select.Value placeholder="Choose…" />
              <Select.Icon asChild>
                <ChevronDown />
              </Select.Icon>
            </Select.Trigger>
            <Select.Portal>
              <Select.Content
                position="popper"
                align="end"
                sideOffset={5}
                collisionPadding={12}
                className="z-30 min-w-44 rounded-lg border border-slate-200 bg-white p-1 text-sm shadow-lg"
              >
                <Select.Viewport className="max-h-[var(--radix-select-content-available-height)]">
                  {options.map((axis) => (
                    <Select.Item
                      key={axis}
                      value={axis}
                      className="relative cursor-pointer rounded py-1.5 pr-3 pl-8 outline-none data-highlighted:bg-teal-50 data-[state=checked]:text-teal-800"
                    >
                      <Select.ItemIndicator className="absolute top-2 left-2">
                        <Check size={15} />
                      </Select.ItemIndicator>
                      <Select.ItemText>
                        {axis === "Spending type" ? "Current / capital" : axis}
                      </Select.ItemText>
                    </Select.Item>
                  ))}
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </div>
      ) : (
        item.children.length > 0 && (
          <h3>
            {groupedBy ?? "Components"} · {ranked.length}
          </h3>
        )
      )}
      {item.children.length > 0 && (
        <>
          <div key={item.id + groupedBy} className="max-h-80 overflow-y-auto pr-1">
            {ranked.map((n) => (
              <button
                key={n.id}
                className="relative mb-1 w-full justify-between pb-3 text-left"
                onClick={() => select(n)}
              >
                <span>{n.name}</span>
                <b className="shrink-0">{money(n.value)}</b>
                <span aria-hidden className="absolute inset-x-1 bottom-1 h-1 rounded bg-slate-200">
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
      {item.programmeCode && <p className="font-mono text-xs">{item.programmeCode}</p>}
      <p>{item.source ?? "ONS Appendix A · Published " + published}</p>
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
          {proof.method !== "Published" && !item.inputs && (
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
        </div>
      )}
    </aside>
  );
}
