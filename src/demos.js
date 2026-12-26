/* The small working piece at the top of each project page. Every figure used here comes from the project's own write-up.
   Each entry: { hint, make(root, ctx) → cleanup }. ctx = { still, github }. */
import { lawn } from "./lawn.js";

const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
const $ = (s, r) => r.querySelector(s), $$ = (s, r) => [...r.querySelectorAll(s)];
const press = (group, b) => $$("button", group).forEach(q => q.setAttribute("aria-pressed", q === b));
const inkOf = root => { const s = getComputedStyle(root); return { ink:s.getPropertyValue("--ink").trim(), paper:s.getPropertyValue("--paper").trim(), c:s.getPropertyValue("--c").trim() }; };
/* a canvas that keeps itself sharp and redraws on resize or a change of theme */
function sharp(cv, draw){ const x = cv.getContext("2d"); const fit = () => { const d = Math.min(3, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; cv.width = w * d; cv.height = h * d; x.setTransform(d, 0, 0, d, 0, 0); draw(x, w, h); }; const ro = new ResizeObserver(fit), mo = new MutationObserver(fit), mq = matchMedia("(prefers-color-scheme: dark)"); ro.observe(cv); mo.observe(document.documentElement, { attributes:true, attributeFilter:["data-theme"] }); mq.addEventListener("change", fit); return { x, fit, stop(){ ro.disconnect(); mo.disconnect(); mq.removeEventListener("change", fit); } }; }

/* ---------- BookWithMe: a month, open slots, any time zone ---------- */
function booking(root){
  const HOME = "America/Los_Angeles", ZONES = [["San Jose", HOME], ["New York", "America/New_York"], ["London", "Europe/London"], ["Taipei", "Asia/Taipei"]];
  const now = new Date(), y = now.getFullYear(), mo = now.getMonth(); let zone = HOME, day = null, shift = 0;
  root.append(el(`<div class="dm-card bk"><div class="bk-l"><p class="k">Weekly meeting</p><p class="bk-t">15 minutes</p><p class="mut">Pick a day, then a time. Days with nothing left are gray.</p><div class="dm-seg bk-z" role="group" aria-label="Time zone">${ZONES.map(([n, z], i) => `<button type="button" data-z="${z}" aria-pressed="${!i}">${n}</button>`).join("")}</div></div>
    <div class="bk-m"><div class="bk-mh"><b></b><span><button type="button" class="bk-p" aria-label="Previous month">←</button><button type="button" class="bk-n" aria-label="Next month">→</button></span></div><div class="bk-g"></div></div><div class="bk-s" aria-live="polite"></div></div>`));
  const g = $(".bk-g", root), s = $(".bk-s", root);
  /* 9:00 in San Jose on a given date, as a moment in time */
  const at = (d, min) => { const guess = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, min), p = new Intl.DateTimeFormat("en-US", { timeZone:HOME, hourCycle:"h23", day:"numeric", hour:"numeric" }).formatToParts(guess), h = +p.find(q => q.type === "hour").value, off = ((new Date(guess).getUTCHours() - h) + 24) % 24; return new Date(guess + off * 36e5); };
  const slots = d => d.getDay() % 6 === 0 ? [] : [540, 570, 630, 660, 780, 840, 885, 930, 975].filter((m, i) => ((d.getDate() * 7 + i * 5) % 11) < 5 && at(d, m) > now);
  function month(){
    const first = new Date(y, mo + shift, 1), n = new Date(y, mo + shift + 1, 0).getDate(); $(".bk-mh b", root).textContent = first.toLocaleDateString("en-US", { month:"long", year:"numeric" }); $(".bk-p", root).disabled = shift === 0; $(".bk-n", root).disabled = shift === 2;
    g.innerHTML = ["S","M","T","W","T","F","S"].map(d => `<i>${d}</i>`).join("") + "<i></i>".repeat(first.getDay());
    for (let k = 1; k <= n; k++){ const d = new Date(y, mo + shift, k), b = el(`<button type="button">${k}</button>`); b.disabled = !slots(d).length; b.setAttribute("aria-label", d.toDateString()); b.setAttribute("aria-pressed", !!day && +day === +d); b.addEventListener("click", () => { day = d; month(); times(); }); g.append(b); }
  }
  function times(){
    if (!day){ s.innerHTML = `<p class="mut">No day picked yet.</p>`; return; }
    s.innerHTML = `<p class="k">${day.toLocaleDateString("en-US", { weekday:"long", month:"short", day:"numeric" })}</p><div class="bk-ts"></div>`;
    slots(day).forEach(m => { const when = at(day, m), f = new Intl.DateTimeFormat("en-US", { timeZone:zone, hour:"numeric", minute:"2-digit" }).format(when), other = new Intl.DateTimeFormat("en-CA", { timeZone:zone }).format(when) !== new Intl.DateTimeFormat("en-CA", { timeZone:HOME }).format(when); const b = el(`<button type="button">${f}${other ? "<sup>+1</sup>" : ""}</button>`);
      b.addEventListener("click", () => { s.innerHTML = `<div class="bk-ok"><span class="bk-stamp">Booked</span><p>${new Intl.DateTimeFormat("en-US", { timeZone:zone, month:"short", day:"numeric" }).format(when)}, ${f}</p><p class="mut">Only here on this page. Nothing was sent.</p><button type="button" class="dm-b">Pick again</button></div>`; $(".dm-b", s).addEventListener("click", times); $(".dm-b", s).focus({ preventScroll:true }); }); $(".bk-ts", s).append(b); });
  }
  $(".bk-z", root).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; zone = b.dataset.z; press(e.currentTarget, b); if (!$(".bk-ok", s)) times(); });
  $(".bk-p", root).addEventListener("click", () => { shift--; month(); }); $(".bk-n", root).addEventListener("click", () => { shift++; month(); });
  while (shift < 2 && !Array.from({ length:31 }, (_, k) => new Date(y, mo + shift, k + 1)).some(d => d.getMonth() === (mo + shift) % 12 && slots(d).length)) shift++;
  for (let k = 1; k < 32 && !day; k++){ const d = new Date(y, mo + shift, k); if (d.getMonth() === (mo + shift) % 12 && slots(d).length) day = d; }
  month(); times();
}

