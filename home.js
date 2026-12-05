// Home page (BioReason-style): token mosaic hero, cards, recordings catalogue. Data: /bundle/manifest.json.
const $ = s => document.querySelector(s);
const within = (iv, t) => iv.find(([a, b]) => t >= a && t < b);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const COLS = 40, ROWS = 22;                                  // the model's patch grid for a 640 x 360 frame
const HERO = "glenda_v_2171_s_40-744";                        // quiet for 6 s, then the lesion comes into view
const m = await fetch("bundle/manifest.json", { cache: "no-store" }).then(r => r.json());
const scenes = m.scenes.filter(s => s.group.startsWith("endo_"));
const byId = Object.fromEntries(scenes.map(s => [s.id, s]));
const track = s => s.tracks[s.tracks.length - 1];             // operations: the two-adapter average

/* ---------- hero: the frame as the model's 880 patches ---------- */
{
  const root = $("#mosaic"), video = root.querySelector("video"), cv = root.querySelector("canvas"), g = cv.getContext("2d");
  const small = document.createElement("canvas"); small.width = COLS; small.height = ROWS;
  const sg = small.getContext("2d", { willReadFrequently: true });
  const s = byId[HERO], tr = track(s);
  const born = Array.from({ length: COLS * ROWS }, () => Math.random() * 1400);   // intro: patches appear one by one
  const t0 = performance.now();
  let glow = new Float32Array(COLS * ROWS);
  video.src = "bundle/" + s.video;
  if (!reduce) video.play().catch(() => {});
  root.querySelector(".peek").onclick = e => {
    const on = root.classList.toggle("show-video");
    e.target.textContent = on ? "Show the model's view" : "Show the video";
  };
  function draw() {
    const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const t = Math.min(s.duration, video.currentTime * s.time_scale), i = Math.min(tr.p.length - 1, Math.floor(t / tr.dt));
    const on = !!within(tr.alerts, t), b = on && tr.boxes ? tr.boxes[i] : null;
    let px = null;
    if (video.readyState >= 2) { sg.drawImage(video, 0, 0, COLS, ROWS); px = sg.getImageData(0, 0, COLS, ROWS).data; }
    const cw = W / COLS, ch = H / ROWS, age = reduce ? 1e9 : performance.now() - t0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const k = r * COLS + c;
      const appear = Math.max(0, Math.min(1, (age - born[k]) / 400));
      if (!appear) continue;
      const L = px ? (0.299 * px[4 * k] + 0.587 * px[4 * k + 1] + 0.114 * px[4 * k + 2]) / 255 : 0.35;
      const inBox = b && c + 0.5 >= b[0] * COLS && c + 0.5 <= b[2] * COLS && r + 0.5 >= b[1] * ROWS && r + 0.5 <= b[3] * ROWS;
      glow[k] += ((inBox ? 1 : 0) - glow[k]) * 0.12;                                // ease patches in and out of blue
      const rad = Math.min(cw, ch) * 0.46 * (0.18 + 0.82 * L) * appear * (1 + 0.15 * glow[k]);
      const grey = 150 - 70 * L;
      const R = grey + (37 - grey) * glow[k], G = grey + (125 - grey) * glow[k], B = grey + 30 * (1 - glow[k]) + (224 - grey - 30) * glow[k];
      g.fillStyle = `rgba(${R | 0},${G | 0},${B | 0},${0.35 + 0.6 * Math.max(L, glow[k])})`;
      g.beginPath(); g.arc(c * cw + cw / 2, r * ch + ch / 2, Math.max(0.6, rad), 0, 6.2832); g.fill();
    }
    root.querySelector(".state").innerHTML = `MODEL VIEW · ${COLS * ROWS} PATCHES · ${t.toFixed(1)} S · ` +
      (on ? "<b>LESION IN VIEW</b>" : "WATCHING, NOTHING FLAGGED");
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

/* ---------- closing texture: a still frame of patches ---------- */
{
  const cv = $("#endTex"), g = cv.getContext("2d");
  const paint = () => {
    const W = cv.clientWidth, H = cv.clientHeight, dpr = devicePixelRatio || 1; cv.width = W * dpr; cv.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const step = 18;
    for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) {
      const n = Math.random(), blue = Math.random() < 0.025;
      g.fillStyle = blue ? "rgba(37,125,224,0.8)" : `rgba(150,150,150,${0.15 + 0.35 * n})`;
      g.beginPath(); g.arc(x, y, 1.2 + 3 * n * (blue ? 1.4 : 1), 0, 6.2832); g.fill();
    }
  };
  paint(); addEventListener("resize", paint);
}

