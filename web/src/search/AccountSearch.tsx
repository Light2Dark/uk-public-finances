import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Search, X } from "lucide-react";
import { useMemo, useLayoutEffect, useRef, useState } from "react";

import { type Route, type Item } from "../accounts";
import { useCompact } from "../Mobile";
import { makeScore } from "./search";

export function AccountSearch({
  routes,
  select,
}: {
  routes: Route[];
  select: (item: Item) => void;
}) {
  const compact = useCompact();
  const dialog = useRef<HTMLDialogElement>(null);
  const accountScore = useMemo(() => makeScore(routes), [routes]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const results = useMemo(
    () =>
      routes
        .map((r) => ({ r, score: accountScore(r.item.id, query) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 100),
    [routes, accountScore, query],
  );
  const field = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) {
      return;
    }
    // Wait for cmdk to reorder the results before resetting the viewport.
    const frame = requestAnimationFrame(() => {
      if (list.current) {
        list.current.scrollTop = 0;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [open, query]);

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const panel = dialog.current;
    if (!open || !viewport || !panel) {
      return;
    }
    const resize = () => {
      panel.style.height = viewport.height + "px";
      panel.style.top = viewport.offsetTop + "px";
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, [open]);

  function close() {
    dialog.current?.close();
    setOpen(false);
    setQuery("");
  }

  const suggestions = (
    <Command.List
      ref={list}
      className="max-h-[min(20rem,calc(var(--radix-popover-content-available-height)-1rem))] scroll-py-1 overflow-y-auto overscroll-contain [overflow-anchor:none]"
    >
      <Command.Empty className="p-5 text-center text-sm text-slate-500">
        No matching lines or series
      </Command.Empty>
      {results.map(({ r: { item, ancestors } }) => {
        const parent = ancestors.at(-1);
        return (
          <Command.Item
            key={item.id}
            value={item.id}
            onMouseDown={(e) => e.preventDefault()}
            onSelect={() => {
              select(item);
              close();
            }}
            className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm text-slate-800 data-[selected=true]:bg-teal-50 data-[selected=true]:text-teal-900"
          >
            <span>
              {item.name}
              {parent && <span className="block text-xs text-slate-500">{parent.name}</span>}
            </span>
            {item.cell && <span className="font-mono text-xs text-slate-500">{item.id}</span>}
          </Command.Item>
        );
      })}
    </Command.List>
  );
  if (compact) {
    return (
      <>
        <button
          className="search-launch w-full rounded-md border border-slate-300 px-3 text-sm text-slate-500"
          onClick={() => {
            dialog.current?.showModal();
            setOpen(true);
            input.current?.focus();
          }}
        >
          <Search /> Find a line or series
        </button>
        <dialog
          className="account-search"
          ref={dialog}
          onClose={close}
          aria-label="Find a line or series"
        >
          <Command
            shouldFilter={false}
            label="Find a line or series"
            loop
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 px-3">
              <Search size={18} />
              <Command.Input
                ref={input}
                value={query}
                onValueChange={setQuery}
                placeholder="Find a line or series"
                className="h-14 min-w-0 flex-1 outline-none"
              />
              <button onClick={close} className="text-sm text-teal-800">
                Cancel
              </button>
            </div>
            {open && suggestions}
          </Command>
        </dialog>
      </>
    );
  }

  return (
    <Popover.Root open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <Command shouldFilter={false} label="Find a line or series" loop className="w-full sm:w-72">
        <Popover.Anchor asChild>
          <div
            ref={field}
            className="flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 shadow-xs transition focus-within:border-teal-600 focus-within:ring-3 focus-within:ring-teal-600/15"
          >
            <Search aria-hidden size={16} className="shrink-0 text-slate-500" />
            <Command.Input
              asChild
              ref={input}
              value={query}
              onValueChange={(value) => {
                setQuery(value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onClick={() => setOpen(true)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) {
                  return;
                }
                if (event.key === "Escape" || event.key === "Tab") {
                  close();
                }
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  setOpen(true);
                }
              }}
            >
              <input
                // oxlint-disable-next-line jsx-a11y/role-supports-aria-props -- Command.Input supplies the combobox role and aria-controls.
                aria-expanded={open}
                placeholder="Find a line or series"
                className="min-w-0 flex-1 text-sm outline-none placeholder:text-slate-500"
              />
            </Command.Input>
            {query && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Clear search"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setQuery("");
                  input.current?.focus();
                }}
              >
                <X />
              </button>
            )}
          </div>
        </Popover.Anchor>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={6}
            collisionPadding={12}
            aria-label="Account suggestions"
            className="z-20 w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onInteractOutside={(e) => {
              if (e.target instanceof Node && field.current?.contains(e.target)) {
                e.preventDefault();
              }
            }}
          >
            {suggestions}
          </Popover.Content>
        </Popover.Portal>
      </Command>
    </Popover.Root>
  );
}
