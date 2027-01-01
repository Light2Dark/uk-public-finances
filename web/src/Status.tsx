import { CircleAlert, FileQuestion, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

const headerWidths = [35, 58, 45, 52, 30];
const rowWidths = [
  [30, 78, 56, 48, 36],
  [42, 64, 72, 39, 28],
  [26, 86, 44, 60, 24],
  [38, 70, 62, 34, 40],
  [34, 56, 68, 44, 32],
  [44, 82, 50, 38, 22],
  [28, 62, 74, 52, 30],
  [36, 76, 48, 42, 26],
];

function SkeletonRow({ widths, header = false }: { widths: number[]; header?: boolean }) {
  return (
    <div className={"flex border-b border-slate-200 " + (header ? "bg-slate-50" : "")}>
      <div className="w-12 shrink-0 border-r border-slate-200 px-3 py-2.5">
        <span className="skeleton block h-2 w-4 rounded-full" />
      </div>
      {widths.map((width, i) => (
        <div
          key={i}
          className="min-w-0 flex-1 border-r border-slate-200 px-3 py-2.5 last:border-r-0"
        >
          <span className="skeleton block h-2 rounded-full" style={{ width: `${width}%` }} />
        </div>
      ))}
    </div>
  );
}

export function TableLoading({ label }: { label: string }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <output
        aria-live="polite"
        className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
      >
        <LoaderCircle
          aria-hidden
          className="size-4 shrink-0 animate-spin text-teal-700 motion-reduce:animate-none"
        />
        <span>{label}</span>
      </output>
      <div aria-hidden className="min-h-0 flex-1 overflow-hidden bg-white">
        <SkeletonRow widths={headerWidths} header />
        {rowWidths.map((widths, row) => (
          <SkeletonRow key={row} widths={widths} />
        ))}
      </div>
    </div>
  );
}

export function PanelNotice({
  tone = "neutral",
  title,
  children,
}: {
  tone?: "neutral" | "error";
  title: string;
  children?: ReactNode;
}) {
  const Icon = tone === "error" ? CircleAlert : FileQuestion;
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className="flex min-h-0 flex-1 items-center justify-center p-8"
    >
      <div className="flex max-w-sm items-start gap-3">
        <span
          aria-hidden
          className={
            "flex size-8 shrink-0 items-center justify-center rounded-full " +
            (tone === "error" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-500")
          }
        >
          <Icon className="size-4" />
        </span>
        <div className="text-sm">
          <p className="font-medium text-slate-800">{title}</p>
          {children && <div className="mt-1 leading-relaxed text-slate-600">{children}</div>}
        </div>
      </div>
    </div>
  );
}