/* ---------- notchcode: the notch asks, one key answers ---------- */
function notch(root, { still }){
  const ASK = [
    { t:"Edit Cart.tsx?", s:"src/checkout/Cart.tsx", tag:"+2 −1", diff:[["", "const items = useCart();"], ["-", "const total = sum(items);"], ["+", "const subtotal = sum(items);"], ["+", "const total = applyDiscount(subtotal, code);"], ["", "return <Total value={total} />;"]], done:"Edited Cart.tsx" },
    { t:"Run npm test?", s:"in ~/shop", tag:"Bash", diff:[["", "$ npm test -- --run"]], done:"Ran npm test" },
    { t:"Commit 3 files?", s:"on feature/discounts", tag:"Git", diff:[["", "Cart.tsx"], ["", "discount.ts"], ["", "discount.test.ts"]], done:"Committed 3 files" },
  ];
  root.append(el(`<div class="nt"><div class="nt-screen"><div class="nt-menu"><span>Finder</span><span>File</span><span>Edit</span><span class="nt-r js-hm"></span></div><div class="nt-notch" aria-live="polite"><div class="nt-in"></div></div><div class="nt-term"><p><i>~/shop</i> claude</p><div class="nt-log"></div></div></div><div class="nt-base"></div></div>`));
  const box = $(".nt-notch", root), inn = $(".nt-in", root), log = $(".nt-log", root); let k = 0, open = false, diff = false, timer;
  const fit = () => { box.style.height = Math.max(28, inn.offsetHeight) + "px"; };
  $(".js-hm", root).textContent = new Date().toLocaleTimeString("en-US", { hour:"numeric", minute:"2-digit" });
  const line = (t, c = "") => { const p = document.createElement("p"); p.className = c; p.textContent = t; log.append(p); while (log.children.length > 6) log.firstChild.remove(); };
  function ask(){ const q = ASK[k % ASK.length]; open = true; box.classList.add("open"); box.classList.toggle("diff", diff);
    inn.innerHTML = `<div class="nt-h"><span class="nt-dot"></span><b>${q.t}</b><span>${q.s}</span><em>${q.tag}</em></div>${diff ? `<pre>${q.diff.map(([a, b]) => `<span class="${a === "+" ? "add" : a === "-" ? "del" : ""}">${a || " "} ${b.replace(/</g, "&lt;")}</span>`).join("")}</pre>` : ""}<div class="nt-k"><button type="button" data-k="y"><kbd>⏎</kbd>Allow</button><button type="button" data-k="n"><kbd>⌫</kbd>Deny</button><button type="button" data-k="d" aria-pressed="${diff}"><kbd>D</kbd>${diff ? "Hide" : "Show"} ${k % 3 === 0 ? "diff" : "details"}</button></div>`; fit(); }
  function answer(yes){ if (!open) return; const q = ASK[k % ASK.length]; open = false; diff = false; k++; box.classList.remove("open", "diff"); box.classList.add(yes ? "yes" : "no"); inn.innerHTML = `<span class="nt-dot"></span><span class="nt-w">${yes ? "Working" : "Stopped"}</span>`; fit(); line((yes ? "✓ " : "✕ ") + (yes ? q.done : "Denied. Waiting for you"), yes ? "ok" : "ko"); timer = setTimeout(() => { box.classList.remove("yes", "no"); ask(); }, still() ? 900 : 1700); }
  const toggle = () => { if (open){ diff = !diff; ask(); } };
  inn.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const key = b.dataset.k; key === "d" ? toggle() : answer(key === "y"); if (key === "d") $('[data-k="d"]', inn)?.focus({ preventScroll:true }); });
  /* the keys work while the notch is on screen and nothing else on the page wants them */
  let seen = false; const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold:.5 }); io.observe(box);
  const keys = e => { if (!seen || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.target.closest?.("a,button,input,textarea,[contenteditable]")) return; if (e.key === "Enter"){ e.preventDefault(); answer(true); } else if (e.key === "Backspace"){ e.preventDefault(); answer(false); } else if (e.key.toLowerCase() === "d"){ e.preventDefault(); toggle(); } };
  document.addEventListener("keydown", keys); line("Reading src/checkout"); line("Planning the discount code"); timer = setTimeout(ask, still() ? 0 : 900);
  return () => { document.removeEventListener("keydown", keys); clearTimeout(timer); io.disconnect(); };
}

