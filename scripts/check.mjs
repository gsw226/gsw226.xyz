#!/usr/bin/env node
// Opens the page in headless Chrome at many widths, at night, in the morning and after the season,
// saves screenshots and fails on anything broken.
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
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".mp4": "video/mp4", ".woff2": "font/woff2" };
const server = createServer(async (req, res) => {
  const { pathname: path, search } = new URL(req.url, "http://localhost");
  // A slow connection: the page is there before its styles.
  if (path === "/xmas.css" && req.headers.referer?.endsWith("?slow")) await sleep(400);
  // Like GitHub Pages: 404.html for anything missing, and byte ranges for video.
  const file = join(root, path === "/" ? "index.html" : path);
  const found = existsSync(file) && extname(file);
  let body = readFileSync(found ? file : join(root, "404.html"));
  // The page as it is after the season, when the README's one attribute is gone.
  if (search === "?after") body = Buffer.from(body.toString().replace(' data-season="xmas"', ""));
  const head = { "content-type": types[found ? extname(file) : ".html"] ?? "application/octet-stream", "accept-ranges": "bytes" };
  const range = found && /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
  if (!range) return res.writeHead(found ? 200 : 404, head).end(body);
  const from = +range[1], to = range[2] ? +range[2] : body.length - 1;
  res.writeHead(206, { ...head, "content-range": `bytes ${from}-${to}/${body.length}` }).end(body.subarray(from, to + 1));
}).listen(0, "127.0.0.1");
await new Promise((ok) => server.once("listening", ok));
const origin = `http://127.0.0.1:${server.address().port}`;

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const profile = mkdtempSync(join(tmpdir(), "page-check-"));
const chrome = spawn(process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "--mute-audio", "about:blank"], { stdio: "ignore" });
const exited = new Promise((ok) => chrome.once("exit", ok));
let failed = 0;

