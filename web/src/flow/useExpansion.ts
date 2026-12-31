import { useLayoutEffect, useRef, useState } from "react";

export function useExpansion(open: ReadonlySet<string>) {
  const current = useRef(new Map<string, number>());
  const [progress, setProgress] = useState(new Map<string, number>());
  useLayoutEffect(() => {
    const from = current.current;
    const ids = new Set([...from.keys(), ...open]);
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 360;
    const start = performance.now();
    let frame: number;
    function tick(now: number) {
      const t = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
      const eased = t * t * (3 - 2 * t);
      const next = new Map<string, number>();
      for (const id of ids) {
        const initial = from.get(id) ?? 0;
        if (open.has(id) || t < 1) {
          next.set(id, initial + (Number(open.has(id)) - initial) * eased);
        }
      }
      current.current = next;
      setProgress(next);
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      }
    }
    if (ids.size) {
      tick(start);
    }
    return () => cancelAnimationFrame(frame);
  }, [open]);
  return progress;
}
