import { useSyncExternalStore } from "react";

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