/* ---------- Ergonomic risk: every window of the test set, sorted by two models ---------- */
function models(root, { still }){
  const M = { lr:{ n:"Logistic regression", acc:"57.7%", m:[[1030, 951], [734, 1268]] }, rf:{ n:"Random forest", acc:"83%", m:[[1682, 299], [374, 1628]] } }, PER = 10;
  root.append(el(`<div class="dm-card er"><div class="er-h"><div class="dm-seg" role="group" aria-label="Model">${Object.entries(M).map(([k, v]) => `<button type="button" data-m="${k}" aria-pressed="${k === "lr"}">${v.n}</button>`).join("")}</div><p class="er-acc tabnum" aria-live="polite"></p></div><div class="er-top"><span>Model says safe</span><span>Model says risky</span></div><canvas class="er-c" role="img"></canvas><p class="mut er-key"><i class="ok"></i>Right <i class="no"></i>Wrong <span>1 dot = ${PER} windows of muscle signal</span></p></div>`));
  let cur = "lr", raf = 0, t0 = 0; const dots = [], cv = $("canvas", root);
  const place = k => { const seen = {}; const out = []; M[k].m.forEach((row, t) => { const n = Math.round((row[0] + row[1]) / PER), a = Math.round(row[0] / PER); for (let i = 0; i < n; i++){ const said = i < a ? 0 : 1, key = t + "" + said; seen[key] = (seen[key] ?? -1) + 1; out.push({ t, said, i:seen[key] }); } }); return out; };
  let from = place("lr"), to = from;
  const spot = (d, w, h) => { const cw = w / 2, ch = h / 2, g = Math.max(6, Math.min(11, (cw - 24) / 17)), per = Math.floor((cw - 24) / g); return [d.said * cw + 14 + (d.i % per) * g + g / 2, d.t * ch + 30 + Math.floor(d.i / per) * g + g / 2, g]; };
  function draw(x, w, h, p = 1){
    const { ink, c } = inkOf(cv); x.clearRect(0, 0, w, h); x.strokeStyle = ink; x.lineWidth = 1; x.globalAlpha = .25; x.strokeRect(.5, .5, w - 1, h - 1); x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke(); x.globalAlpha = 1;
    x.fillStyle = ink; x.font = '500 11px "JetBrains Mono", monospace'; x.fillText("Safe lifts", 14, 19); x.fillText("Risky lifts", 14, h / 2 + 19); x.textAlign = "right"; M[cur].m.forEach((r, t) => r.forEach((n, s) => x.fillText(n.toLocaleString("en-US"), (s + 1) * w / 2 - 12, t * h / 2 + 19))); x.textAlign = "left";
    to.forEach((d, i) => { const [ax, ay, g] = spot(from[i], w, h), [bx, by] = spot(d, w, h), q = Math.max(0, Math.min(1, p * 1.5 - (i % 40) / 80)), e = 1 - (1 - q) ** 4, ok = d.t === d.said; x.beginPath(); x.arc(ax + (bx - ax) * e, ay + (by - ay) * e, g * .36, 0, 7); x.fillStyle = ok ? ink : c; x.fill(); });
  }
  const s = sharp(cv, draw), acc = () => { $(".er-acc", root).innerHTML = `<b>${M[cur].acc}</b> right`; cv.setAttribute("aria-label", `${M[cur].n}: ${M[cur].acc} of test windows sorted correctly`); };
  $(".dm-seg", root).addEventListener("click", e => { const b = e.target.closest("button"); if (!b || b.dataset.m === cur) return; from = to; cur = b.dataset.m; to = place(cur); press(e.currentTarget, b); acc(); cancelAnimationFrame(raf); if (still()) return draw(s.x, cv.clientWidth, cv.clientHeight); t0 = performance.now(); const run = n => { const p = Math.min(1, (n - t0) / 900); draw(s.x, cv.clientWidth, cv.clientHeight, p); if (p < 1) raf = requestAnimationFrame(run); }; raf = requestAnimationFrame(run); });
  acc(); return () => { s.stop(); cancelAnimationFrame(raf); };
}

