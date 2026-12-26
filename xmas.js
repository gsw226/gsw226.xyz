// The Christmas layer: the pull cord between night and morning, falling snow, lying snow and the two pixel scenes.
(() => {
  const root = document.documentElement;
  const base = new URL(".", document.currentScript.src);
  const themeColor = document.querySelector('meta[name="theme-color"]');
  try {
    localStorage.removeItem("season"); // left by the cord when it still turned the whole layer off
  } catch {}
  if (root.dataset.season !== "xmas") {
    themeColor.content = "#ffffff";
    document.querySelector('link[rel="icon"]').href = new URL("favicon.svg", base).href;
    return;
  }
  const cord = document.querySelector(".cord");
  const sign = document.querySelector(".sign");
  // Read only when it changes: Chrome drops the change event if .matches is read just before it.
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let still = reduced.matches;

  const TICK = 80; // ms between steps, 12.5 a second: the snow hops instead of gliding
  const CELL = 4; // px per dot of lying snow
  // flakes: far, middle, near. clump: snow shaken off, which has to show against the page.
  // edge: the outline of lying snow, where white would be lost against a white page and plate.
  const LOOKS = {
    night: { page: "#0C1222", snow: "#F2F5FA", shade: "#A9BBDC", clump: "#F2F5FA", flakes: ["#5A698F", "#93A2C8", "#C9D3E8"], share: 1 },
    day: { page: "#F1F4F9", snow: "#FFFFFF", shade: "#C9D3E8", edge: "#B4C0D8", clump: "#B4C0D8", flakes: ["#D5DDEC", "#C9D3E8", "#B4C0D8"], share: 0.6 },
  };
  const look = () => LOOKS[root.dataset.time];

  // Same numbers on every visit (mulberry32).
  const random = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };

  // ---- falling snow ----
  const sky = document.createElement("canvas");
  sky.className = "snow";
  sky.ariaHidden = "true";
  const air = sky.getContext("2d");
  const rnd = random(1224);
  // Three depths: the nearer, the fewer, bigger, clearer and faster.
  const FAR = { size: 2, fall: 1, spread: 0.6, drift: 0.5, color: 0 };
  const MID = { size: 3, fall: 2, spread: 1, drift: 1, color: 1 };
  const NEAR = { size: 4, fall: 4, spread: 1, drift: 2, color: 2 };
  const DEPTHS = [NEAR, FAR, MID, FAR, FAR, MID, FAR, MID];
  // x and y are 0..1 until the first layout.
  const flakes = Array.from({ length: 90 }, (_, i) => {
    const depth = DEPTHS[i % DEPTHS.length];
    return { ...depth, x: rnd(), y: rnd(), fall: depth.fall + rnd() * depth.spread };
  });
  let count = 0, time = 0;
  const falling = () => flakes.slice(0, count * look().share);

  function fitSky() {
    const w = innerWidth, h = innerHeight;
    if (!w || !h || (sky.width === w && sky.height === h && count)) return;
    const kx = count ? w / sky.width : w, ky = count ? h / sky.height : h;
    for (const f of flakes) f.x *= kx, f.y *= ky;
    sky.width = w;
    sky.height = h;
    count = Math.min(90, Math.max(40, Math.round((w * h) / 12000)));
    drawSnow(); // a resized canvas is empty
  }

  function drawSnow() {
    air.clearRect(0, 0, sky.width, sky.height);
    const colors = look().flakes; // read the look once a step, not once a flake
    for (const f of falling()) {
      air.fillStyle = colors[f.color];
      air.fillRect(Math.floor(f.x), Math.floor(f.y), f.size, f.size);
    }
  }

  function snowfall() {
    const { width: w, height: h } = sky;
    time++;
    const wind = Math.sin(time / 97) + 0.6 * Math.sin(time / 41 + 2);
    for (const f of falling()) {
      f.y += f.fall;
      f.x = (f.x + wind * f.drift + w) % w;
      if (f.y > h) f.y = -f.size, f.x = rnd() * w;
    }
    drawSnow();
  }

  // ---- lying snow ----
  // Per dot along an edge: how high the snow lies and how far it hangs over. Uneven mounds that run
  // out at both ends, over an even lip with a few short drips.
  function drift(n, max, seed) {
    const next = random(seed), drip = [];
    const a = next() * 6, b = next() * 6;
    while (drip.length < n) {
      for (let run = 5 + next() * 14; run > 0; run--) drip.push(1);
      for (let run = 2 + next() * 2; run > 0; run--) drip.push(2);
    }
    return Array.from({ length: n }, (_, i) => {
      const mound = 0.5 + 0.32 * Math.sin(i / 9 + a) + 0.18 * Math.sin(i / 3.7 + b);
      return [Math.min(2 + Math.round(mound * (max - 2)), i + 1, n - i), i && i < n - 1 ? drip[i] : 0];
    });
  }

  function makePile(host, max, seed) {
    const canvas = document.createElement("canvas");
    canvas.className = "pile";
    canvas.ariaHidden = "true";
    host.append(canvas);
    const pile = { stage: 4, columns: [], canvas };
    pile.draw = () => {
      const n = Math.floor(host.clientWidth / CELL);
      if (!n) return;
      if (n !== pile.columns.length) pile.columns = drift(n, max, seed);
      canvas.width = n;
      canvas.height = max + 2;
      canvas.style.cssText = `left:0;top:${-max * CELL}px;width:${n * CELL}px;height:${(max + 2) * CELL}px`;
      const g = canvas.getContext("2d");
      const { snow, shade, edge } = look();
      const heights = pile.columns.map(([t]) => Math.round((t * pile.stage) / 4));
      pile.columns.forEach(([, d], x) => {
        const up = heights[x], down = Math.min(d, Math.max(0, pile.stage - 2));
        if (!up) return;
        g.fillStyle = snow;
        g.fillRect(x, max - up, 1, up + down);
        g.fillStyle = shade;
        g.fillRect(x, max + down - 1, 1, 1);
        if (!edge) return;
        // The top dot, carried down to the lower neighbour so the steps stay joined.
        const lower = Math.min(heights[x - 1] ?? 0, heights[x + 1] ?? 0);
        g.fillStyle = edge;
        g.fillRect(x, max - up, 1, Math.max(1, up - lower));
      });
    };
    new ResizeObserver(pile.draw).observe(host);
    return pile;
  }

  const signPile = makePile(sign, 4, 7);
  const piles = [signPile, ...[...document.querySelectorAll(".plate")].map((plate, i) => makePile(plate, 5, 31 + i))];

  // ---- shaking the sign ----
  const shake = document.createElement("button");
  shake.type = "button";
  shake.className = "shake";
  shake.setAttribute("aria-label", "눈 털기");
  const fall = document.createElement("canvas");
  fall.className = "fall";
  fall.ariaHidden = "true";
  fall.width = fall.height = 0; // a canvas starts at 300x150, wider than a small screen has room for
  sign.append(shake, fall);
  let clumps = [], regrow;

  function setStage(stage) {
    signPile.stage = stage;
    signPile.draw();
  }
  function grow() {
    setStage(signPile.stage + 1);
    if (signPile.stage < 4) regrow = setTimeout(grow, 5000);
  }
  shake.addEventListener("click", () => {
    clearTimeout(regrow);
    if (still) {
      setStage(0);
      regrow = setTimeout(setStage, 400, 4);
      return;
    }
    const n = signPile.columns.length, side = 8, stage = signPile.stage;
    fall.width = n + side * 2;
    fall.height = 48;
    fall.style.cssText = `left:${-side * CELL}px;top:${-4 * CELL}px;width:${fall.width * CELL}px;height:${fall.height * CELL}px`;
    for (let x = 0; x < n && stage; x++) {
      if (rnd() < 0.3 + stage * 0.12) clumps.push({ x: x + side, y: 4 - Math.ceil(rnd() * stage), vx: ((x / n - 0.5) * 1.2 + rnd() - 0.5) * 0.8, vy: -rnd(), life: 14 + rnd() * 18 });
    }
    setStage(0);
    sign.firstElementChild.animate([{ transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "none" }], { duration: TICK * 3, easing: "steps(3, jump-none)" });
    regrow = setTimeout(grow, 5000);
  });

  function dropClumps() {
    if (!clumps.length) return;
    const g = fall.getContext("2d");
    g.clearRect(0, 0, fall.width, fall.height);
    clumps = clumps.filter((c) => --c.life > 0 && c.y < fall.height);
    for (const c of clumps) {
      c.vy = Math.min(2, c.vy + 0.3);
      c.x += c.vx;
      c.y += c.vy;
      g.fillStyle = c.life < 6 ? look().shade : look().clump;
      g.fillRect(Math.round(c.x), Math.round(c.y), 1, 1);
    }
  }

  // ---- scenes: the still is in the page, the video joins when the scene comes near ----
  // Night and morning are two videos of one loop. Only the look on the page is loaded and played, both while they fade.
  const FADE = 700; // ms, a little over the fade in xmas.css
  const scenes = [...document.querySelectorAll(".scene")].map((box) => ({ box, near: false, seen: false, videos: {} }));
  let fading;

  function addVideo(s, time) {
    const layer = s.box.querySelector(`.${time}`), v = document.createElement("video");
    v.muted = v.loop = v.playsInline = true;
    v.ariaHidden = "true";
    v.poster = layer.querySelector("img").src;
    v.src = new URL(layer.dataset.video, base).href;
    v.addEventListener("loadedmetadata", () => root.dataset.time === time && follow(s));
    layer.append(v);
    return v;
  }
  // Puts the video of the look on the page where the other one is.
  function follow({ videos: { night, day } }) {
    const [v, other] = root.dataset.time === "day" ? [day, night] : [night, day];
    if (v?.readyState && other?.readyState) v.currentTime = other.currentTime;
  }

  const watch = (key, rootMargin) => {
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) scenes.find((s) => s.box === e.target)[key] = e.isIntersecting;
      runScenes();
    }, { rootMargin });
    for (const s of scenes) observer.observe(s.box);
  };

  function runScenes() {
    const now = root.dataset.time;
    for (const s of scenes) {
      if (still) {
        for (const v of Object.values(s.videos)) v.remove();
        s.videos = {};
        continue;
      }
      if (s.near) s.videos[now] ??= addVideo(s, now);
      for (const [time, v] of Object.entries(s.videos)) {
        if ((time === now || fading) && s.seen && !document.hidden) v.play().catch(() => {}); // refused autoplay leaves the still
        else v.pause();
      }
    }
  }

  // ---- night and morning ----
  let ticking;
  function refresh() {
    cord.setAttribute("aria-pressed", root.dataset.time === "day");
    themeColor.content = look().page;
    for (const pile of piles) pile.draw();
    if (!still && !sky.isConnected) document.body.prepend(sky), fitSky();
    if (still) sky.remove(), clumps = [], fall.width = 0;
    else drawSnow();
    clearInterval(ticking);
    if (!still && !document.hidden) ticking = setInterval(() => (snowfall(), dropClumps()), TICK);
    runScenes();
  }

  cord.hidden = false;
  cord.addEventListener("click", () => {
    const time = (root.dataset.time = root.dataset.time === "day" ? "night" : "day");
    root.classList.add("turned"); // from here on the looks fade
    try {
      localStorage.setItem("time", time);
    } catch {} // storage can be blocked; the switch still works for this visit
    cord.classList.remove("pulled");
    cord.offsetWidth; // restart the animation
    cord.classList.add("pulled");
    scenes.forEach(follow);
    clearTimeout(fading);
    fading = setTimeout(() => ((fading = 0), runScenes()), FADE);
    refresh();
  });
  // The cord sways once for someone who has never pulled it.
  setTimeout(() => {
    try {
      if (still || localStorage.getItem("time")) return;
    } catch { return; }
    const steps = [0, 2, -2, 2, -2, 0].map((x) => ({ transform: `translateX(${x}px)`, easing: "steps(1)" }));
    cord.firstElementChild.animate(steps, TICK * 8);
  }, 1000);
  addEventListener("resize", () => sky.isConnected && fitSky());
  document.addEventListener("visibilitychange", refresh);
  reduced.addEventListener("change", () => ((still = reduced.matches), refresh()));
  watch("near", "300px 0px");
  watch("seen", "0px");
  refresh();
})();
