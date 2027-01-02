import { Download, ExternalLink } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { useExpandedView } from "./Mobile";

export function SourceViewer({
  title,
  actions,
  toolbar,
  children,
  tabs,
  publication,
}: {
  title: string;
  actions?: ReactNode;
  toolbar?: ReactNode;
  children: ReactNode;
  tabs?: ReactNode;
  publication?: { href: string; label: string };
}) {
  const { expanded, toggle } = useExpandedView();
  return (
    <section
      className={
        expanded ? "viewer expanded-view" : "viewer flex h-[calc(100dvh-8rem)] min-h-96 flex-col"
      }
    >
      <div className="flex shrink-0 items-center justify-between gap-1">
        <h1 className="mr-auto text-lg font-semibold tracking-tight md:text-2xl">{title}</h1>
        {toggle}
      </div>
      <div className="flex shrink-0 flex-col gap-1.5 py-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {toolbar && (
            <div className="viewer-tools flex w-full flex-wrap items-center gap-3">{toolbar}</div>
          )}
        </div>
        {!expanded && (actions || publication) && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            {publication && (
              <a
                className="flex items-center gap-1.5 text-sm text-teal-800 underline-offset-4 hover:underline"
                href={publication.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {publication.label}
                <ExternalLink size={14} />
              </a>
            )}
            {actions && publication && (
              <span aria-hidden className="hidden text-slate-500 lg:inline">
                ·
              </span>
            )}
            {actions}
          </div>
        )}
      </div>
      {children}
      {tabs}
    </section>
  );
}

export function DownloadLink({
  href,
  filename,
  children,
}: {
  href: string;
  filename?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      download={filename}
      className="flex items-center gap-1.5 text-sm text-teal-800 underline-offset-4 hover:underline max-lg:hidden"
    >
      <Download size={16} />
      {children}
    </a>
  );
}

export function SheetTabs({
  active,
  tabs,
}: {
  active: string;
  tabs: readonly { name: string; href: string }[];
}) {
  const current = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);
  return (
    <>
      <label className="flex min-h-11 shrink-0 items-center gap-3 bg-slate-50 px-2 text-sm lg:hidden">
        Worksheet
        <select
          aria-label="Worksheet"
          className="h-11 min-w-0 flex-1 text-base font-medium text-teal-800"
          value={active}
          onChange={(e) => {
            const tab = tabs.find((t) => t.name === e.target.value);
            if (tab) {
              location.hash = tab.href;
            }
          }}
        >
          {tabs.map((tab) => (
            <option key={tab.name} value={tab.name}>
              {tab.name}
            </option>
          ))}
        </select>
      </label>
      <nav
        aria-label="Worksheets"
        className="hidden shrink-0 overflow-x-auto bg-slate-50 text-sm lg:flex"
      >
        {tabs.map((tab) => (
          <a
            key={tab.name}
            ref={tab.name === active ? current : null}
            aria-current={tab.name === active ? "page" : undefined}
            className="shrink-0 border-b-2 border-transparent px-4 py-3 hover:bg-slate-100 aria-[current=page]:border-teal-700 aria-[current=page]:bg-teal-50 aria-[current=page]:font-semibold aria-[current=page]:text-teal-900"
            href={tab.href}
          >
            {tab.name}
          </a>
        ))}
      </nav>
    </>
  );
}

export function TableFrame({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col border border-slate-200">{children}</div>;
}

export const searchField =
  "flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm focus-within:border-teal-700";