/* ---------- cards: poster frames ---------- */
document.querySelectorAll(".pic[data-thumb]").forEach(el => {
  const img = new Image(); img.alt = ""; img.src = `bundle/media/thumbs/${el.dataset.thumb}.jpg`; el.prepend(img);
  if (el.dataset.box) {                                       // box at the poster time (alert start + 1 s)
    const s = byId[el.dataset.box], tr = track(s), t = Math.min(s.duration - 0.5, tr.alerts[0][0] + 1);
    const b = tr.boxes[Math.min(tr.boxes.length - 1, Math.floor(t / tr.dt))], d = document.createElement("div");
    if (!b) return;
    d.className = "b"; Object.assign(d.style, { left: b[0] * 100 + "%", top: b[1] * 100 + "%", width: (b[2] - b[0]) * 100 + "%", height: (b[3] - b[1]) * 100 + "%" });
    el.append(d);
  }
});

/* ---------- recordings catalogue ---------- */
const TAG = s => s.group === "endo_operative" ? ["not labelled", "miss"]
  : { flagged: ["flagged", "hit"], missed: ["missed", "miss"], quiet: ["quiet", "quiet"], "false alarm": ["false alarm", "fa"] }[s.badge] || [s.badge, ""];
const SRC = s => s.id.startsWith("al_") ? "AutoLaparo" : "GLENDA";
const video = $("#dVideo"), lb = $("#dBox"), pill = $("#dPill");
let cur = null, group = "all";
function list() {
  const shown = scenes.filter(s => group === "all" || s.group === group);
  $("#items").innerHTML = shown.map(s => {
    const [t, c] = TAG(s);
    return `<button class="item" data-id="${s.id}" aria-current="${cur && cur.id === s.id}"><img src="bundle/media/thumbs/${s.id}.jpg" alt="" loading="lazy">
      <div><b>${s.title.split(",").pop().trim().replace(/^\w/, x => x.toUpperCase())}<span class="tag ${c}">${t}</span></b><span>${SRC(s)} · ${s.meta}</span></div></button>`;
  }).join("");
  document.querySelectorAll(".item").forEach(b => b.onclick = () => open(b.dataset.id));
}
function open(id) {
  cur = byId[id];
  $("#dTitle").textContent = cur.title; $("#dMeta").textContent = cur.meta;
  video.src = "bundle/" + cur.video;
  video.onloadedmetadata = () => { if (!reduce) video.play().catch(() => {}); };
  const facts = cur.facts.filter(f => !["Updates", "Timing", "Playback"].includes(f[0]));
  $("#acc").innerHTML = facts.map(([k, v], n) => `<details${n ? "" : " open"}><summary><i>${String(n + 1).padStart(2, "0")}.</i>${k}</summary><p>${v}</p></details>`).join("") +
    `<details><summary><i>${String(facts.length + 1).padStart(2, "0")}.</i>Source</summary><p>${SRC(cur)}</p></details>`;
  document.querySelectorAll(".item").forEach(b => b.setAttribute("aria-current", b.dataset.id === id));
}
function tick() {
  if (cur && video.videoWidth) {
    const tr = track(cur), t = Math.min(cur.duration, video.currentTime * cur.time_scale), i = Math.min(tr.p.length - 1, Math.floor(t / tr.dt));
    const on = !!within(tr.alerts, t), b = on && tr.boxes ? tr.boxes[i] : null;
    pill.classList.toggle("on", on); pill.textContent = on ? "Lesion in view" : "Watching";
    if (b) {
      const S = video.parentElement, W = S.clientWidth, H = S.clientHeight, k = Math.min(W / video.videoWidth, H / video.videoHeight);
      const w = video.videoWidth * k, h = video.videoHeight * k, ox = (W - w) / 2, oy = (H - h) / 2;
      Object.assign(lb.style, { left: ox + b[0] * w + "px", top: oy + b[1] * h + "px", width: (b[2] - b[0]) * w + "px", height: (b[3] - b[1]) * h + "px" });
    }
    lb.hidden = !b;
  }
  requestAnimationFrame(tick);
}
document.querySelectorAll(".filters button").forEach(b => b.onclick = () => {
  group = b.dataset.g; document.querySelectorAll(".filters button").forEach(x => x.setAttribute("aria-pressed", x === b)); list();
});
document.querySelectorAll("[data-open]").forEach(a => a.addEventListener("click", () => open(a.dataset.open)));
list(); open(HERO); tick();

