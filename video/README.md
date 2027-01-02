# Data calculation video

The animated walkthrough embedded on the **Data calculation** section of the Methodology page.

- Source: `video/data-calculation.html` — deterministic timeline with `window.renderAt(seconds)`.
- Output: `web/public/video/data-calculation.mp4` and `web/public/video/data-calculation-poster.jpg`.
- The 59-second timeline covers the calculation, the build checks, and the differences left visible.
- `window.DURATION` in the HTML is the single source of truth; `render.mjs` reads it.
- Requires: Node 26+, Google Chrome, and `ffmpeg`.

Rebuild:

```sh
node video/render.mjs
```

Preview a few stills:

```sh
node video/render.mjs --stills=1.6,12.8,29 --dir=/tmp/ukpf-stills
```

The video uses the State Pension example from the 2025–26 Country and Regional Analysis
publication. Update the regional values in `data-calculation.html` (and the total assertion in the
script) if the source edition changes. The total should remain `£146,005,027,000`.
