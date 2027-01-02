import { Maximize2, Minimize2 } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

const desktop = getComputedStyle(document.documentElement)
  .getPropertyValue("--breakpoint-lg")
  .trim();
const narrow = window.matchMedia(`(width < ${desktop})`);
function subscribe(update: () => void) {
  narrow.addEventListener("change", update);
  return () => narrow.removeEventListener("change", update);
}

export function useCompact() {
  return useSyncExternalStore(subscribe, () => narrow.matches);
}

export function useExpandedView() {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!expanded) {
      return;
    }
    function exit(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        setExpanded(false);
      }
    }
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, [expanded]);
  const toggle = (
    <button
      className="explorer-action size-11 shrink-0 justify-center"
      aria-label={expanded ? "Exit full screen" : "Full screen"}
      onClick={() => setExpanded(!expanded)}
    >
      {expanded ? <Minimize2 /> : <Maximize2 />}
    </button>
  );
  return { expanded, toggle };
}
