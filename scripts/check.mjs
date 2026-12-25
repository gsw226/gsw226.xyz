#!/usr/bin/env node
// Opens the page in headless Chrome at three widths, saves screenshots and fails on anything broken.
//   node scripts/check.mjs [screenshot folder]      (CHROME=<path> to use another browser)
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const out = resolve(process.argv[2] ?? join(tmpdir(), "page-shots"));
mkdirSync(out, { recursive: true });
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2" };
const server = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  try {
    const body = readFileSync(join(root, path === "/" ? "index.html" : path));
    res.writeHead(200, { "content-type": types[extname(path) || ".html"] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0, "127.0.0.1");
await new Promise((ok) => server.once("listening", ok));
const origin = `http://127.0.0.1:${server.address().port}`;

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const profile = mkdtempSync(join(tmpdir(), "page-check-"));
const chrome = spawn(process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
const exited = new Promise((ok) => chrome.once("exit", ok));
let failed = 0;

try {
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !(existsSync(portFile) && readFileSync(portFile, "utf8").includes("\n")); i++) await sleep(100);
  const [port, path] = readFileSync(portFile, "utf8").trim().split("\n");
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = no)));
  let seq = 0;
  const waiting = new Map(), listeners = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (!m.id) return listeners.get(m.sessionId)?.(m);
    const [ok, no] = waiting.get(m.id);
    m.error ? no(new Error(m.error.message)) : ok(m.result);
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => (waiting.set(++seq, [ok, no]), ws.send(JSON.stringify({ id: seq, method, params, sessionId }))));

  await Promise.all([[360, 780], [768, 1024], [1280, 800]].map(async ([width, height]) => {
    const lines = [`\n${width}x${height}`];
    const check = (ok, what) => (lines.push(`${ok ? "ok  " : "FAIL"} ${what}`), ok || failed++);
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const page = (method, params) => send(method, params, sessionId);
    const run = async (expression) => {
      const r = await page("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
      return r.result.value;
    };
    const errors = [], bad = [], outside = [], urls = new Map();
    let bytes = 0;
    listeners.set(sessionId, ({ method, params: p }) => {
      if (method === "Runtime.exceptionThrown") errors.push(p.exceptionDetails.text);
      if (method === "Runtime.consoleAPICalled" && p.type === "error") errors.push("console.error");
      if (method === "Log.entryAdded" && p.entry.level === "error") errors.push(p.entry.text);
      if (method === "Network.requestWillBeSent") urls.set(p.requestId, p.request.url);
      if (method === "Network.requestWillBeSent" && !p.request.url.startsWith(origin)) outside.push(p.request.url);
      if (method === "Network.responseReceived" && p.response.status >= 400) bad.push(p.response.url);
      if (method === "Network.loadingFailed") bad.push(`${p.errorText} ${urls.get(p.requestId)}`);
      if (method === "Network.loadingFinished") bytes += p.encodedDataLength;
    });
    for (const d of ["Runtime", "Log", "Network", "Page", "DOM", "CSS"]) await page(`${d}.enable`);
    await page("Emulation.setFocusEmulationEnabled", { enabled: true });
    await page("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: width < 768 ? 3 : 2, mobile: width < 768 });
    await page("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: width === 768 ? "reduce" : "no-preference" }] });
    await page("Page.navigate", { url: `${origin}/` });
    for (let i = 0; i < 100 && !(await run("document.readyState === 'complete' && location.href !== 'about:blank'").catch(() => false)); i++) await sleep(50);
    await run("document.fonts.ready.then(() => 0)");
    await sleep(300);
    check(bytes < 1e6, `first load ${Math.round(bytes / 1000)} kB`);

    const layout = await run(`({ over: document.documentElement.scrollWidth - innerWidth,
      cut: [...document.querySelectorAll("h1,h2,p,a,figcaption")].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 0.5 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline"; }).map((e) => e.textContent) })`);
    check(layout.over <= 0 && !layout.cut.length, `no sideways scroll, no cut text ${layout.cut}`);

    // Text must come from the bundled fonts only: a fallback means a character is missing from them.
    const { root: doc } = await page("DOM.getDocument");
    const { nodeIds } = await page("DOM.querySelectorAll", { nodeId: doc.nodeId, selector: "h1,h2,p,a,figcaption" });
    const fonts = new Set();
    for (const nodeId of nodeIds) for (const f of (await page("CSS.getPlatformFontsForNode", { nodeId })).fonts) fonts.add(`${f.familyName}${f.isCustomFont ? "" : " (system)"}`);
    check(fonts.size === 2 && ![...fonts].some((f) => f.endsWith("(system)")), `fonts: ${[...fonts].join(", ")}`);

    const contrast = await run(`(() => { const lum = (c) => { const [r, g, b] = c.match(/[\\d.]+/g).map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      return Math.min(...[...document.querySelectorAll("h1,h2,p,a,figcaption")].map((e) => 1.05 / (lum(getComputedStyle(e).color) + 0.05))); })()`);
    check(contrast >= 4.5, `lowest contrast on white ${contrast.toFixed(2)}`);
    check(await run(`[...document.images].every((i) => i.alt)`), "every image has a description");

    // Keyboard only: Tab through everything, Enter or Space on each photo button.
    const press = async (key, code, text) => {
      await page("Input.dispatchKeyEvent", { type: "keyDown", key, code: key === " " ? "Space" : key, windowsVirtualKeyCode: code, text });
      await page("Input.dispatchKeyEvent", { type: "keyUp", key, code: key === " " ? "Space" : key, windowsVirtualKeyCode: code });
    };
    const stops = [], total = await run(`document.querySelectorAll("a,button").length`);
    let picks = 0;
    for (let i = 0; i < total; i++) {
      await press("Tab", 9);
      const at = await run(`(() => { const e = document.activeElement; return { tag: e.tagName, name: e.href ?? e.dataset.photo, ring: getComputedStyle(e).outlineStyle }; })()`);
      if (at.ring === "none") check(false, `no focus ring on ${at.name}`);
      stops.push(at.name);
      if (at.tag !== "BUTTON") continue;
      await (picks % 2 ? press("Enter", 13, "\r") : press(" ", 32, " "));
      await sleep(350);
      const shown = await run(`(() => { const p = document.getElementById("photo"), on = document.querySelectorAll('.picks [aria-pressed="true"]');
        return p.complete && p.naturalWidth === 1600 && getComputedStyle(p).opacity === "1" && on.length === 1 && on[0] === document.activeElement
          && p.src === new URL(on[0].dataset.photo, location).href && p.alt === on[0].dataset.alt && document.getElementById("caption").textContent === on[0].firstElementChild.alt; })()`);
      if (shown) picks++;
      if (picks === 5) await run("document.getElementById('photo').scrollIntoView()"), writeFileSync(join(out, `${width}-pick5.png`), Buffer.from((await page("Page.captureScreenshot")).data, "base64"));
    }
    check(new Set(stops).size === total, `Tab reaches all ${total} links and buttons`);
    check(picks === 6, `${picks} of 6 photos chosen by keyboard`);
    if (width === 768) check(await run(`getComputedStyle(document.getElementById("photo")).transitionDuration`) === "0s", "no fade with reduced motion");

    await run(`document.activeElement.blur(); document.querySelector(".picks button").click(); scrollTo(0, document.body.scrollHeight)`);
    await sleep(500);
    const tall = await run("scrollTo(0, 0), document.documentElement.scrollHeight");
    await page("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1.5, mobile: width < 768 });
    const { data } = await page("Page.captureScreenshot", { captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: tall, scale: 1 } });
    writeFileSync(join(out, `${width}.png`), Buffer.from(data, "base64"));
    check(await run("[...document.images].every((i) => i.complete && i.naturalWidth)"), "all images loaded");
    check(!errors.length, `console errors: ${errors.length} ${errors}`);
    check(!bad.length, `failed requests: ${bad.length} ${bad}`);
    check(!outside.length, `outside requests: ${outside.length} ${outside}`);
    console.log(lines.join("\n"));
    await send("Target.closeTarget", { targetId });
  }));
} finally {
  chrome.kill();
  await exited;
  server.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(failed ? `\n${failed} failed` : `\nall ok, screenshots in ${out}`);
process.exit(failed ? 1 : 0);
