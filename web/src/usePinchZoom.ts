import { useLayoutEffect, useRef, type RefObject } from "react";

function distance(touches: TouchList) {
  const [a, b] = [touches[0], touches[1]];
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
}

export function usePinchZoom(
  view: RefObject<HTMLDivElement | null>,
  zoom: number,
  setZoom: (value: number) => void,
) {
  const pending = useRef<{
    x: number;
    y: number;
    clientX: number;
    clientY: number;
    scale: number;
  } | null>(null);
  const scale = useRef(zoom);
  useLayoutEffect(() => {
    scale.current = zoom;
    const anchor = pending.current;
    const el = view.current;
    if (!anchor || !el) return;
    pending.current = null;
    const bounds = el.querySelector("svg")!.getBoundingClientRect();
    el.scrollLeft += bounds.left + anchor.x * zoom - anchor.clientX;
    el.scrollTop += bounds.top + anchor.y * zoom - anchor.clientY;
  }, [zoom]);

  useLayoutEffect(() => {
    const el = view.current!;
    let previous = 0;
    function pinch(clientX: number, clientY: number, factor: number) {
      const bounds = el.querySelector("svg")!.getBoundingClientRect();
      const next = Math.min(
        5,
        Math.max(Math.min(0.25, scale.current), (pending.current?.scale ?? scale.current) * factor),
      );
      if (next === scale.current) {
        pending.current = null;
        setZoom(next);
        return;
      }
      pending.current = {
        x: (clientX - bounds.left) / scale.current,
        y: (clientY - bounds.top) / scale.current,
        clientX,
        clientY,
        scale: next,
      };
      setZoom(next);
    }
    function wheel(e: WheelEvent) {
      if (!e.ctrlKey) return;
      e.preventDefault();
      pinch(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.01));
    }
    function start(e: TouchEvent) {
      previous = e.touches.length === 2 ? distance(e.touches) : 0;
    }
    function move(e: TouchEvent) {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      const a = e.touches[0],
        b = e.touches[1],
        current = distance(e.touches);
      if (previous && current)
        pinch((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2, current / previous);
      previous = current;
    }
    // Desktop Safari emits gesture events instead of ctrl-wheel for trackpad pinches.
    let lastScale = 1;
    function gesture(event: Event) {
      if (previous || !("scale" in event) || typeof event.scale !== "number") return;
      event.preventDefault();
      const bounds = el.getBoundingClientRect();
      const x = event instanceof MouseEvent ? event.clientX : bounds.left + bounds.width / 2;
      const y = event instanceof MouseEvent ? event.clientY : bounds.top + bounds.height / 2;
      if (event.type === "gesturechange" && lastScale) pinch(x, y, event.scale / lastScale);
      lastScale = event.scale;
    }
    const controller = new AbortController();
    const { signal } = controller;
    el.addEventListener("gesturestart", gesture, { passive: false, signal });
    el.addEventListener("gesturechange", gesture, { passive: false, signal });
    el.addEventListener("wheel", wheel, { passive: false, signal });
    el.addEventListener("touchstart", start, { signal });
    el.addEventListener("touchmove", move, { passive: false, signal });
    el.addEventListener("touchend", start, { signal });
    return () => controller.abort();
  }, [view, setZoom]);
  return pending;
}
