import { ChevronRight } from "lucide-react";

import type { Item } from "./accounts";
import type { Diagram } from "./diagram";
import { money } from "./format";

export function FlowList({
  model,
  focus,
  select,
}: {
  model: Diagram;
  focus: Item | undefined;
  select: (item: Item) => void;
}) {
  function section(title: string, items: readonly Item[]) {
    return (
      <section className="mt-5">
        <h2 className="font-semibold">{title}</h2>
        <ul className="mt-2 divide-y divide-slate-200 border-y border-slate-200">
          {items.map((item) => (
            <li key={item.id}>
              <button
                className="w-full gap-2 px-0 py-3 text-left text-sm"
                onClick={() => select(item)}
              >
                <span className="mr-auto">{item.name}</span>
                <strong
                  className={
                    item.value < 0 || item === model.borrowing
                      ? "text-borrowing"
                      : items === model.left
                        ? "text-funding"
                        : "text-spending"
                  }
                >
                  {money(item.value)}
                </strong>
                <ChevronRight className="shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  return focus ? (
    section(focus.name, focus.children)
  ) : (
    <>
      {section("Spending", model.right)}
      {section("Funding", model.left)}
    </>
  );
}
