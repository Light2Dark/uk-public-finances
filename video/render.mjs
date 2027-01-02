import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "video/data-calculation.html");
const publicDir = join(root, "web/public/video");
const fps = 30;
const width = 1920;
const height = 1080;
const chrome = process.env.CHROME_BIN ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const args = process.argv.slice(2);
const stillsArg = args.find((arg) => arg.startsWith("--stills="));
const stillsDirArg = args.find((arg) => arg.startsWith("--dir="));
const stills = stillsArg ? stillsArg.slice("--stills=".length).split(",").map(Number) : null;
const stillsDir = stillsDirArg ? resolve(stillsDirArg.slice("--dir=".length)) : null;
const port = 9300 + Math.floor(Math.random() * 500);

const profile = mkdtempSync(join(tmpdir(), "ukpf-chrome-"));
let chromeProcess;
let socket;

function wait(ms) {
  return new Promise((resolveWait) => setTimeout(resolveWait, ms));
}

async function waitForJson(url) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return await response.json();
      }
    } catch {
      // Chrome is still starting.
    }
    await wait(150);
  }
  throw new Error("Timed out waiting for Chrome: " + url);
}

async function openPage() {
  chromeProcess = spawn(
    chrome,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--allow-file-access-from-files",
      "--autoplay-policy=no-user-gesture-required",
      `--user-data-dir=${profile}`,
      `--remote-debugging-port=${port}`,
      "--remote-allow-origins=*",
      `--window-size=${width},${height}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const list = await waitForJson(`http://127.0.0.1:${port}/json/list`);
  const page = list.find((target) => target.type === "page") ?? list[0];
  if (!page) {
    throw new Error("Chrome did not open a page target");
  }
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolveOpen, rejectOpen) => {
    socket.addEventListener("open", resolveOpen, { once: true });
    socket.addEventListener("error", rejectOpen, { once: true });
  });
  let nextId = 0;
  const pending = new Map();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolveCall, rejectCall } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) {
        rejectCall(new Error(JSON.stringify(message.error)));
      } else {
        resolveCall(message.result);
      }
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolveCall, rejectCall) => {
      nextId += 1;
      pending.set(nextId, { resolveCall, rejectCall });
      socket.send(JSON.stringify({ id: nextId, method, params }));
    });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send("Page.navigate", { url: "file://" + source });
  await send("Runtime.evaluate", {
    expression: "window.ready",
    awaitPromise: true,
    returnByValue: true,
  });
  return send;
}

function frameExpression(seconds) {
  return `new Promise((resolve) => { window.renderAt(${seconds}); requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))); })`;
}

async function screenshot(send, seconds, format, quality) {
  await send("Runtime.evaluate", {
    expression: frameExpression(seconds),
    awaitPromise: true,
    returnByValue: true,
  });
  const result = await send("Page.captureScreenshot", {
    format,
    ...(format === "jpeg" ? { quality } : {}),
    captureBeyondViewport: false,
    fromSurface: true,
  });
  return Buffer.from(result.data, "base64");
}

function close() {
  try {
    socket?.close();
  } catch {
    // Ignore shutdown errors.
  }
  try {
    chromeProcess?.kill();
  } catch {
    // Ignore shutdown errors.
  }
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // Ignore cleanup errors.
  }
}

try {
  const send = await openPage();
  const durationResult = await send("Runtime.evaluate", {
    expression: "window.DURATION",
    returnByValue: true,
  });
  const duration = durationResult.result.value;
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error("Page did not set a valid window.DURATION");
  }
  if (stills) {
    if (!stillsDir) {
      throw new Error("Pass --dir=<folder> with --stills");
    }
    mkdirSync(stillsDir, { recursive: true });
    for (const seconds of stills) {
      const file = join(stillsDir, `still-${seconds.toFixed(2).padStart(5, "0")}.jpg`);
      writeFileSync(file, await screenshot(send, seconds, "jpeg", 94));
      console.log("wrote", file);
    }
    close();
    process.exit(0);
  }

  const frames = mkdtempSync(join(tmpdir(), "ukpf-frames-"));
  const totalFrames = Math.round(duration * fps);
  const started = Date.now();
  try {
    for (let index = 0; index < totalFrames; index += 1) {
      const seconds = index / fps;
      const file = join(frames, `frame-${String(index).padStart(5, "0")}.jpg`);
      writeFileSync(file, await screenshot(send, seconds, "jpeg", 93));
      if ((index + 1) % 120 === 0 || index === totalFrames - 1) {
        const elapsed = ((Date.now() - started) / 1000).toFixed(0);
        console.log(`frame ${index + 1}/${totalFrames} · ${elapsed}s`);
      }
    }
    mkdirSync(publicDir, { recursive: true });
    const posterFile = join(publicDir, "data-calculation-poster.jpg");
    copyFileSync(join(frames, `frame-${String(Math.round(1.7 * fps)).padStart(5, "0")}.jpg`), posterFile);
    const outputFile = join(publicDir, "data-calculation.mp4");
    await run("ffmpeg", [
      "-y",
      "-framerate",
      String(fps),
      "-i",
      join(frames, "frame-%05d.jpg"),
      "-vf",
      "scale=in_range=full:out_range=limited,format=yuv420p",
      "-c:v",
      "libx264",
      "-preset",
      "slow",
      "-crf",
      "19",
      "-pix_fmt",
      "yuv420p",
      "-color_range",
      "tv",
      "-colorspace",
      "bt709",
      "-color_primaries",
      "bt709",
      "-color_trc",
      "bt709",
      "-movflags",
      "+faststart",
      "-metadata",
      "title=Data calculation — UK Public Finances",
      outputFile,
    ]);
    console.log("wrote", outputFile);
    console.log("wrote", posterFile);
  } finally {
    rmSync(frames, { recursive: true, force: true });
  }
  close();
} catch (error) {
  close();
  console.error(error);
  process.exit(1);
}

function run(command, commandArgs) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(command, commandArgs, { stdio: "inherit" });
    child.on("error", rejectRun);
    child.on("exit", (code) => {
      if (code === 0) {
        resolveRun();
      } else {
        rejectRun(new Error(`${command} exited with code ${code}`));
      }
    });
  });
}