/* ---------- mow your commits: my own last year ---------- */
function mow(root, { still, github }){ const card = el(`<div class="dm-card mw"></div>`); root.append(card); const c = github.calendar, l = lawn(card, { levels:c.levels, counts:c.counts, start:c.start, still }); return () => l.stop(); }

/* ---------- RunningMap: tap out a run ---------- */
function route(root){
  const W = 640, H = 420, MI = 238; /* map units in a mile */
  const PACE = { Walk:20, Run:10, Bike:5 }; let pace = "Run", pts = [[128, 330], [128, 150], [288, 150], [288, 90], [448, 90], [448, 330]], hold = -1;
  const st = []; for (let i = 0; i <= 8; i++) st.push(`<path d="M${48 + i * 80} 0V${H}"/>`); for (let i = 0; i <= 6; i++) st.push(`<path d="M0 ${30 + i * 60}H${W}"/>`);
  root.append(el(`<div class="dm-card rt"><div class="rt-map"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="application" aria-label="Map. Tap to add a point to the run, drag a point to move it."><rect class="rt-land" width="${W}" height="${H}"/><g class="rt-st">${st.join("")}</g><path class="rt-wt" d="M-10 392C120 372 210 408 330 394S560 356 660 378V430H-10Z"/><rect class="rt-pk" x="295" y="157" width="146" height="106"/><g class="rt-tr">${[[318,182],[350,206],[394,180],[412,232],[334,240],[376,236]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="8"/>`).join("")}</g><path class="rt-l2"/><path class="rt-l"/><g class="rt-p"></g></svg></div><div class="rt-bar"><p class="tabnum" aria-live="polite"><b class="rt-d"></b> <span class="rt-t mut"></span></p><div class="dm-seg" role="group" aria-label="Pace">${Object.keys(PACE).map(k => `<button type="button" data-p="${k}" aria-pressed="${k === pace}">${k}</button>`).join("")}</div><span class="rt-a"><button type="button" class="dm-b rt-u">Undo</button><button type="button" class="dm-b rt-c">Clear</button></span></div></div>`));
  const svg = $("svg", root), P = $(".rt-p", root);
  const show = () => { const d = pts.map((p, i) => (i ? "L" : "M") + p.join(" ")).join(""); $(".rt-l", root).setAttribute("d", d); $(".rt-l2", root).setAttribute("d", d); P.innerHTML = pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === 0 || i === pts.length - 1 ? 9 : 7}" data-i="${i}"${i === 0 ? ' class="st"' : ""}/>`).join("");
    let L = 0; pts.forEach((p, i) => { if (i) L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); }); L /= MI; $(".rt-d", root).textContent = `${L.toFixed(2)} mi`; const m = Math.round(L * PACE[pace]); $(".rt-t", root).textContent = pts.length < 2 ? "Tap the map to start" : `about ${m} min`; $(".rt-u", root).disabled = $(".rt-c", root).disabled = !pts.length; };
  const at = e => { const m = svg.getScreenCTM().inverse(), q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [Math.round(q.x), Math.round(q.y)]; };
  svg.addEventListener("pointerdown", e => { const c = e.target.closest("[data-i]"); if (c){ hold = +c.dataset.i; if (e.shiftKey){ pts.splice(hold, 1); hold = -1; show(); return; } } else { pts.push(at(e)); hold = pts.length - 1; } svg.setPointerCapture(e.pointerId); show(); });
  svg.addEventListener("pointermove", e => { if (hold > -1){ pts[hold] = at(e); show(); } }); ["pointerup", "pointercancel"].forEach(t => svg.addEventListener(t, () => { hold = -1; }));
  $(".rt-u", root).addEventListener("click", () => { pts.pop(); show(); }); $(".rt-c", root).addEventListener("click", () => { pts = []; show(); });
  $(".dm-seg", root).addEventListener("click", e => { const b = e.target.closest("button"); if (b){ pace = b.dataset.p; press(e.currentTarget, b); show(); } }); show();
}