/* ---------- intro: the model's view fills the screen, then dissolves as you scroll ---------- */
{
  const sec = $("#intro"), cv = sec.querySelector("canvas"), g = cv.getContext("2d"), mark = sec.querySelector(".mark"), cue = sec.querySelector(".cue");
  const src = $("#mosaic video");
  const sm = document.createElement("canvas"); sm.width = COLS; sm.height = ROWS;
  const sg = sm.getContext("2d", { willReadFrequently: true });
  const cut = Float32Array.from({ length: COLS * ROWS }, () => Math.random());    // the order in which dots leave
  const born = Float32Array.from({ length: COLS * ROWS }, () => Math.random() * 1200);
  const t0 = performance.now();
  function frame() {
    const r = sec.getBoundingClientRect(), H0 = innerHeight;
    const p = Math.max(0, Math.min(1, -r.top / (0.75 * Math.max(1, r.height))));   // 0 at the top, 1 when three quarters have scrolled by
    if (r.bottom > 0) {
      const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
      if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      let px = null;
      if (src.readyState >= 2) { sg.drawImage(src, 0, 0, COLS, ROWS); px = sg.getImageData(0, 0, COLS, ROWS).data; }
      const cw = W / COLS, ch = H / ROWS, age = performance.now() - t0;
      for (let rr = 0; rr < ROWS; rr++) for (let c = 0; c < COLS; c++) {
        const k = rr * COLS + c;
        const appear = Math.max(0, Math.min(1, (age - born[k]) / 500));
        const leave = Math.max(0, Math.min(1, (0.2 + 0.8 * cut[k] - p) / 0.2));     // dots drop out in random order; the last leave at the end
        const a = appear * leave; if (a <= 0) continue;
        const L = px ? (0.299 * px[4 * k] + 0.587 * px[4 * k + 1] + 0.114 * px[4 * k + 2]) / 255 : 0.4;
        const drift = (1 - leave) * 18;
        g.fillStyle = `rgba(${150 - 70 * L | 0},${150 - 70 * L | 0},${160 - 60 * L | 0},${(0.3 + 0.6 * L) * a})`;
        g.beginPath(); g.arc(c * cw + cw / 2, rr * ch + ch / 2 - drift, Math.max(0.6, Math.min(cw, ch) * 0.44 * (0.18 + 0.82 * L) * a), 0, 6.2832); g.fill();
      }
      mark.style.opacity = String(Math.max(0, 1 - p * 1.6));
      cue.style.opacity = String(Math.max(0, 1 - p * 5));
    }
    requestAnimationFrame(frame);
  }
  if (!reduce) requestAnimationFrame(frame);
}

/* ---------- sections fade in as they come into view ---------- */
{
  const els = document.querySelectorAll(".reveal");
  if (reduce || !("IntersectionObserver" in window)) els.forEach(e => e.classList.add("in"));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
    els.forEach(e => io.observe(e));
  }
  document.querySelectorAll(".cards .card").forEach((c, k) => { c.style.transition = `opacity 0.7s ease ${0.12 * k}s, transform 0.7s ease ${0.12 * k}s`; });
}
