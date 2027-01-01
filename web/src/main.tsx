import { createRoot } from "react-dom/client";

import { App } from "./App";

import "./style.css";

const root = document.getElementById("root");
if (!root) {
  throw new Error("Missing root element");
}
createRoot(root).render(<App />);

if (
  import.meta.env.PROD &&
  import.meta.env.VITE_POSTHOG_PROJECT_TOKEN &&
  import.meta.env.VITE_POSTHOG_API_HOST
) {
  const load = () => {
    void import("./analytics").then(({ initAnalytics }) => initAnalytics()).catch(() => {});
  };
  const schedule = () => {
    const idle: typeof window.requestIdleCallback | undefined = window.requestIdleCallback;
    if (idle) {
      idle.call(window, load, { timeout: 3000 });
    } else {
      window.setTimeout(load, 0);
    }
  };
  if (document.readyState === "complete") {
    schedule();
  } else {
    window.addEventListener("load", schedule, { once: true });
  }
}