// Runs in the page: WCAG contrast of text and of the drawn controls against what they sit on.
const CONTRAST = `(() => {
  const lum = (c) => { const [r, g, b] = c.match(/[\\d.]+/g).map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const back = lum(getComputedStyle(document.documentElement).backgroundColor);
  const ratio = (c) => { const [a, b] = [lum(c), back].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); };
  const shown = (s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length);
  const low = (list) => list.sort((a, b) => a[1] - b[1])[0];
  return {
    text: low(shown("h1,h2,p,a,figcaption").map((e) => [e.textContent.slice(0, 16), ratio(getComputedStyle(e).color)])),
    drawn: low([...shown(".mark,.cord path").map((e) => [e.getAttribute("class") ?? "cord", ratio(getComputedStyle(e).fill)]),
      ...shown('.picks [aria-pressed="true"]').map((e) => ["chosen photo", ratio(getComputedStyle(e, "::after").borderTopColor)])]),
  };
})()`;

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

  // One page in its own browser context, so saved choices never leak from one run to another.
  // The look comes from the visitor's clock, so the clock is set: "night" is 22:00, "day" is 9:00.
  async function open({ name, width, height, look = "night", hour = look === "day" ? 9 : 22, saved = {}, scale = width < 768 ? 3 : 2, reduce = false, url = "/" }) {
    if (look === "after") url += "?after";
    const lines = [`\n${name}`];
    const check = (ok, what) => (lines.push(`${ok ? "ok  " : "FAIL"} ${what}`), ok || failed++);
    const { browserContextId } = await send("Target.createBrowserContext");
    const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const page = (method, params) => send(method, params, sessionId);
    const run = async (expression) => {
      const r = await page("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
      return r.result.value;
    };
    // Waits until an expression in the page, or a function here, is true. False after 10 s.
    const until = async (test) => {
      for (const end = Date.now() + 10_000; Date.now() < end; await sleep(40)) {
        if (await (typeof test === "string" ? run(test).catch(() => false) : test())) return true;
      }
      lines.push(`     gave up waiting for ${String(test).slice(0, 90)}`);
      return false;
    };
    // Waits on the page's own clock: any shorter timer of the page has had its turn by then, however busy the computer is.
    const pageTime = (ms) => run(`new Promise((ok) => setTimeout(ok, ${ms}))`);
    const errors = [], bad = [], outside = [], urls = new Map(), got = new Map();
    let bytes = 0;
    listeners.set(sessionId, ({ method, params: p }) => {
      if (method === "Runtime.exceptionThrown") errors.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text);
      if (method === "Runtime.consoleAPICalled" && p.type === "error") errors.push("console.error");
      if (method === "Log.entryAdded" && p.entry.level === "error" && p.entry.url !== origin + url) errors.push(`${p.entry.text} ${p.entry.url}`);
      if (method === "Network.requestWillBeSent") urls.set(p.requestId, p.request.url);
      if (method === "Network.requestWillBeSent" && !p.request.url.startsWith(origin)) outside.push(p.request.url);
      if (method === "Network.responseReceived") got.set(p.response.url.slice(origin.length), p.response.status);
      if (method === "Network.responseReceived" && p.response.status >= 400 && p.type !== "Document") bad.push(p.response.url);
      // The browser itself drops and reopens video downloads as it buffers.
      if (method === "Network.loadingFailed" && !(p.canceled && urls.get(p.requestId)?.endsWith(".mp4"))) bad.push(`${p.errorText} ${urls.get(p.requestId)}`);
      if (method === "Network.loadingFinished" && !urls.get(p.requestId)?.endsWith(".mp4")) bytes += p.encodedDataLength;
    });
    for (const d of ["Runtime", "Log", "Network", "Page", "DOM", "CSS"]) await page(`${d}.enable`);
    await page("Emulation.setFocusEmulationEnabled", { enabled: true });
    await page("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: width < 768 });
    const motion = (value) => page("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value }] });
    await motion(reduce ? "reduce" : "no-preference");
    // Notes when the cord is moved by a script, and through which positions.
    await page("Page.addScriptToEvaluateOnNewDocument", { source: `window.sways = []; const animate = Element.prototype.animate;
      Element.prototype.animate = function (frames, options) { if (this.closest(".cord")) sways.push({ at: performance.now(), frames }); return animate.call(this, frames, options); };` });
    // The clock, what is saved from before, every colour the page is painted in at first, and every fade that starts.
    await page("Page.addScriptToEvaluateOnNewDocument", { source: `Date.prototype.getHours = () => ${hour};
      if (!sessionStorage.seeded) { sessionStorage.seeded = 1; Object.assign(localStorage, ${JSON.stringify(saved)}); }
      window.fades = []; addEventListener("transitionrun", (e) => fades.push(e.propertyName));
      window.painted = new Set(); (function look(n) { if (document.body) painted.add(getComputedStyle(document.documentElement).backgroundColor); if (n) requestAnimationFrame(() => look(n - 1)); })(30);` });
    const settle = async () => {
      await until("document.readyState === 'complete' && location.href !== 'about:blank' && !window.leaving");
      await run("document.fonts.ready.then(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))))");
      await until(`[...document.images].every((i) => { const r = i.getBoundingClientRect(); return !r.width || r.top > innerHeight || r.bottom < 0 || i.complete && i.naturalWidth; })`);
    };
    const reload = async () => (await run("window.leaving = true, location.reload()"), await settle());
    await page("Page.navigate", { url: origin + url });
    await settle();

    const press = async (key) => {
      const [code, text] = { Tab: [9], Enter: [13, "\r"], " ": [32, " "] }[key];
      for (const type of ["keyDown", "keyUp"]) await page("Input.dispatchKeyEvent", { type, key, code: key === " " ? "Space" : key, windowsVirtualKeyCode: code, text: type === "keyDown" ? text : undefined });
    };
    const click = async (x, y) => {
      for (const type of ["mousePressed", "mouseReleased"]) await page("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
    };
    const resize = (w) => page("Emulation.setDeviceMetricsOverride", { width: w, height, deviceScaleFactor: scale, mobile: false });
    const shoot = async (file, full) => {
      const clip = full && { x: 0, y: 0, width, height: await run("scrollTo(0, 0), document.documentElement.scrollHeight"), scale: 1 };
      if (full) await page("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1.5, mobile: width < 768 });
      const { data } = await page("Page.captureScreenshot", full ? { captureBeyondViewport: true, clip } : {});
      writeFileSync(join(out, file), Buffer.from(data, "base64"));
    };
    const common = async () => {
      // Against the width asked for: on a phone innerWidth grows along with whatever sticks out.
      const layout = await run(`({ wide: document.documentElement.scrollWidth,
        cut: [...document.querySelectorAll("h1,h2,p,a,figcaption")].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > ${width} + 0.5 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline"; }).map((e) => e.textContent) })`);
      check(layout.wide === width && !layout.cut.length, `no sideways scroll, no cut text (${layout.wide} of ${width}) ${layout.cut}`);
      // Text must come from the bundled fonts only: a fallback means a character is missing from them.
      const { root: doc } = await page("DOM.getDocument");
      const { nodeIds } = await page("DOM.querySelectorAll", { nodeId: doc.nodeId, selector: "h1,h2,p,a,figcaption" });
      const fonts = new Set();
      for (const nodeId of nodeIds) for (const f of (await page("CSS.getPlatformFontsForNode", { nodeId })).fonts) fonts.add(`${f.familyName}${f.isCustomFont ? "" : " (system)"}`);
      check(fonts.size === 2 && ![...fonts].some((f) => f.endsWith("(system)")), `fonts: ${[...fonts].join(", ")}`);
      const { text, drawn } = await run(CONTRAST);
      check(text[1] >= 4.5, `lowest text contrast ${text[1].toFixed(2)} (${text[0]})`);
      check(drawn[1] >= 3, `lowest contrast of drawn parts ${drawn[1].toFixed(2)} (${drawn[0]})`);
    };
    const finish = async () => {
      check(!errors.length, `console errors: ${errors.length} ${errors}`);
      check(!bad.length, `failed requests: ${bad.length} ${bad}`);
      check(!outside.length, `outside requests: ${outside.length} ${outside}`);
      console.log(lines.join("\n"));
      await send("Target.disposeBrowserContext", { browserContextId });
    };
    return { check, run, until, pageTime, press, click, resize, shoot, common, finish, reload, motion, got, bytes: () => bytes };
  }

  const STATE = `[document.documentElement.dataset.time, localStorage.getItem("time"), document.querySelector(".cord").getAttribute("aria-pressed"), document.querySelector('meta[name="theme-color"]').content, getComputedStyle(document.documentElement).colorScheme].join()`;
  const state = (time, saved) => `${time},${saved ? time : ""},${time === "day" ? "true,#F1F4F9,light" : "false,#0C1222,dark"}`;
  const COLOR = { night: "rgb(12, 18, 34)", day: "rgb(241, 244, 249)" };
  const other = { night: "day", day: "night" };
  const video = (clip, look) => `/pixel/${clip}${look === "day" ? "-day" : ""}.mp4`;
  // The pictures a visitor sees: one per scene, as wide as the page from 560 to 1120px, whole from 560px up.
  const scenesFit = (width) => `(() => {
    const seen = [...document.querySelectorAll(".scene img")].filter((i) => getComputedStyle(i).visibility === "visible").map((i) => i.getBoundingClientRect());
    const w = Math.min(1120, Math.max(560, ${width}));
    return seen.length === 2 && seen.every((r, i) => Math.abs(r.width - w) < 0.1 && Math.abs(r.height - w * [400, 280][i] / 1120) < 0.1
      && Math.abs(r.left - (${width} - w) / 2) <= 1 && (${width} < 560 || r.left >= 0 && r.right <= ${width} + 0.1));
  })()`;
  // How many dots of a canvas are painted.
  const dots = (selector) => `(() => { const c = document.querySelector("${selector}"); return c.width && c.getContext("2d").getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 3 && v).length; })()`;

  async function wholePage(width, height, look) {
    const xmas = look !== "after", tag = `${width}-${look}`;
    const { check, run, until, pageTime, press, click, shoot, common, finish, reload, got, bytes } = await open({ name: `${width}x${height} ${look}`, width, height, look });
    if (xmas) check((await run(STATE)) === state(look), `opens by the clock (${await run(STATE)})`);
    if (xmas) check((await run("[...painted].join()")) === COLOR[look] && !(await run("fades.length")), `one colour and no fade from the first frame on (${await run("[...painted, ...fades].join()")})`);
    check(bytes() < 1e6, `first load without video ${Math.round(bytes() / 1000)} kB`);
    await common();
    check(await run(`[...document.images].every((i) => i.alt)`), "every image has a description");

    if (xmas) {
      check(await run(scenesFit(width)), "scenes fit the page");
      const playing = `[...document.querySelectorAll(".scene video")].map((v) => !v.paused && v.currentTime > 0)`;
      const hash = `document.querySelector(".snow").toDataURL()`;
      for (const [i, clip] of ["hero", "lamp"].entries()) {
        await run(`document.querySelectorAll(".scene")[${i}].scrollIntoView({ block: "center" })`);
        check(await until(`${playing}[${i}]`), `${clip} plays on screen`);
        check(got.get(video(clip, look).replace("mp4", "png")) === 200 && [200, 206].includes(got.get(video(clip, look))), `${clip} still and video load`);
        const files = await run(`(() => { const s = document.querySelectorAll(".scene")[${i}], v = s.querySelector("video"); return [v.videoWidth + "x" + v.videoHeight, ...[...s.querySelectorAll("img")].map((m) => m.naturalWidth + "x" + m.naturalHeight)]; })()`);
        check(files.length === 3 && files.every((f) => f === ["1680x600", "1680x420"][i]), `${clip} files are ${files}`);
        const [x, y] = await run(`(() => { const r = document.querySelectorAll(".scene")[${i}].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
        await click(x, y);
        const at = await run(`document.querySelectorAll(".scene video")[${i}].currentTime`);
        await pageTime(200);
        check((await run(playing))[i] && (await until(`document.querySelectorAll(".scene video")[${i}].currentTime !== ${at}`)), `${clip} goes on when it is clicked`);
      }
      check(!["hero", "lamp"].some((clip) => got.has(video(clip, other[look]))), `the ${other[look]} videos are not loaded`);
      check(await until(`${playing}[0] === false`), "hero pauses off screen");
      check(await run(`[...document.querySelectorAll("canvas, video")].every((e) => e.closest("[aria-hidden=true]"))`), "canvases and videos are hidden from screen readers");
      const before = await run(hash);
      check(await until(`${JSON.stringify(before)} !== ${hash}`), "snow moves");
      const resized = await run(`(() => {
        const filled = (w) => { Object.defineProperty(window, "innerWidth", { configurable: true, value: w }); dispatchEvent(new Event("resize")); return ${dots(".snow")}; };
        const real = innerWidth, seen = [filled(real - 40), filled(0), filled(real)];
        return seen;
      })()`);
      check(resized.every((n) => n > 100), `snow stays through a resize and an empty window (${resized} dots)`);
      const pretend = (hidden) => run(`Object.defineProperty(document, "hidden", { configurable: true, get: () => ${hidden} }), document.dispatchEvent(new Event("visibilitychange"))`);
      await pretend(true);
      const frozen = await run(hash);
      await pageTime(300);
      check(frozen === (await run(hash)) && !(await run(playing)).includes(true), "snow and video stop in a hidden tab");
      await pretend(false);
      check(await until(`${JSON.stringify(frozen)} !== ${hash} && ${playing}[1]`), "and go on when it is shown again");
      await shoot(`${tag}-end.png`);
      await run("document.body.tabIndex = -1, document.body.focus(), document.body.removeAttribute('tabindex')"); // Tab starts from the top again, not from the last click
    } else {
      check(await run(`!document.querySelector(".snow, .pile, .shake, video") && [...document.querySelectorAll(".scene, .cord")].every((e) => !e.getClientRects().length)`), "nothing seasonal shows, no cord");
      check(await run(`getComputedStyle(document.documentElement).backgroundColor === "rgb(255, 255, 255)" && document.querySelector('meta[name="theme-color"]').content === "#ffffff" && document.querySelector('link[rel="icon"]').href.endsWith("/favicon.svg")`), "white page, everyday icon");
      await run("scrollTo(0, document.body.scrollHeight)");
    }

    // The cord sways once on a first visit.
    if (xmas) await until("sways.length");
    const sways = await run("sways");
    if (xmas) check(sways.length === 1 && sways[0].at > 900 && sways[0].frames.length <= 7 && sways[0].frames.every((f) => Math.abs(parseFloat(/\((.*)\)/.exec(f.transform)?.[1] ?? 0)) <= 2), `cord sways once on a first visit, after ${Math.round(sways[0]?.at)} ms`);
    await run("scrollTo(0, 0)");
    await shoot(`${tag}-top.png`);

    // Keyboard only: Tab through everything, Enter or Space on each photo button.
    const stops = [], total = await run(`[...document.querySelectorAll("a,button")].filter((e) => e.getClientRects().length).length`);
    let picks = 0;
    for (let i = 0; i < total; i++) {
      await press("Tab");
      const at = await run(`(() => { const e = document.activeElement; return { photo: !!e.dataset.photo, index: [...document.querySelectorAll("a,button")].indexOf(e), name: e.href ?? e.dataset.photo ?? e.getAttribute("aria-label"), ring: getComputedStyle(e).outlineStyle }; })()`);
      if (at.ring === "none") check(false, `no focus ring on ${at.name}`);
      stops.push(at.index);
      if (at.name === "눈 털기") {
        const snow = dots(".sign .pile");
        const full = await run(snow);
        await press("Enter");
        const none = await run(snow);
        await until(`${dots(".fall")} > 0`);
        await shoot(`${tag}-shake.png`);
        await until(`${snow} > 0`);
        const some = await run(snow);
        check(full > 20 && none === 0 && some > 0 && some < full, `snow shaken off by keyboard, lying again bit by bit (${full}, ${none}, ${some} dots)`);
      }
      if (!at.photo) continue;
      await press(picks % 2 ? "Enter" : " ");
      const shown = await until(`(() => { const p = document.getElementById("photo"), on = document.querySelectorAll('.picks [aria-pressed="true"]');
        return p.complete && p.naturalWidth === 1600 && getComputedStyle(p).opacity === "1" && on.length === 1 && on[0] === document.activeElement
          && p.src === new URL(on[0].dataset.photo, location).href && p.alt === on[0].dataset.alt && document.getElementById("caption").textContent === on[0].firstElementChild.alt; })()`);
      if (shown) picks++;
      if (picks === 5) await run("document.getElementById('photo').scrollIntoView()"), await shoot(`${tag}-pick5.png`);
    }
    check(new Set(stops).size === total, `Tab reaches all ${total} links and buttons`);
    check(picks === 6, `${picks} of 6 photos chosen by keyboard`);

    await run(`document.activeElement.blur(); document.querySelector(".picks button").click(); scrollTo(0, document.body.scrollHeight)`);
    check(await until(`[...document.images].every((i) => !i.getClientRects().length || i.complete && i.naturalWidth) && getComputedStyle(document.getElementById("photo")).opacity === "1"`), "all images loaded");
    await shoot(`${tag}.png`, true);
    if (!xmas) check(![...got.keys()].some((u) => u.startsWith("/pixel/")), "scenes are not loaded");

    if (!xmas) return finish();

    // The cord, by keyboard: the other look fades in, its video joins in step, and it is there after a reload.
    const there = other[look], clip = (time) => `document.querySelector(".scene .${time} video")`;
    const shows = (time) => `getComputedStyle(document.documentElement).backgroundColor === "${COLOR[time]}" && getComputedStyle(document.querySelector(".scene .${time}")).visibility === "visible" && getComputedStyle(document.querySelector(".scene .day")).opacity === "${time === "day" ? 1 : 0}" && getComputedStyle(document.querySelector(".scene .${other[time]}")).visibility === "hidden"`;
    const label = await run(`(({ ariaLabel, offsetWidth, offsetHeight }) => [ariaLabel, Math.min(offsetWidth, offsetHeight) >= 44].join())(document.querySelector(".cord"))`);
    check(label === "불 켜기,true", `cord is named and big enough (${label})`);
    await run(`document.querySelector(".scene").scrollIntoView({ block: "center" })`);
    await until(`!${clip(look)}.paused`);
    await run(`fades = [], document.querySelector(".cord").focus({ preventScroll: true })`);
    await press(" ");
    check((await run(STATE)) === state(there, true) && (await until(shows(there))), `cord turns the page to ${there} (${await run(STATE)})`);
    const fades = await run("[...new Set(fades)]");
    check(["--bg", "opacity"].every((p) => fades.includes(p)), `with a fade (${fades})`);
    check((await until(`${clip(there)}?.currentTime > 0 && !${clip(there)}.paused && ${clip(look)}.paused`)) && got.has(video("hero", there)), `the ${there} video loads and plays, the ${look} one stops`);
    await common();
    await shoot(`${tag}-turned.png`);
    // Back again, now with both loaded: this one starts where the other one is.
    await run(`${clip(look)}.addEventListener("seeking", () => { const d = Math.abs(${clip(look)}.currentTime - ${clip(there)}.currentTime); window.apart = Math.min(d, 8 - d); })`);
    await press("Enter");
    await until("window.apart !== undefined");
    const apart = await run("window.apart");
    check(apart < 0.15, `night and morning are in step (${apart?.toFixed(3)} s apart)`);
    check(await until(shows(look)), `and back to ${look}`);
    await press(" ");
    await reload();
    check((await run(STATE)) === state(there, true) && (await run("[...painted].join()")) === COLOR[there], `${there} is kept after a reload (${await run(STATE)})`);
    await until("performance.now() > 1500");
    await pageTime(0);
    check(await run("!sways.length"), "cord hangs still for someone who has chosen before");
    await finish();
  }

  // What is saved wins over the clock, and the old switch's choice is forgotten.
  async function savedChoice(hour, saved, time, url) {
    const { check, run, finish } = await open({ name: `${hour}:00, saved ${JSON.stringify(saved)}, ${url}`, width: 768, height: 600, hour, saved, url });
    const seen = await run(`[document.documentElement.dataset.time, [...painted].join(), localStorage.getItem("season")]`);
    check(seen[0] === time && seen[1] === COLOR[time] && seen[2] === null, `opens as ${seen[0]}`);
    await finish();
  }

  async function slowStyles(look) {
    const { check, run, finish } = await open({ name: `768x1024 ${look}, late styles`, width: 768, height: 1024, look, url: "/?slow" });
    check(!(await run("fades.length")), `nothing fades in on opening (${await run("fades.join()")})`);
    await finish();
  }

  async function between(width, look) {
    const { check, run, common, shoot, finish } = await open({ name: `${width}x900 ${look}`, width, height: 900, look, scale: 1 });
    await common();
    check(await run(scenesFit(width)), "scenes fit the page");
    await shoot(`${width}-${look}-top.png`);
    await finish();
  }

  async function dragged(look) {
    const { check, run, until, resize, finish } = await open({ name: `dragged from 540 to 1160, ${look}`, width: 800, height: 900, look, scale: 1 });
    await until(`document.querySelector(".scene video")?.currentTime > 0`);
    await run(`window.first = document.querySelector(".scene video")`);
    const wrong = [];
    for (let w = 540; w <= 1160; w += 31) {
      await resize(w);
      await until(`innerWidth === ${w}`);
      if (!(await run(`${scenesFit(w)} && document.documentElement.scrollWidth === ${w} && first.isConnected && !first.paused && first.readyState > 1`))) wrong.push(w);
    }
    check(!wrong.length, `scenes follow the window and keep playing ${wrong}`);
    await finish();
  }

  async function reducedMotion() {
    const { check, run, until, pageTime, motion, finish, got } = await open({ name: "768x1024 xmas, reduced motion", width: 768, height: 1024, reduce: true });
    const stills = [];
    for (const [i, clip] of ["hero", "lamp"].entries()) {
      await run(`document.querySelectorAll(".scene")[${i}].scrollIntoView()`);
      stills.push(await until(() => got.get(`/pixel/${clip}.png`) === 200));
    }
    check(!stills.includes(false), "stills load");
    check(await run(`getComputedStyle(document.getElementById("photo")).transitionDuration`) === "0s", "no fade between photos");
    const pile = dots(".sign .pile"), full = await run(pile);
    const gone = await run(`document.querySelector(".shake").click(), ${pile}`);
    check(gone === 0 && (await until(`${pile} === ${full}`)), "shaken snow goes and comes back at once");
    await until("performance.now() > 1500");
    await pageTime(0);
    check(await run("!sways.length"), "cord hangs still");
    check(![...got.keys()].some((u) => u.endsWith(".mp4")), "no video is requested");
    const turned = await run(`(document.querySelector(".cord").click(), [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.querySelector(".scene .day")).opacity, getComputedStyle(document.querySelector(".scene .night")).visibility].join())`);
    check(turned === `${COLOR.day},1,hidden`, `cord turns the page at once (${turned})`);
    await pageTime(300);
    check(![...got.keys()].some((u) => u.endsWith(".mp4")) && (await run(`!document.querySelector(".snow, video")`)), "still no video, no snow");

    // Turned on while snow is falling off the sign.
    await run("scrollTo(0, 0)");
    await motion("no-preference");
    await until(`!!document.querySelector(".snow")`);
    await run(`document.querySelector(".shake").click()`);
    const flying = await until(`${dots(".fall")} > 0`);
    await motion("reduce");
    await until(`!document.querySelector(".snow")`);
    check(flying && (await run(dots(".fall"))) === 0, "falling clumps go when motion is turned off");
    await finish();
  }

  // The smallest screens, before anything is pressed.
  async function narrow(width, look, url) {
    const { check, run, common, finish } = await open({ name: `${width}x568 ${look} ${url}`, width, height: 568, look, url });
    await common();
    check(await run(`[...document.querySelectorAll("canvas")].every((c) => c.hasAttribute("width") && c.hasAttribute("height"))`), "no canvas is left at its default size");
    await finish();
  }

  // After the season nothing saved brings the layer back.
  async function afterSeason(url) {
    const { check, run, finish } = await open({ name: `1280x800 after the season, ${url}`, width: 1280, height: 800, look: "after", saved: { season: "xmas", time: "day" }, url });
    check(await run(`!document.documentElement.dataset.season && !document.documentElement.dataset.time && !document.querySelector(".cord").getClientRects().length && !document.querySelector("canvas")`), "plain page, no cord");
    await finish();
  }

  async function missing(look) {
    const { check, run, until, press, shoot, common, finish, got } = await open({ name: `360x780 404 ${look}`, width: 360, height: 780, look, url: "/no/such/page" });
    check(got.get("/no/such/page") === 404, "answers 404");
    await common();
    check(await run(`document.querySelector("main a").href === location.origin + "/" && !!document.querySelector(".snow")`), "leads back to the first page");
    await shoot(`404-360-${look}.png`);
    await run(`document.querySelector(".cord").focus()`);
    await press("Enter");
    check((await run(STATE)) === state(other[look], true) && (await until(`getComputedStyle(document.documentElement).backgroundColor === "${COLOR[other[look]]}"`)), "cord works here too");
    await finish();
    const wide = await open({ name: `1280x800 404 ${look}`, width: 1280, height: 800, look, url: "/no/such/page" });
    await wide.common();
    await wide.shoot(`404-1280-${look}.png`);
    await wide.finish();
  }

  const urls = ["/", "/no/such/page"];
  const jobs = [reducedMotion];
  for (const look of ["night", "day", "after"]) {
    for (const [w, h] of [[360, 780], [768, 1024], [1280, 800]]) jobs.push(() => wholePage(w, h, look));
    for (const width of [320, 280]) for (const url of urls) jobs.push(() => narrow(width, look, url));
    if (look === "after") continue;
    jobs.push(() => missing(look), () => dragged(look), () => slowStyles(look));
    for (const width of [600, 900, 1100, 1920]) jobs.push(() => between(width, look));
  }
  for (const url of urls) {
    jobs.push(() => afterSeason(url));
    for (const [hour, saved, time] of [[9, { time: "night", season: "off" }, "night"], [22, { time: "day" }, "day"], [22, { time: "?" }, "night"], [5, {}, "night"], [6, {}, "day"], [17, {}, "day"], [18, {}, "night"]]) jobs.push(() => savedChoice(hour, saved, time, url));
  }
  // Eight pages at a time.
  await Promise.all(Array.from({ length: 8 }, async () => { while (jobs.length) await jobs.shift()(); }));
} finally {
  chrome.kill();
  await exited;
  server.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(failed ? `\n${failed} failed` : `\nall ok, screenshots in ${out}`);
process.exit(failed ? 1 : 0);