/* ---------- Docs: formatting as you type ---------- */
function docs(root){
  root.append(el(`<div class="dm-card dc"><div class="dc-bar"><span class="dc-name">Project brief</span><span class="mut tabnum dc-n" aria-live="off"></span></div><div class="dc-ed" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Document" spellcheck="false"><h4>Project brief</h4><p>Click anywhere and start typing. It formats as you go.</p><h5>Try this</h5><li>Start a line with # and a space for a heading</li><li>Start a line with - and a space for a list</li><li>Put **two stars** around a word</li><p><br></p></div></div>`));
  const ed = $(".dc-ed", root), n = $(".dc-n", root); let t;
  const count = () => { const w = (ed.innerText.match(/\S+/g) || []).length; return `${w} word${w === 1 ? "" : "s"}`; };
  const caret = (node, at) => { const r = document.createRange(), s = getSelection(); r.setStart(node, at); r.collapse(true); s.removeAllRanges(); s.addRange(r); };
  const block = () => { let q = getSelection().anchorNode; while (q && q.parentNode !== ed) q = q.parentNode; return q; };
  ed.addEventListener("input", () => {
    const b = block(), s = getSelection();
    if (b && b.nodeType === 1){ const m = b.textContent.match(/^(#{1,2}|-)[ \u00a0]/), tag = m && { "#":"h4", "##":"h5", "-":"li" }[m[1]];
      if (tag && b.tagName.toLowerCase() !== tag){ const q = document.createElement(tag); q.textContent = b.textContent.slice(m[0].length); if (!q.textContent) q.append(document.createElement("br")); b.replaceWith(q); caret(q.firstChild.nodeType === 3 ? q.firstChild : q, 0); }
      else if (s.anchorNode.nodeType === 3){ const a = s.anchorNode, hit = a.data.slice(0, s.anchorOffset).match(/\*\*([^*]+)\*\*$/); if (hit){ const r = document.createRange(); r.setStart(a, s.anchorOffset - hit[0].length); r.setEnd(a, s.anchorOffset); r.deleteContents(); const bd = document.createElement("b"); bd.textContent = hit[1]; r.insertNode(bd); const sp = document.createTextNode("\u00a0"); bd.after(sp); caret(sp, 1); } } }
    n.textContent = "Typing"; clearTimeout(t); t = setTimeout(() => { n.textContent = count(); }, 500);
  });
  ed.addEventListener("keydown", e => { if (e.key !== "Enter" || e.shiftKey) return; const b = block(); if (!b || b.nodeType !== 1) return; if (b.tagName === "LI" && !b.textContent.trim()){ e.preventDefault(); const p = document.createElement("p"); p.append(document.createElement("br")); b.replaceWith(p); caret(p, 0); } else if (/^H\d$/.test(b.tagName) && getSelection().anchorOffset === (getSelection().anchorNode.length || 0)){ e.preventDefault(); const p = document.createElement("p"); p.append(document.createElement("br")); b.after(p); caret(p, 0); } });
  ed.addEventListener("paste", e => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); });
  n.textContent = count(); return () => clearTimeout(t);
}

