import { Download, ExternalLink } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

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
  return (
    <>
      <a
        className="mt-5 inline-block text-sm text-teal-700 underline-offset-4 hover:underline"
        href="#/sources"
      >
        ← All sources
      </a>
      <section className="flex h-[calc(100dvh-8rem)] min-h-96 flex-col">
        <div className="flex flex-col gap-1.5 py-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="mr-auto text-2xl font-semibold tracking-tight">{title}</h1>
            {toolbar && <div className="flex flex-wrap items-center gap-3">{toolbar}</div>}
          </div>
          {(actions || publication) && (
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
                <span aria-hidden className="text-slate-500">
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
    </>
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
      className="flex items-center gap-1.5 text-sm text-teal-800 underline-offset-4 hover:underline"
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
    <nav aria-label="Worksheets" className="flex overflow-x-auto bg-slate-50 text-sm">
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
  );
}

export function TableFrame({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col border border-slate-200">{children}</div>;
}

export const searchField =
  "flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm focus-within:border-teal-700";
