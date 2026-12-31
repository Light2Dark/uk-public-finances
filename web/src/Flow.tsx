import { usePinchZoom } from "./usePinchZoom";
import { useExpansion } from "./useExpansion";
import { useLayoutEffect, useRef, useState } from "react";
import { type Item, money, total, receipts } from "./accounts";
import { column, layout } from "./layout";
import { Minus, Plus, Maximize2 } from "lucide-react";
type Props = { open: Set<string>; path: Item[]; choose: (item: Item) => void };
export function Flow({ open, path, choose }: Props) {
  const view = useRef<HTMLDivElement>(null);
  const [manualZoom, setZoom] = useState<number>();
  const [available, setAvailable] = useState(908);
  const [space, setSpace] = useState(600);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setAvailable(entry.contentRect.width);
      setSpace(entry.contentRect.height);
    });
    observer.observe(view.current!);
    return () => observer.disconnect();
  }, []);
  const zoom = manualZoom ?? Math.max(0.75, Math.min(available / 908, space / 504));
  const [hover, setHover] = useState("");
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(
    null,
  );
  const progress = useExpansion(open);
  const { positions, center, height, width } = layout(open, progress);
  const selected = path.at(-1)!;
  useLayoutEffect(() => {
    const el = view.current!;
    if (anchor.current) return;
    const pos = positions.find((p) => p.item === selected);
    if (!pos) return;
    const focus = pos.x + pos.direction * (90 + (pos.expanded * column) / 2);
    el.scrollLeft = (progress.size ? focus : center) * zoom - el.clientWidth / 2;
    el.scrollTop = (progress.size ? pos.y : height / 2) * zoom - el.clientHeight / 2;
  }, [open, selected, zoom, available, space, progress]);
  const anchor = usePinchZoom(view, zoom, setZoom);
  return (
    <div className="relative min-w-0">
      <div className="flex items-center justify-center pb-2 text-xs font-medium">
        <div className="flex items-center gap-1">
          <button
            aria-label="Zoom out"
            onClick={() => setZoom(Math.max(Math.min(zoom, 0.25), zoom - 0.15))}
          >
            <Minus />
          </button>
          <button onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
          <button aria-label="Zoom in" onClick={() => setZoom(Math.min(5, zoom + 0.15))}>
            <Plus />
          </button>
          <button
            title="Fit diagram"
            aria-label="Fit diagram"
            onClick={() =>
              setZoom(
                Math.min(5, view.current!.clientWidth / width, view.current!.clientHeight / height),
              )
            }
          >
            <Maximize2 />
          </button>
        </div>
      </div>
      <div
        ref={view}
        className="h-[clamp(380px,calc(100dvh-420px),760px)] touch-pan-x touch-pan-y overflow-auto cursor-grab active:cursor-grabbing select-none"
        onPointerDown={(e) => {
          drag.current = null;
          if (e.pointerType === "mouse") {
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              left: e.currentTarget.scrollLeft,
              top: e.currentTarget.scrollTop,
              moved: false,
            };
          }
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.buttons) return;
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (Math.hypot(dx, dy) > 4) d.moved = true;
          if (d.moved) {
            e.currentTarget.scrollLeft = d.left - dx;
            e.currentTarget.scrollTop = d.top - dy;
          }
        }}
      >
        <svg
          className="mx-auto block"
          style={{ marginTop: Math.max(0, (space - height * zoom) / 2) }}
          width={width * zoom}
          height={height * zoom}
          viewBox={`0 0 ${width} ${height}`}
          aria-label="Central government funding and spending"
        >
          {positions.map(({ item, x, y, direction, width, ribbon, expanded, visibility }) => {
            const color =
              item.value < 0 || item.id === "-NMFJ"
                ? "#cc8325"
                : direction < 0
                  ? "#13928e"
                  : "#8362c3";
            const active = path.includes(item) || hover === item.id;
            const tx = x + direction * (13 - 26 * expanded);
            const labelY = y - 5 - expanded * (width / 2 + 29);
            const inside = expanded > 0.5;
            const labelDirection = inside ? -direction : direction;
            return (
              <g
                key={item.id}
                opacity={visibility}
                role="button"
                tabIndex={0}
                aria-label={item.name + " " + money(item.value)}
                aria-expanded={item.children.length ? open.has(item.id) : undefined}
                className="flow-branch cursor-pointer"
                onMouseEnter={() => setHover(item.id)}
                onMouseLeave={() => setHover("")}
                onClick={() => {
                  if (!drag.current?.moved) choose(item);
                }}
                onKeyDown={(e) => {
                  if (["Enter", " "].includes(e.key)) {
                    e.preventDefault();
                    choose(item);
                  }
                }}
              >
                <path d={ribbon} fill={color} opacity={active ? 0.88 : 0.48} />
                <rect
                  x={x - 3}
                  y={y - Math.max(width, 3) / 2}
                  width="6"
                  height={Math.max(width, 3)}
                  fill={width ? color : "#bcc4cc"}
                />
                <rect
                  x={labelDirection < 0 ? tx - 165 : tx - 8}
                  y={labelY - 25}
                  width="180"
                  height="60"
                  fill="transparent"
                />
                <text
                  paintOrder="stroke"
                  stroke="white"
                  strokeWidth={4 * expanded}
                  strokeLinejoin="round"
                  textAnchor={direction < 0 ? "end" : "start"}
                  style={{
                    transformBox: "fill-box",
                    transform: "translateX(" + -direction * expanded * 100 + "%)",
                  }}
                  x={tx}
                  y={labelY}
                  fontSize="14"
                  fontWeight={active ? 650 : 450}
                  fill="#263950"
                >
                  {item.name}
                  <tspan x={tx} dy="22" fontWeight="700" fill={active ? color : "#263950"}>
                    {money(item.value)}
                    {item.children.length ? (open.has(item.id) ? "  −" : "  +") : ""}
                  </tspan>
                </text>
              </g>
            );
          })}
          <g transform={`translate(${center},${height / 2})`}>
            <rect x="-70" y="-140" width="140" height="280" rx="7" fill="#354762" />
            {[
              ["Receipts", receipts],
              ["Net borrowing", total - receipts],
              ["Expenditure", total],
            ].map(([label, value], i) => (
              <text key={label} textAnchor="middle" y={i * 77 - 84} fill="white" fontSize="13">
                {label}
                <tspan x="0" dy="25" fontSize="17" fontWeight="600">
                  {money(Number(value))}
                </tspan>
              </text>
            ))}
          </g>
        </svg>
      </div>
    </div>
  );
}