/* ---------- DrawSpace: everything goes through the same shaky hand ---------- */
function draw(root){
  root.append(el(`<div class="dm-card dr"><canvas class="dr-c" role="application" aria-label="Drawing canvas"></canvas><div class="dr-bar"><div class="dm-seg" role="group" aria-label="Tool">${["Pen", "Box", "Oval", "Arrow"].map((t, i) => `<button type="button" data-t="${t}" aria-pressed="${!i}">${t}</button>`).join("")}</div><span><button type="button" class="dm-b dr-u">Undo</button><button type="button" class="dm-b dr-c2">Clear</button></span></div></div>`));
  const cv = $("canvas", root); let tool = "Pen", now = null, items = null, seed = 1;
  const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  function wob(x, a, b, r, amp = 1.6){ const L = Math.hypot(b[0] - a[0], b[1] - a[1]), j = () => (r() - .5) * 2 * Math.min(amp, L / 12); for (let k = 0; k < 2; k++){ x.beginPath(); x.moveTo(a[0] + j(), a[1] + j()); x.bezierCurveTo(a[0] + (b[0] - a[0]) * .35 + j() * 1.6, a[1] + (b[1] - a[1]) * .35 + j() * 1.6, a[0] + (b[0] - a[0]) * .7 + j() * 1.6, a[1] + (b[1] - a[1]) * .7 + j() * 1.6, b[0] + j(), b[1] + j()); x.stroke(); } }
  function item(x, it, c){ const r = rnd(it.s), [a, b] = [it.p[0], it.p.at(-1)]; 
    if (it.t === "Pen"){ x.beginPath(); it.p.forEach((q, i) => { if (!i) return x.moveTo(...q); const o = it.p[i - 1]; x.quadraticCurveTo(o[0], o[1], (o[0] + q[0]) / 2, (o[1] + q[1]) / 2); }); x.stroke(); }
    if (it.t === "Box"){ if (it.f){ x.save(); x.beginPath(); x.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); x.clip(); x.globalAlpha = .55; x.strokeStyle = c; x.lineWidth = 1.5; const w = b[0] - a[0], h = b[1] - a[1]; for (let k = -h; k < w; k += 9) wob(x, [a[0] + k, b[1]], [a[0] + k + h, a[1]], r); x.restore(); } wob(x, a, [b[0], a[1]], r); wob(x, [b[0], a[1]], b, r); wob(x, b, [a[0], b[1]], r); wob(x, [a[0], b[1]], a, r); }
    if (it.t === "Oval"){ const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, rx = Math.abs(b[0] - a[0]) / 2, ry = Math.abs(b[1] - a[1]) / 2; for (let k = 0; k < 2; k++){ x.beginPath(); const o = r() * .5, e = 1 + (r() - .5) * .04; for (let q = 0; q <= 40; q++){ const t = o + q / 40 * 6.42, z = e + Math.sin(t * 3 + it.s) * .012; const px = cx + Math.cos(t) * rx * z, py = cy + Math.sin(t) * ry * z; q ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); } }
    if (it.t === "Arrow"){ wob(x, a, b, r); const t = Math.atan2(b[1] - a[1], b[0] - a[0]); [-.5, .5].forEach(o => wob(x, b, [b[0] - 13 * Math.cos(t + o), b[1] - 13 * Math.sin(t + o)], r, 1)); }
    if (it.w){ x.font = '600 15px "JetBrains Mono", monospace'; x.textAlign = "center"; x.textBaseline = "middle"; const tw = x.measureText(it.w).width, cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2; if (it.f){ x.fillStyle = inkOf(cv).paper; x.fillRect(cx - tw / 2 - 5, cy - 11, tw + 10, 22); } x.fillStyle = x.strokeStyle; x.fillText(it.w, cx, cy + 1); } }
  function all(x, w, h){ if (!items){ const m = w / 2, y = h * .4, k = Math.min(1, w / 560), bx = (c, t, o = {}) => ({ t:o.t || "Box", p:[[m + (c - 62) * k, y - 30], [m + (c + 62) * k, y + 30]], s:c + 400, w:t, ...o }); items = [bx(-190, "idea"), bx(0, "draft", { f:true }), bx(190, "ship", { t:"Oval" }), { t:"Arrow", p:[[m - 122 * k, y], [m - 68 * k, y]], s:7 }, { t:"Arrow", p:[[m + 68 * k, y], [m + 122 * k, y]], s:9 }]; }
    const { ink, c } = inkOf(cv); x.clearRect(0, 0, w, h); x.fillStyle = ink; x.globalAlpha = .16; for (let gx = 16; gx < w; gx += 22) for (let gy = 16; gy < h; gy += 22) x.fillRect(gx, gy, 1.5, 1.5); x.globalAlpha = 1; x.strokeStyle = ink; x.lineWidth = 1.7; x.lineCap = x.lineJoin = "round"; [...items, now].forEach(i => { if (i && i.p.length > 1){ x.strokeStyle = ink; x.lineWidth = 1.7; item(x, i, c); } }); }
  const s = sharp(cv, all), re = () => all(s.x, cv.clientWidth, cv.clientHeight), at = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); now = { t:tool, p:[at(e)], s:++seed * 97 }; });
  cv.addEventListener("pointermove", e => { if (!now) return; if (now.t === "Pen") now.p.push(at(e)); else now.p[1] = at(e); re(); });
  const up = () => { if (now && now.p.length > 1) items.push(now); now = null; re(); }; cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  $(".dm-seg", root).addEventListener("click", e => { const b = e.target.closest("button"); if (b){ tool = b.dataset.t; press(e.currentTarget, b); } }); $(".dr-u", root).addEventListener("click", () => { items.pop(); re(); }); $(".dr-c2", root).addEventListener("click", () => { items = []; re(); }); return s.stop;
}

