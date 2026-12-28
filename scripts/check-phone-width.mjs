// Fails if any page is wider than a phone screen (sideways scroll).
//
//   npm run build && npm run check:phone                 starts the built site itself
//   BASE_URL=https://canyoubeatwellington.nz npm run check:phone   checks a running site
//
// Runs in CI after the build. Drives the Chrome that's already installed
// (GitHub's runners have one) over its DevTools protocol, so there's no
// browser-testing dependency. CHROME_PATH overrides where to find it.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const WIDTHS = [320, 360, 390, 412];
const PORT = 3210;
const BASE = (process.env.BASE_URL ?? `http://localhost:${PORT}`).replace(/\/$/, "");

// Pages with a [param] need real examples here. 2026 has the most on it;
// 2020 has no votes card, so it lays out differently.
const EXAMPLES = { "/wrapped/[year]": ["/wrapped/2026", "/wrapped/2020"] };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(what, fn, timeoutMs = 60_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const value = await Promise.resolve().then(fn).catch(() => null);
    if (value) return value;
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${what}`);
}

// Every page.tsx is picked up automatically, so a new page can't be missed.
function findPages() {
  return readdirSync("src/app", { recursive: true })
    .map((f) => `/${f.replaceAll("\\", "/")}`)
    .filter((f) => f.endsWith("/page.tsx"))
    .map((f) => f.slice(0, -"/page.tsx".length) || "/")
    .sort()
    .flatMap((route) => {
      if (!route.includes("[")) return [route];
      if (!EXAMPLES[route]) throw new Error(`Add example URLs for ${route} to EXAMPLES in scripts/check-phone-width.mjs`);
      return EXAMPLES[route];
    });
}

function findChrome() {
  const found = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].find((p) => p && existsSync(p));
  if (!found) throw new Error("Chrome not found. Set CHROME_PATH.");
  return found;
}

// Runs in the page. Switches off the overflow-x-clip safety net first, so it
// can't hide a real problem, then lists what sticks out (skipping anything
// inside its own scroll area, which is allowed to be wide).
function measure() {
  const style = document.createElement("style");
  style.textContent = ".overflow-x-clip{overflow-x:visible!important}";
  document.head.append(style);
  const root = document.documentElement;
  const width = root.clientWidth;
  const contained = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflowX !== "visible") return true;
    }
    return false;
  };
  const culprits =
    root.scrollWidth <= width
      ? []
      : [...document.body.querySelectorAll("*")]
          .filter((el) => el.getBoundingClientRect().right > width + 0.5 && !contained(el))
          .slice(0, 5)
          .map((el) => {
            const text = el.textContent.trim().replace(/\s+/g, " ").slice(0, 60);
            return `<${el.tagName.toLowerCase()} class="${el.getAttribute("class") ?? ""}"> ${text}`;
          });
  return {
    status: performance.getEntriesByType("navigation")[0]?.responseStatus,
    width,
    scrollWidth: root.scrollWidth,
    culprits,
  };
}

const pages = findPages();
const profile = mkdtempSync(join(tmpdir(), "phone-width-"));
const children = [];
let failures = 0;

try {
  if (!process.env.BASE_URL) {
    children.push(spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { stdio: "inherit" }));
  }
  await waitFor(BASE, async () => (await fetch(`${BASE}/about`)).ok);

  children.push(
    spawn(
      findChrome(),
      [
        "--headless=new",
        "--remote-debugging-port=0",
        `--user-data-dir=${profile}`,
        "--no-first-run",
        // Only the site itself loads: no analytics hits from this check.
        `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE ${new URL(BASE).hostname}, EXCLUDE 127.0.0.1`,
        ...(process.env.CI ? ["--no-sandbox"] : []),
        "about:blank",
      ],
      { stdio: "ignore" },
    ),
  );
  const debugPort = await waitFor("Chrome", () => readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]);
  const tab = await waitFor("a Chrome tab", async () =>
    (await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json()).find((t) => t.type === "page"),
  );

  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error("Couldn't connect to Chrome"));
  });
  const pending = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    // Chrome also sends events, which have no id
    const settle = pending.get(message.id);
    if (typeof settle !== "function") return;
    settle(message);
    pending.delete(message.id);
  };
  let nextId = 0;
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
      socket.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) =>
    (await send("Runtime.evaluate", { expression, returnByValue: true })).result.value;

  for (const page of pages) {
    for (const width of WIDTHS) {
      await send("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: 1, mobile: true });
      await send("Page.navigate", { url: "about:blank" });
      await send("Page.navigate", { url: BASE + page });
      await waitFor(`${page} to load`, () =>
        evaluate(`location.href !== "about:blank" && document.readyState === "complete"`),
      );
      await sleep(700); // charts draw in the browser after load
      const result = await evaluate(`(${measure})()`);
      const ok = result?.status === 200 && result.width === width && result.scrollWidth <= width;
      if (ok) {
        console.log(`ok    ${page} at ${width}px`);
        continue;
      }
      failures++;
      console.error(
        result?.status === 200
          ? `FAIL  ${page} at ${width}px: page is ${result.scrollWidth}px wide`
          : `FAIL  ${page} at ${width}px: HTTP ${result?.status}`,
      );
      result?.culprits.forEach((c) => console.error(`        ${c}`));
    }
  }
} catch (error) {
  failures++;
  console.error(error);
} finally {
  await Promise.all(
    children.map((child) => {
      if (child.exitCode !== null) return null;
      const exited = new Promise((r) => child.once("exit", r));
      child.kill();
      return Promise.race([exited, sleep(5000)]);
    }),
  );
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

console.log(failures ? `\n${failures} failed.` : "\nNo page scrolls sideways.");
process.exit(failures ? 1 : 0);
