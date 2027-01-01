import posthog from "posthog-js";

const projectToken = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;
const apiHost = import.meta.env.VITE_POSTHOG_API_HOST;

if (import.meta.env.PROD && projectToken && apiHost) {
  posthog.init(projectToken, {
    api_host: apiHost,
    defaults: "latest",
    autocapture: false,
    capture_pageview: { path: true, search: true, hash: true },
    capture_pageleave: true,
    disable_capture_url_hashes: false,
    disable_session_recording: true,
    disable_surveys: true,
    capture_performance: false,
    capture_dead_clicks: false,
    capture_exceptions: false,
    capture_heatmaps: false,
    person_profiles: "never",
    respect_dnt: true,
  });
}