/* ---------- Hand tracking: the same cube, the same smoothing, a pointer for a palm ---------- */
function cube(root, { still }){
  root.append(el(`<div class="dm-card cb"><canvas class="cb-c" tabindex="0" role="application" aria-label="Wireframe cube. Move the pointer or use the arrow keys to turn it."></canvas><div class="cb-bar"><label><span class="k">Distance between fingers</span><input type="range" min="0.5" max="2" step="0.01" value="1.1"></label><div class="dm-seg" role="group" aria-label="Smoothing"><button type="button" data-s="1" aria-pressed="true">Smoothed</button><button type="button" data-s="0" aria-pressed="false">Raw</button></div></div></div>`));
  const cv = $("canvas", root), V = []; for (let i = 0; i < 8; i++) V.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]); const E = []; V.forEach((a, i) => V.forEach((b, j) => { if (j > i && a.filter((q, k) => q !== b[k]).length === 1) E.push([i, j]); }));
  let want = [.5, .7], rot = [.5, .7], scale = 1.1, soft = true, hand = [.68, .4], on = false, raf = 0;
  const TIPS = [[-.62, -.3], [-.32, -.82], [0, -.98], [.3, -.84], [.56, -.52]];
  function paint(x, w, h){ const { ink, c } = inkOf(cv); x.clearRect(0, 0, w, h); const [p, y] = rot, S = Math.min(w, h) * .2 * scale, cx = w * .5, cy = h * .5, cp = Math.cos(p), sp = Math.sin(p), cyw = Math.cos(y), sy = Math.sin(y);
    const Q = V.map(([a, b, d]) => { const y1 = b * cp - d * sp, z1 = b * sp + d * cp; return [cx + (a * cyw + z1 * sy) * S, cy + y1 * S, z1 * cyw - a * sy]; });
    E.map(e => [e, Q[e[0]][2] + Q[e[1]][2]]).sort((a, b) => a[1] - b[1]).forEach(([[a, b], z]) => { x.strokeStyle = ink; x.globalAlpha = z > 0 ? 1 : .32; x.lineWidth = z > 0 ? 3 : 1.5; x.beginPath(); x.moveTo(Q[a][0], Q[a][1]); x.lineTo(Q[b][0], Q[b][1]); x.stroke(); }); x.globalAlpha = 1; Q.forEach(q => { x.beginPath(); x.arc(q[0], q[1], q[2] > 0 ? 5 : 3, 0, 7); x.fillStyle = q[2] > 0 ? c : ink; x.fill(); });
    const hx = hand[0] * w, hy = hand[1] * h, R = 34; x.lineWidth = 1.5; x.strokeStyle = ink; x.fillStyle = ink; TIPS.forEach(([a, b]) => { x.beginPath(); x.moveTo(hx, hy + R * .75); for (let k = 1; k < 4; k++) x.lineTo(hx + a * R * k / 3, hy + R * .75 + (b * R - R * .75) * k / 3); x.stroke(); for (let k = 1; k < 4; k++){ x.beginPath(); x.arc(hx + a * R * k / 3, hy + R * .75 + (b * R - R * .75) * k / 3, 2.3, 0, 7); x.fill(); } }); x.beginPath(); x.arc(hx, hy + R * .75, 3.4, 0, 7); x.fill(); }
  const s = sharp(cv, paint);
  /* smoothing from the project: keep 85% of the last value, and ignore changes under 0.05 */
  const tick = () => { raf = 0; if (!on) return; const j = still() ? 0 : .055, raw = want.map(v => v + (Math.random() - .5) * j * 2); rot = soft ? rot.map((r, i) => Math.abs(raw[i] - r) < .05 ? r : r * .85 + raw[i] * .15) : raw; paint(s.x, cv.clientWidth, cv.clientHeight); if (!still()) raf = requestAnimationFrame(tick); };
  const go = () => { if (!raf && on) raf = requestAnimationFrame(tick); if (still()){ rot = want.slice(); paint(s.x, cv.clientWidth, cv.clientHeight); } };
  cv.addEventListener("pointermove", e => { const b = cv.getBoundingClientRect(); hand = [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; want = [(hand[1] - .5) * 3.2, (hand[0] - .5) * 4.4]; go(); });
  cv.addEventListener("keydown", e => { const d = { ArrowUp:[-.2, 0], ArrowDown:[.2, 0], ArrowLeft:[0, -.2], ArrowRight:[0, .2] }[e.key]; if (d){ e.preventDefault(); want = want.map((v, i) => v + d[i]); go(); } });
  $("input", root).addEventListener("input", e => { scale = +e.target.value; paint(s.x, cv.clientWidth, cv.clientHeight); }); $(".dm-seg", root).addEventListener("click", e => { const b = e.target.closest("button"); if (b){ soft = b.dataset.s === "1"; press(e.currentTarget, b); } });
  const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; go(); }); io.observe(cv); return () => { on = false; io.disconnect(); s.stop(); cancelAnimationFrame(raf); };
}

