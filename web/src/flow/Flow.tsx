import { Minus, Plus, RotateCcw } from "lucide-react";
import { useMemo, useLayoutEffect, useRef, useState } from "react";

import { type Route, type Item } from "../accounts";
import type { Diagram } from "../diagram";
import { money } from "../format";
import { column, layout } from "./layout";
import { useExpansion } from "./useExpansion";
import { usePinchZoom, type ZoomAnchor } from "./usePinchZoom";
type Props = {
  compact: boolean;
  selectedByUser: boolean;
  model: Diagram;
  focus?: Item | undefined;
  open: ReadonlySet<string>;
  route: Route;
  choose: (item: Item) => void;
  reset: () => void;
};

export function Flow({ compact, selectedByUser, model, focus, open, route, choose, reset }: Props) {
  const { total, receipts } = model;
  const view = useRef<HTMLDivElement>(null);
  const [manualZoom, setZoom] = useState<number>();
  const [available, setAvailable] = useState(908);
  const [space, setSpace] = useState(600);
  useLayoutEffect(() => {
    const el = view.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) {
        return;
      }
      setAvailable(entry.contentRect.width);
      setSpace(entry.contentRect.height);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const funding = focus && model.left.includes(route.ancestors[0] ?? route.item);
  const [hover, setHover] = useState("");
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);
  const progress = useExpansion(open);
  const { positions, center, height, width } = useMemo(
    () =>
      layout(
        open,
        progress,
        focus
          ? {
              left: funding ? focus.children : [],
              right: funding ? [] : focus.children,
              total: Math.max(
                1,
                ...focus.children.map((n) => Math.abs(n.value)),
                Math.abs(focus.value),
              ),
            }
          : model,
      ),
    [open, progress, model, focus, funding],
  );
  const selected = route.item;
  const selectedPosition = positions.find((p) => p.item === selected);
  const fit = Math.max(0.001, Math.min((available - 4) / width, (space - 4) / height, 2));
  const defaultZoom = compact ? (available < 600 ? 0.7 : 0.8) : 0.75;
  const sideWidth = selectedPosition?.direction === -1 ? center + 82 : width - center + 82;
  const initialZoom = compact ? Math.min(defaultZoom, available / sideWidth) : fit;
  const zoom = manualZoom === 0 ? fit : (manualZoom ?? initialZoom);
  const fitted = manualZoom === 0 || (manualZoom === undefined && !compact);
  const anchor = useRef<ZoomAnchor | null>(null);
  // Recenter before the pinch effect consumes the pending anchor.
  useLayoutEffect(() => {
    const el = view.current;
    if (!el) {
      return;
    }
    if (anchor.current) {
      return;
    }
    if (compact && !selectedByUser && !focus) {
      el.scrollLeft = center * zoom - el.clientWidth / 2;
      el.scrollTop = (height * zoom - el.clientHeight) / 2;
      return;
    }
    const pos = positions.find((p) => p.item === selected);
    if (!pos && focus === selected) {
      el.scrollLeft = (compact ? !funding : funding) ? el.scrollWidth : 0;
      el.scrollTop = compact ? 0 : (el.scrollHeight - el.clientHeight) / 2;
      return;
    }
    if (!pos) {
      return;
    }
    if (compact) {
      const offset = pos.expanded > 0.5 ? -90 : 90;
      el.scrollLeft = (pos.x + pos.direction * offset) * zoom - el.clientWidth / 2;
      el.scrollTop = pos.y * zoom - el.clientHeight / 2;
      return;
    }
    if (fitted) {
      el.scrollLeft = 0;
      el.scrollTop = 0;
      return;
    }
    const targetX = pos.x + pos.direction * (90 + (pos.expanded * column) / 2);
    el.scrollLeft = (progress.size ? targetX : center) * zoom - el.clientWidth / 2;
    const mid = height / 2;
    const target = Math.max(
      pos.y - space / (2 * zoom) + 34,
      Math.min(mid, pos.y + space / (2 * zoom) - 34),
    );
    el.scrollTop = target * zoom - el.clientHeight / 2;
  }, [
    selected,
    selectedByUser,
    zoom,
    positions,
    center,
    height,
    progress,
    available,
    space,
    focus,
    funding,
    compact,
    fitted,
  ]);
  usePinchZoom(view, anchor, zoom, setZoom);
  return (
    <div className="flow-panel relative min-w-0">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center pb-2 text-xs font-medium">
        <button className="justify-self-start" aria-pressed={fitted} onClick={() => setZoom(0)}>
          {compact ? "Fit" : "Fit to screen"}
        </button>
        <div className="col-start-2 flex items-center gap-1">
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
        </div>
        <button className="justify-self-end" onClick={reset}>
          <RotateCcw />
          Reset
        </button>
      </div>
      <div
        ref={view}
        className="flow-canvas cursor-grab touch-pan-x touch-pan-y overflow-auto select-none active:cursor-grabbing lg:h-[max(30rem,calc(100dvh-12rem))]"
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
          if (!d || !e.buttons) {
            return;
          }
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (Math.hypot(dx, dy) > 4) {
            d.moved = true;
          }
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
          aria-label={focus ? focus.name + " breakdown" : model.scope + " funding and spending"}
        >
          {positions.map(
            ({ item, lines, x, y, direction, width, ribbon, expanded, visibility }) => {
              const color =
                item.value < 0 || item === model.borrowing
                  ? "var(--color-flow-borrowing)"
                  : direction < 0
                    ? "var(--color-flow-funding)"
                    : "var(--color-flow-spending)";
              const active =
                selected === item || route.ancestors.includes(item) || hover === item.id;
              const expandedLabel = expanded > 0.5;
              const tx = expandedLabel ? x : x + direction * 13;
              const anchor = expandedLabel ? "middle" : direction < 0 ? "end" : "start";
              const labelY =
                y - 5 - expanded * (width / 2 + 29) - (lines.length - 1) * (9 + 9 * expanded);
              return (
                <g
                  key={item.id}
                  opacity={visibility}
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- SVG groups cannot be HTML buttons.
                  role="button"
                  tabIndex={0}
                  aria-label={item.name + " " + money(item.value)}
                  aria-expanded={item.children.length ? open.has(item.id) : undefined}
                  className="flow-branch cursor-pointer"
                  onMouseEnter={() => setHover(item.id)}
                  onMouseLeave={() => setHover("")}
                  onClick={() => {
                    if (!drag.current?.moved) {
                      choose(item);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (["Enter", " "].includes(e.key)) {
                      e.preventDefault();
                      choose(item);
                    }
                  }}
                >
                  <title>{item.name}</title>
                  <path d={ribbon} fill={color} opacity={active ? 0.88 : 0.48} />
                  <rect
                    x={x - 3}
                    y={y - Math.max(width, 3) / 2}
                    width="6"
                    height={Math.max(width, 3)}
                    fill={width ? color : "#bcc4cc"}
                  />
                  <rect
                    x={expandedLabel ? tx - 90 : direction < 0 ? tx - 165 : tx - 8}
                    y={labelY - 25}
                    width="180"
                    height="60"
                    fill="transparent"
                  />
                  <text
                    paintOrder="stroke"
                    stroke="var(--color-white)"
                    strokeWidth={4 * expanded}
                    strokeLinejoin="round"
                    textAnchor={anchor}
                    x={tx}
                    y={labelY}
                    fontSize="14"
                    fontWeight={active ? 650 : 450}
                    fill="var(--color-flow-label)"
                  >
                    {lines.map((text, i) => (
                      <tspan key={i} x={tx} dy={i ? 18 : 0}>
                        {text}
                      </tspan>
                    ))}
                    <tspan
                      x={tx}
                      dy="22"
                      fontWeight="700"
                      fill={active ? color : "var(--color-flow-label)"}
                    >
                      {money(item.value)}
                      {item.children.length ? (open.has(item.id) ? "  −" : "  +") : ""}
                    </tspan>
                  </text>
                </g>
              );
            },
          )}
          <g transform={`translate(${center},${height / 2})`}>
            <rect x="-70" y="-140" width="140" height="280" fill="#354762" />
            {focus && (
              <foreignObject x="-65" y="-125" width="130" height="110">
                <div className="flex h-full items-end justify-center text-center text-sm leading-tight font-semibold text-[#fff]">
                  {focus.name}
                </div>
              </foreignObject>
            )}
            {(focus
              ? [["", focus.value]]
              : [
                  ["Receipts", receipts],
                  ["Net borrowing", total - receipts],
                  ["Expenditure", total],
                ]
            ).map(([label, value], i) => (
              <text
                key={label}
                textAnchor="middle"
                y={focus ? -8 : i * 77 - 84}
                fill="white"
                fontSize="13"
              >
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