/* ---------- NBA: how far off is a guess of rank, this season and the next ---------- */
function ranks(root, { still }){
  const MISS = { a:[5, "The season it trained on"], b:[58.6, "The next season"] }, N = 300; let at = 80, cur = "a", w = 5, raf = 0;
  root.append(el(`<div class="dm-card nb"><div class="dm-seg" role="group" aria-label="Season">${Object.entries(MISS).map(([k, v]) => `<button type="button" data-s="${k}" aria-pressed="${k === cur}">${v[1]}</button>`).join("")}</div><p class="nb-say" aria-live="polite"></p><div class="nb-strip"><canvas class="nb-c" aria-hidden="true"></canvas></div><label class="nb-in"><span class="k">Move the player</span><input type="range" min="1" max="${N}" value="${at}" aria-label="Real rank of the player"></label></div>`));
  const cv = $("canvas", root), say = () => { const m = MISS[cur][0]; $(".nb-say", root).innerHTML = `Really ranked <b class="tabnum">${at}</b>. On average the model misses by <b class="tabnum">${m}</b> places, so its guess is somewhere around <b class="tabnum">${Math.max(1, Math.round(at - m))}</b> to <b class="tabnum">${Math.round(at + m)}</b>.`; };
  const s = sharp(cv, (x, W, H) => { const { ink, c } = inkOf(cv), px = n => 6 + (n - 1) / (N - 1) * (W - 12); x.clearRect(0, 0, W, H); const l = px(Math.max(1, at - w)), r = px(Math.min(N, at + w)); x.fillStyle = c; x.globalAlpha = .16; x.fillRect(l, 14, r - l, H - 40); x.globalAlpha = 1; x.fillStyle = ink; for (let n = 1; n <= N; n += W < 480 ? 4 : 2){ const inb = Math.abs(n - at) <= w, big = (n - 1) % 50 === 0; x.globalAlpha = inb ? 1 : .3; x.fillRect(px(n), H - 26 - (big ? 34 : 18), 1, big ? 34 : 18); } x.globalAlpha = 1; x.fillRect(px(at) - 1.5, 4, 3, H - 30); x.beginPath(); x.arc(px(at), 9, 7, 0, 7); x.fill(); x.font = '500 11px "JetBrains Mono", monospace'; [1, 100, 200, 300].forEach(n => { x.textAlign = n === 1 ? "left" : n === N ? "right" : "center"; x.fillText(n, n === 1 ? 4 : n === N ? W - 4 : px(n), H - 8); }); }), re = () => s.fit();
  $("input", root).addEventListener("input", e => { at = +e.target.value; say(); re(); });
  $(".dm-seg", root).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; cur = b.dataset.s; press(e.currentTarget, b); say(); const f = w, t = MISS[cur][0], t0 = performance.now(); cancelAnimationFrame(raf); const run = n => { const p = still() ? 1 : Math.min(1, (n - t0) / 700); w = f + (t - f) * (1 - (1 - p) ** 4); re(); if (p < 1) raf = requestAnimationFrame(run); }; run(t0); }); say(); return () => { s.stop(); cancelAnimationFrame(raf); };
}

/* ---------- Gaming statistics: guess first, then see the number ---------- */
function guess(root){
  const D = [["Kills per death", .468, .424], ["Kills per round", .315, .3], ["Average score", .255, .219], ["Headshot %", .024, .004]], ORDER = [3, 1, 0, 2]; let set = 1;
  root.append(el(`<div class="dm-card gs"><p class="gs-q" aria-live="polite">Which number goes with winning the most?</p><div class="gs-l">${ORDER.map(i => `<button type="button" data-i="${i}"><span>${D[i][0]}</span><i><u></u></i><b class="tabnum"></b></button>`).join("")}</div><div class="gs-f"><div class="dm-seg" role="group" aria-label="Values" hidden><button type="button" data-s="1" aria-pressed="true">Raw values</button><button type="button" data-s="2" aria-pressed="false">Five bins</button></div><span class="mut">About 900 leaderboard players, 1.0 would be a perfect match</span></div></div>`));
  const bars = () => $$(".gs-l button", root).forEach(b => { const v = D[+b.dataset.i][set]; $("u", b).style.width = v / .5 * 100 + "%"; $("b", b).textContent = v.toFixed(2); });
  $(".gs-l", root).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const i = +b.dataset.i; if (!$(".gs", root).classList.contains("open")){ $(".gs", root).classList.add("open"); $(".gs-q", root).textContent = i === 0 ? "Right. Kills per death, and headshots barely count." : i === 3 ? "A common guess, and the weakest of the four." : "Close, but kills per death goes with winning the most."; b.classList.add("pick"); $(".dm-seg", root).hidden = false; bars(); } });
  $(".dm-seg", root).addEventListener("click", e => { const b = e.target.closest("button"); if (b){ set = +b.dataset.s; press(e.currentTarget, b); bars(); } });
}

export const DEMOS = {
  "bookwithme":{ hint:"Book a time. It stays on this page.", make:booking },
  "notchcode":{ hint:"Press Enter to allow, Backspace to deny, D to look first.", touch:"Tap an answer in the notch.", make:notch },
  "ergonomic-risk":{ hint:"Switch models and watch the wrong answers move.", make:models },
  "mow-your-commits":{ hint:"This is my own last year on GitHub. Mow it.", make:mow },
  "runningmap":{ hint:"Click to add a point, drag one to move it, shift-click to remove it.", touch:"Tap to add a point, drag one to move it.", make:route },
  "docs":{ hint:"Type in it. It formats as you go.", make:docs },
  "drawspace":{ hint:"Draw on it.", make:draw },
  "hand-tracker":{ hint:"Move over the box to turn the cube, then switch the smoothing off.", touch:"Drag in the box to turn the cube, then switch the smoothing off.", make:cube },
  "nba-analytics":{ hint:"Switch to the next season to see what the project found.", make:ranks },
  "gaming-stats":{ hint:"Take a guess before you see the answer.", make:guess },
};
