import { DOMAINS, DIMS, PROJECTS, CASES } from "./data.js";
import { lumOf, dither, art, artCanvas } from "./bits.js";
import { cover } from "./covers.js";
import { Globe } from "./globe.js";
import { DEMOS } from "./demos.js";
import github from "../data/github.json";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = { get(k){ try { return localStorage.getItem(k) } catch(e){ return null } }, set(k,v){ try { localStorage.setItem(k,v) } catch(e){} } };

/* portrait (dithered once, reused) */
const portrait = new Image(); portrait.src = "assets/portrait.jpg";
let portraitBits = null;
function whenPortrait(fn){ if (portrait.complete && portrait.naturalWidth) fn(); else portrait.addEventListener("load", fn, { once:true }); }
function getPortraitBits(){
  if (!portraitBits){ const w = 190, h = Math.round(w * 908 / 640), q = portrait.naturalWidth / 640, crop = document.createElement("canvas");
    crop.width = w * 2; crop.height = h * 2; crop.getContext("2d").drawImage(portrait, 120*q, 60*q, 400*q, 567.5*q, 0, 0, w*2, h*2);
    try { const L = lumOf(crop,w,h,0); for (let k = 0; k < L.length; k++) L[k] = Math.min(1, Math.max(0, (Math.pow(L[k], .75) - .5) * 1.55 + .5)); portraitBits = dither(L, w, h, document.createElement("canvas"), "fs"); } catch(e){ portraitBits = null; } }
  return portraitBits;
}
whenPortrait(() => {
  const b = getPortraitBits(); if (!b) return;
  const c = $("#about-canvas"); c.width = b.width; c.height = b.height; c.getContext("2d").drawImage(b,0,0);
});

/* ---------------- works rendering ---------------- */
const pad = n => String(n).padStart(2,"0");
function rowEl(p, i){
  const a = document.createElement("a"); a.className = "row"; a.href = "#work-" + p.slug; a.dataset.slug = p.slug;
  a.innerHTML = `<span class="n tabnum">${pad(i+1)}</span><span class="thumb"></span><span class="t">${p.title}</span><span class="by tabnum"><span class="kd">${p.kind}, </span>${p.year}</span><svg class="icon arr"><use href="#i-arrow"/></svg>`;
  a.querySelector(".thumb").append(artCanvas(p.art, 160, 100));
  return a;
}
/* three covers share a row evenly; longer lists run in uneven pairs, wide then narrow and back */
function lay(box, list){
  box.replaceChildren(...list.map(([p,i], k) => cover(p, i, list.length === 3 ? "third" : k % 4 === 0 || k % 4 === 3 ? "wide" : "slim")));
}

const pointer = matchMedia("(hover:hover) and (min-width:861px)").matches;
let filter = "all", mode = store.get("tei-works") || (pointer ? "list" : "grid");
const counts = PROJECTS.reduce((m,p) => (m[p.dom] = (m[p.dom]||0) + 1, m), {});
const fWrap = $("#filters");
[["all","All",PROJECTS.length], ...Object.entries(DOMAINS).map(([k,v]) => [k,v,counts[k]||0])].forEach(([k,label,n]) => {
  const b = document.createElement("button"); b.className = "chip"; b.dataset.f = k; b.setAttribute("aria-pressed", k === "all");
  b.innerHTML = `${label}<sup class="tabnum">${n}</sup>`; fWrap.append(b);
});
/* the sheet beside the list shows whichever project the pointer or keyboard is on: its screenshot, or its drawing when the pictures are charts */
const stage = $("#works-stage"), layers = {}; let shown = null;
const mark = () => $$("#works-index .row").forEach(r => r.classList.toggle("on", r.dataset.slug === shown));
function layer(p){
  if (layers[p.slug]) return;
  const l = layers[p.slug] = document.createElement("span"), f = p.dom !== "data" && p.figs[p.lead || 0]; l.className = "wx-pic" + (f && f.src.endsWith(".svg") ? " svg" : "");
  if (f){ const i = new Image(); i.loading = "lazy"; i.src = f.src; i.alt = ""; l.append(i); } else l.append(artCanvas(p.art, 200, 125, "cv-pix"));
  $(".wx-sheet", stage).append(l);
}
function preview(p){
  if (shown === p.slug || !pointer) return; shown = p.slug; layer(p); mark();
  Object.entries(layers).forEach(([k,l]) => l.classList.toggle("on", k === shown));
  stage.href = "#work-" + p.slug; $(".sum", stage).textContent = p.sum; $(".wx-by", stage).textContent = p.stack.slice(0,4).join(", ");
}
if (pointer) $("#works-index").addEventListener("pointerenter", () => PROJECTS.forEach(layer), { once:true });  /* fetch the rest before they are asked for */
if (pointer) ["pointerover","focusin"].forEach(t => $("#works-index").addEventListener(t, e => { const r = e.target.closest(".row"); if (r) preview(PROJECTS.find(p => p.slug === r.dataset.slug)); }));
function renderWorks(){
  const list = PROJECTS.map((p,i) => [p,i]).filter(([p]) => filter === "all" || p.dom === filter);
  const idx = $("#works-index"), grid = $("#works-grid"); idx.replaceChildren();
  list.forEach(([p,i]) => { idx.append(rowEl(p,i)); }); lay(grid, list);
  if (!list.some(([p]) => p.slug === shown)) preview(list[0][0]); else mark();
  $("#works-list").hidden = mode !== "list"; grid.hidden = mode !== "grid";
  $$("[data-mode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === mode));
  $$("[data-f]").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === filter));
}
fWrap.addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; filter = b.dataset.f; renderWorks(); });
$$("[data-mode]").forEach(b => b.addEventListener("click", () => { mode = b.dataset.mode; store.set("tei-works", mode); renderWorks(); }));
renderWorks();
{ const pk = $("#picks"); lay(pk, pk.dataset.picks.split(" ").map(s => PROJECTS.findIndex(p => p.slug === s)).filter(i => i > -1).map(i => [PROJECTS[i], i])); }

/* ---------------- case study ---------------- */
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
let closeDemo = null, spy = null;
function leaveCase(){ if (closeDemo) closeDemo(); if (spy) spy.disconnect(); closeDemo = spy = null; }
function renderCase(p){
  leaveCase();
  const i = PROJECTS.indexOf(p), n = PROJECTS.length, prev = PROJECTS[(i - 1 + n) % n], next = PROJECTS[(i + 1) % n], cs = CASES[p.slug], demo = DEMOS[p.slug];
  const links = p.links.map(([t,u]) => `<a class="go" href="${u}" target="_blank" rel="noopener"><i><svg class="icon"><use href="#i-ext"/></svg></i><u>${t}</u></a>`).join("");
  const shot = (f, lead) => { const svg = f.src.endsWith(".svg"), [w,h] = DIMS[f.src.replace("assets/work/", "")] || [];
    return `<figure class="shot${svg ? " dark" : ""}${lead ? " lead" : ""}"><div class="mat"><img src="${f.src}" alt="${esc(f.alt)}"${w ? ` width="${w}" height="${h}"` : ""}${w && !svg ? ` style="max-width:min(100%,${w}px)"` : ""} loading="lazy"></div><figcaption>${esc(f.cap)}</figcaption></figure>`; };
  const bar = (icon, name, aside = "") => `<div class="sec-bar"><div class="dbl"></div><div class="lab"><h2><svg class="icon"><use href="#${icon}"/></svg><span class="bracket">${name}</span></h2>${aside}</div></div>`;
  const feats = cs ? cs.feats : p.feats, hero = cs ? cs.hero : p.figs[0];
  const facts = [["Where", p.where], ["Year", p.year], ...(cs ? cs.det.filter(([l,v]) => l !== "Year" && v !== p.where) : []), ["Made with", p.stack.join(", ")]];
  const secs = cs ? cs.secs : [{ h:"Why", body:[p.why] }];
  const words = secs.reduce((a,s) => a + s.body.join(" ").split(/\s+/).length, 0), mins = Math.max(1, Math.round(words / 220));
  const gal = cs ? cs.gal : p.figs.slice(1);
  const hint = demo.touch && matchMedia("(hover:none)").matches ? demo.touch : demo.hint;
  $("#case-root").innerHTML = `
    <div class="stage${p.slug === "mow-your-commits" ? " stage-wide" : ""}"><div class="wrap">
      <div class="stage-bar"><a href="#works">← All works</a><span class="tabnum">${pad(i+1)} / ${pad(n)}</span></div>
      <div class="stage-in">
        <div class="stage-txt"><p class="when">${p.kind}, ${p.year}</p><h1 class="case-title">${p.title}</h1><p class="case-say">${esc(p.sum)}</p>${links ? `<div class="case-links">${links}</div>` : ""}</div>
        <div class="stage-demo"><div class="demo" id="demo"></div><p class="demo-hint">${hint}</p></div>
      </div>
    </div></div>
    <div class="wrap case-body">
      <dl class="facts fx">${facts.map(([l,v]) => `<div><dt class="when">${esc(l)}</dt><dd${l === "Year" ? ' class="tabnum"' : ""}>${esc(v)}</dd></div>`).join("")}</dl>
      <div class="glance">
        <div><p class="when">What came out of it</p><div class="res alu" data-tilt-sheen><i class="screw"></i><i class="screw"></i><i class="screw"></i><i class="screw"></i><div class="big emboss tabnum">${p.big}</div></div><p class="res-txt">${p.result}</p></div>
        <div><p class="when">What it does</p><ol class="feat num">${feats.map(f => `<li><span>${esc(f)}</span></li>`).join("")}</ol></div>
      </div>
      ${hero ? shot(hero, true) : ""}
      ${bar("i-brief", "THE CASE STUDY", `<span class="muted tabnum">${secs.length} parts, ${mins} min read</span>`)}
      <div class="cs">
        <ol class="cs-toc">${secs.map((s,k) => `<li><a href="#" data-cs="${k}"><span class="tabnum">${pad(k+1)}</span>${esc(s.h)}</a></li>`).join("")}</ol>
        <div class="cs-main">${secs.map((s,k) => `<article class="cs-sec" id="cs-${k}"><h3>${esc(s.h)}</h3><div class="cs-b">${s.body.map(b => `<p>${esc(b)}</p>`).join("")}</div>${s.fig ? shot(s.fig) : ""}</article>`).join("")}
        ${gal.map(f => shot(f)).join("")}</div>
      </div>
    </div>
    <a class="nextup" href="#work-${next.slug}"><div class="wrap"><div><span class="when">Next, ${pad(PROJECTS.indexOf(next)+1)} / ${pad(n)}</span><b>${next.title}</b><span class="sum">${next.sum}</span></div><span class="nx-art"></span></div></a>
    <div class="wrap case-end"><a class="ulink" href="#work-${prev.slug}">← ${prev.title}</a><a class="ulink" href="#works">All ${n} works</a></div>`;
  $(".nx-art").append(artCanvas(next.art, 200, 125, "cv-pix"));
  closeDemo = demo.make($("#demo"), { still, github }) || null;
  const toc = $$("#case-root [data-cs]");
  toc.forEach(a => a.addEventListener("click", e => { e.preventDefault(); $("#cs-" + a.dataset.cs).scrollIntoView({ behavior: still() ? "instant" : "smooth" }); }));
  spy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) toc.forEach(a => a.toggleAttribute("data-on", "cs-" + a.dataset.cs === e.target.id)); }), { rootMargin:"-30% 0px -60% 0px" });
  $$("#case-root .cs-sec").forEach(s => spy.observe(s));
}

/* ---------------- jobs ---------------- */
const JOBS = [
  ["May 2026 – now","DeepSpace","Software Engineer",["Designed and shipped Create Mode, an AI tool that turns a plain-English chat into a working web app. I owned it from the first design to launch.","Gave every project its own isolated Node.js workspace on Cloudflare Containers, so the AI can write and run code for many people at once."]],
  ["Jan – Apr 2026","DeepSpace","Software Engineer Intern",["Shipped 5+ full-stack web apps, from design to release.","Connected 20+ outside services across 100+ API endpoints, with fault handling in production."]],
  ["Sep – Dec 2025","Paidwork","AI / Machine Learning Intern",["Built the test framework for the AI service's data pipeline and API, reaching 85%+ code coverage and catching failures before release.","Extended the AI assistant to 100+ languages with language detection, translation APIs and fallback routing.","Built a page where the team can test the service in a browser."]],
  ["May 2024 – Jun 2025","Santa Clara University","Technical Service Student Assistant",["Helped keep a library database of 50,000+ records accurate, using SQL."]],
  ["Jun – Aug 2023","DuPont","Technical Engineer Intern, Hsinchu",["Automated regular reports for a team of 20, removing a manual data-entry step.","Made a prototype camera system that spots lab workers missing safety gear.","Presented to 500+ employees and placed first in the intern competition."]],
  ["Jun – Sep 2022","GuoQing Express","Data and Operations Intern, Taipei",["Automated the team's data work in Excel."]],
];
const roleHTML = ([when,,role,pts]) => `<div class="role"><p class="when tabnum">${when}</p><p class="rl">${role}</p><ul>${pts.map(t => `<li>${t}</li>`).join("")}</ul></div>`;
const xpCell = (org, ...jobs) => `<article class="xp"><h3>${org}</h3>${jobs.length > 1 ? `<div class="two">${jobs.map(roleHTML).join("")}</div>` : roleHTML(jobs[0])}</article>`;
$("#xp").innerHTML = `<div class="cols c21">${xpCell("DeepSpace", JOBS[0], JOBS[1])}${xpCell(JOBS[2][1], JOBS[2])}</div><div class="cols">${JOBS.slice(3).map(j => xpCell(j[1], j)).join("")}</div>`;

/* ---------------- skills: proof links and tool usage ---------------- */
$$("[data-jump]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); $("#" + a.dataset.jump).scrollIntoView({ behavior: still() ? "instant" : "smooth" }); }));
$$("[data-proof]").forEach(el => { el.innerHTML = el.dataset.proof.split(" ").map(s => { const p = PROJECTS.find(q => q.slug === s); return p ? `<a class="go" href="#work-${s}"><i><svg class="icon"><use href="#i-arrow"/></svg></i><u>${p.title}</u></a>` : ""; }).join(""); });

/* ---------------- on GitHub: data/github.json, refreshed by scripts/github.mjs before each deploy ---------------- */
{
  const { calendar:{ start, end, counts:CT, levels:LV }, repos, pinned } = github;
  const T0 = Date.parse(start), day = (d,o) => new Intl.DateTimeFormat("en-US", { timeZone:"UTC", ...o }).format(new Date(T0 + d * 864e5)), num = v => v.toLocaleString("en-US");
  let total = 0, active = 0, run = 0, best = 0, top = 0, topD = 0;
  CT.forEach((c,d) => { total += c; if (c){ active++; run++; best = Math.max(best, run); } else run = 0; if (c > top){ top = c; topD = d; } });
  const months = {}; CT.forEach((c,d) => { const m = day(d, { month:"long", year:"numeric" }); months[m] = (months[m] || 0) + c; });
  const [bm, bc] = Object.entries(months).sort((a,b) => b[1] - a[1])[0];
  $("#gh-stats").innerHTML = [["Contributions", num(total), "in one year"],["Active days", active, "out of " + CT.length],["Longest streak", best + " days", ""],["Busiest day", top, day(topD, { month:"short", day:"numeric" })],["Busiest month", num(bc), bm.split(" ")[0]]]
    .map(([k,v,t]) => `<div><dt>${k}</dt><dd>${v}${t ? `<small>${t}</small>` : ""}</dd></div>`).join("");
  const weeks = Math.ceil(LV.length / 7), grid = $("#cm"), tip = $("#cm-tip"), wrap = $("#commits"), box = $(".cm-scroll");
  box.setAttribute("aria-label", `GitHub activity chart: ${num(total)} contributions on ${active} days, from ${day(0, { dateStyle:"long" })} to ${day(CT.length - 1, { dateStyle:"long" })}.`);
  const my = { month:"short", year:"numeric" }; $("#gh-when").innerHTML = `${num(total)} contributions on <a class="ulink" href="https://github.com/evch1204" target="_blank" rel="noopener">GitHub</a>, ${day(0, my)} to ${day(CT.length - 1, my)}`;
  grid.innerHTML = [...LV].map((l,d) => `<i class="l${l}" data-d="${d}"></i>`).join("");
  let last = "", gap = 9; for (let w = 0; w < weeks - 1; w++){ const m = day(w * 7 + 6, { month:"short" }); gap++; if (m !== last){ last = m; if (!w || gap < 3) continue; gap = 0; const sp = document.createElement("span"); sp.textContent = m; sp.style.left = (w / weeks * 100) + "%"; $("#cm-months").append(sp); } }
  let seen = false; new ResizeObserver(() => { if (!seen && box.clientWidth){ seen = true; box.scrollLeft = box.scrollWidth; } }).observe(box);
  const show = el => {
    const d = +el.dataset.d, c = CT[d], r = el.getBoundingClientRect(), b = wrap.getBoundingClientRect();
    tip.textContent = `${c || "No"} contribution${c === 1 ? "" : "s"} on ${day(d, { month:"short", day:"numeric", year:"numeric" })}`; tip.hidden = false;
    const half = tip.offsetWidth / 2; tip.style.left = Math.min(Math.max(r.left - b.left + r.width / 2, half), b.width - half) + "px"; tip.style.top = (r.top - b.top) + "px";
  };
  const hide = () => { tip.hidden = true; };
  grid.addEventListener("pointerover", e => { if (e.target.dataset.d) show(e.target); });
  grid.addEventListener("click", e => { if (e.target.dataset.d) show(e.target); });
  grid.addEventListener("pointerleave", e => { if (e.pointerType !== "touch") hide(); });
  box.addEventListener("scroll", hide, { passive:true });
  document.addEventListener("pointerdown", e => { if (!grid.contains(e.target)) hide(); });

  /* languages, counted once per project on this site */
  const LANG = { TypeScript:"var(--ink)", Python:"repeating-linear-gradient(45deg,var(--ink) 0 1.5px,transparent 1.5px 4px)", JavaScript:"radial-gradient(var(--ink) 1.1px,transparent 1.3px) 0 0/4px 4px", Swift:"repeating-linear-gradient(90deg,var(--ink) 0 1px,transparent 1px 3px)" };
  const main = p => p.stack.find(t => LANG[t]) || (p.stack.includes("React") ? "TypeScript" : null), n = {}; PROJECTS.forEach(p => { const l = main(p); if (l) n[l] = (n[l] || 0) + 1; });
  const all = Object.values(n).reduce((a,b) => a + b, 0), rows = Object.entries(n).sort((a,b) => b[1] - a[1]), pct = c => Math.round(c / all * 100) + "%";
  $("#lang-bar").setAttribute("aria-label", rows.map(([l,c]) => `${l} ${pct(c)}`).join(", "));
  $("#lang-bar").innerHTML = rows.map(([l,c]) => `<span style="width:${c / all * 100}%;--pat:${LANG[l]}"></span>`).join("");
  $("#lang-key").innerHTML = rows.map(([l,c]) => `<li><i style="--pat:${LANG[l]}"></i>${l} <em>${pct(c)}</em></li>`).join("");

  /* pinned on the profile, minus this website, topped up with the latest pushes; a repo with a project page here opens that */
  const own = ["evch1204", "evch1204.github.io"], work = r => PROJECTS.find(p => p.links.some(([,u]) => u.toLowerCase() === r.url.toLowerCase()));
  const pins = pinned.map(name => repos.find(r => r.name === name)).filter(r => r && !own.includes(r.name)); for (const r of repos) if (pins.length < 6 && !pins.includes(r) && !own.includes(r.name) && r.about) pins.push(r);
  $("#pins").innerHTML = pins.map(r => { const p = work(r);
    return `<a class="pin" ${p ? `href="#work-${p.slug}"` : `href="${r.url}" target="_blank" rel="noopener"`}><span class="pin-t"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2.5h8.5a1 1 0 0 1 1 1V13a.5.5 0 0 1-.5.5H4a1 1 0 0 1-1-1zM3 11.5a1 1 0 0 1 1-1h8.5"/></svg><b>${r.name.replace(/([-_.])/g, "$1<wbr>")}</b><em>${p ? "Project page" : "GitHub ↗"}</em></span><p>${esc(r.about)}</p><span class="pin-m">${r.lang ? `<span><i></i>${r.lang}</span>` : ""}<span>${day((Date.parse(r.pushed) - T0) / 864e5, my)}</span></span></a>`; }).join("");
}

/* ---------------- skills: toolbox, outlined folders that scroll sideways, with 3D stickers ---------------- */
{
  const KIT = {};
  $$("#kit .tk li").forEach(li => { const s = li.querySelector("svg"); KIT[li.textContent.trim()] = { vb:s.getAttribute("viewBox"), inner:s.innerHTML }; });
  KIT["Swift"] = { vb:"0 0 24 24", inner:'<path d="M7.508 0c-.287 0-.573 0-.86.002-.241.002-.483.003-.724.01-.132.003-.263.009-.395.015A9.154 9.154 0 0 0 4.348.15 5.492 5.492 0 0 0 2.85.645 5.04 5.04 0 0 0 .645 2.848c-.245.48-.4.972-.495 1.5-.093.52-.122 1.05-.136 1.576a35.2 35.2 0 0 0-.012.724C0 6.935 0 7.221 0 7.508v8.984c0 .287 0 .575.002.862.002.24.005.481.012.722.014.526.043 1.057.136 1.576.095.528.25 1.02.495 1.5a5.03 5.03 0 0 0 2.205 2.203c.48.244.97.4 1.498.495.52.093 1.05.124 1.576.138.241.007.483.009.724.01.287.002.573.002.86.002h8.984c.287 0 .573 0 .86-.002.241-.001.483-.003.724-.01a10.523 10.523 0 0 0 1.578-.138 5.322 5.322 0 0 0 1.498-.495 5.035 5.035 0 0 0 2.203-2.203c.245-.48.4-.972.495-1.5.093-.52.124-1.05.138-1.576.007-.241.009-.481.01-.722.002-.287.002-.575.002-.862V7.508c0-.287 0-.573-.002-.86a33.662 33.662 0 0 0-.01-.724 10.5 10.5 0 0 0-.138-1.576 5.328 5.328 0 0 0-.495-1.5A5.039 5.039 0 0 0 21.152.645 5.32 5.32 0 0 0 19.654.15a10.493 10.493 0 0 0-1.578-.138 34.98 34.98 0 0 0-.722-.01C17.067 0 16.779 0 16.492 0H7.508zm6.035 3.41c4.114 2.47 6.545 7.162 5.549 11.131-.024.093-.05.181-.076.272l.002.001c2.062 2.538 1.5 5.258 1.236 4.745-1.072-2.086-3.066-1.568-4.088-1.043a6.803 6.803 0 0 1-.281.158l-.02.012-.002.002c-2.115 1.123-4.957 1.205-7.812-.022a12.568 12.568 0 0 1-5.64-4.838c.649.48 1.35.902 2.097 1.252 3.019 1.414 6.051 1.311 8.197-.002C9.651 12.73 7.101 9.67 5.146 7.191a10.628 10.628 0 0 1-1.005-1.384c2.34 2.142 6.038 4.83 7.365 5.576C8.69 8.408 6.208 4.743 6.324 4.86c4.436 4.47 8.528 6.996 8.528 6.996.154.085.27.154.36.213.085-.215.16-.437.224-.668.708-2.588-.09-5.548-1.893-7.992z"/>' };
  KIT["Codex"] = KIT["OpenAI"];
  KIT["GitHub"] = { vb:"0 0 24 24", inner:'<path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>' };
  KIT["npm"] = { vb:"0 0 24 24", inner:'<path d="M1.763 0C.786 0 0 .786 0 1.763v20.474C0 23.214.786 24 1.763 24h20.474c.977 0 1.763-.786 1.763-1.763V1.763C24 .786 23.214 0 22.237 0zM5.13 5.323l13.837.019-.009 13.836h-3.464l.01-10.382h-3.456L12.04 19.17H5.113z"/>' };
  KIT["MCP"] = { vb:"0 0 24 24", inner:'<path d="M7.6 1.2a1.2 1.2 0 0 1 2.4 0V6H7.6z M14 1.2a1.2 1.2 0 0 1 2.4 0V6H14z M4.2 6.9c0-.5.4-.9.9-.9h13.8c.5 0 .9.4.9.9v3.3a7.8 7.8 0 0 1-6.6 7.7v4.7c0 .7-.5 1.2-1.2 1.2s-1.2-.5-1.2-1.2v-4.7a7.8 7.8 0 0 1-6.6-7.7z"/>', ink:'<path d="M12.9 8.2l-3.4 4.6h2.3l-.7 3.4 3.4-4.6h-2.3z"/>', inkC:"#FFFFFF", iz:"2.8px" };
  /* Claude Code's mascot, read off its terminal welcome art: terminal half-blocks are twice as tall as wide */
  KIT["Claude Code"] = { vb:"1 0 16 10", inner:'<path d="M3 0h12v4H3z M1 4h16v2H1z M3 6h12v2H3z M4 8h1v2H4z M6 8h1v2H6z M11 8h1v2h-1z M13 8h1v2h-1z"/>', ink:'<path d="M5 2h1v2H5z M12 2h1v2h-1z"/>', inkC:"#1A1310", iz:"2.8px" };
  KIT["JavaScript"].ink = '<rect x="1" y="1" width="22" height="22"/>';
  const SUBS = {"Python":["M14.25 0.18 l0.9 0.2 l0.73 0.26 l0.59 0.3 l0.45 0.32 l0.34 0.34 l0.25 0.34 l0.16 0.33 l0.1 0.3 l0.04 0.26 l0.02 0.2 l-0.01 0.13 V8.5 l-0.05 0.63 l-0.13 0.55 l-0.21 0.46 l-0.26 0.38 l-0.3 0.31 l-0.33 0.25 l-0.35 0.19 l-0.35 0.14 l-0.33 0.1 l-0.3 0.07 l-0.26 0.04 l-0.21 0.02 H8.77 l-0.69 0.05 l-0.59 0.14 l-0.5 0.22 l-0.41 0.27 l-0.33 0.32 l-0.27 0.35 l-0.2 0.36 l-0.15 0.37 l-0.1 0.35 l-0.07 0.32 l-0.04 0.27 l-0.02 0.21 v3.06 H3.17 l-0.21 -0.03 l-0.28 -0.07 l-0.32 -0.12 l-0.35 -0.18 l-0.36 -0.26 l-0.36 -0.36 l-0.35 -0.46 l-0.32 -0.59 l-0.28 -0.73 l-0.21 -0.88 l-0.14 -1.05 l-0.05 -1.23 l0.06 -1.22 l0.16 -1.04 l0.24 -0.87 l0.32 -0.71 l0.36 -0.57 l0.4 -0.44 l0.42 -0.33 l0.42 -0.24 l0.4 -0.16 l0.36 -0.1 l0.32 -0.05 l0.24 -0.01 h0.16 l0.06 0.01 h8.16 v-0.83 H6.18 l-0.01 -2.75 l-0.02 -0.37 l0.05 -0.34 l0.11 -0.31 l0.17 -0.28 l0.25 -0.26 l0.31 -0.23 l0.38 -0.2 l0.44 -0.18 l0.51 -0.15 l0.58 -0.12 l0.64 -0.1 l0.71 -0.06 l0.77 -0.04 l0.84 -0.02 l1.27 0.05 z","M7.95 2.16 l-0.23 0.33 l-0.08 0.41 l0.08 0.41 l0.23 0.34 l0.33 0.22 l0.41 0.09 l0.41 -0.09 l0.33 -0.22 l0.23 -0.34 l0.08 -0.41 l-0.08 -0.41 l-0.23 -0.33 l-0.33 -0.22 l-0.41 -0.09 l-0.41 0.09 z","M21.04 6.11 l0.28 0.06 l0.32 0.12 l0.35 0.18 l0.36 0.27 l0.36 0.35 l0.35 0.47 l0.32 0.59 l0.28 0.73 l0.21 0.88 l0.14 1.04 l0.05 1.23 l-0.06 1.23 l-0.16 1.04 l-0.24 0.86 l-0.32 0.71 l-0.36 0.57 l-0.4 0.45 l-0.42 0.33 l-0.42 0.24 l-0.4 0.16 l-0.36 0.09 l-0.32 0.05 l-0.24 0.02 l-0.16 -0.01 h-8.22 v0.82 h5.84 l0.01 2.76 l0.02 0.36 l-0.05 0.34 l-0.11 0.31 l-0.17 0.29 l-0.25 0.25 l-0.31 0.24 l-0.38 0.2 l-0.44 0.17 l-0.51 0.15 l-0.58 0.13 l-0.64 0.09 l-0.71 0.07 l-0.77 0.04 l-0.84 0.01 l-1.27 -0.04 l-1.07 -0.14 l-0.9 -0.2 l-0.73 -0.25 l-0.59 -0.3 l-0.45 -0.33 l-0.34 -0.34 l-0.25 -0.34 l-0.16 -0.33 l-0.1 -0.3 l-0.04 -0.25 l-0.02 -0.2 l0.01 -0.13 v-5.34 l0.05 -0.64 l0.13 -0.54 l0.21 -0.46 l0.26 -0.38 l0.3 -0.32 l0.33 -0.24 l0.35 -0.2 l0.35 -0.14 l0.33 -0.1 l0.3 -0.06 l0.26 -0.04 l0.21 -0.02 l0.13 -0.01 h5.84 l0.69 -0.05 l0.59 -0.14 l0.5 -0.21 l0.41 -0.28 l0.33 -0.32 l0.27 -0.35 l0.2 -0.36 l0.15 -0.36 l0.1 -0.35 l0.07 -0.32 l0.04 -0.28 l0.02 -0.21 V6.07 h2.09 l0.14 0.01 z","M14.57 20.36 l-0.23 0.33 l-0.08 0.41 l0.08 0.41 l0.23 0.33 l0.33 0.23 l0.41 0.08 l0.41 -0.08 l0.33 -0.23 l0.23 -0.33 l0.08 -0.41 l-0.08 -0.41 l-0.23 -0.33 l-0.33 -0.23 l-0.41 -0.08 l-0.41 0.08 z"],"OpenCV":["M11.8992 0.8525 C8.735 0.8525 6.17 3.4175 6.17 6.5817 c0 2.102 1.1321 3.9398 2.8198 4.9366 l1.6412 -2.7849 c0.0411 -0.0699 0.0176 -0.1593 -0.0495 -0.2048 c-0.6233 -0.4227 -1.0328 -1.137 -1.0328 -1.947 c0 -1.298 1.0524 -2.3504 2.3505 -2.3504 c1.2981 0 2.3505 1.0524 2.3505 2.3505 c0 0.8098 -0.4095 1.5242 -1.0328 1.947 c-0.0671 0.0454 -0.0907 0.1348 -0.0495 0.2047 l1.6414 2.785 c1.6878 -0.9969 2.8199 -2.8346 2.8199 -4.9367 c0 -3.1642 -2.5653 -5.7292 -5.7295 -5.7292 z","M5.7292 11.6891 C2.565 11.6891 0 14.2541 0 17.4183 c0 3.1642 2.565 5.7292 5.7292 5.7292 c3.1798 0 5.8074 -2.6995 5.7275 -5.8762 H8.2313 c-0.0847 0 -0.1513 0.0717 -0.1519 0.1564 c-0.0082 1.266 -1.0644 2.3411 -2.3502 2.3411 c-1.2981 0 -2.3505 -1.0524 -2.3505 -2.3505 c0 -1.2982 1.0524 -2.3505 2.3505 -2.3505 c0.34 0 0.663 0.0724 0.9547 0.2022 c0.0713 0.0318 0.1566 0.0077 0.1962 -0.0595 l1.6464 -2.7935 c-0.8273 -0.4636 -1.7815 -0.7279 -2.7973 -0.7279 z","M21.1716 12.4505 l-1.6366 2.7878 c-0.041 0.07 -0.0172 0.1594 0.05 0.2048 c0.624 0.4217 1.0348 1.1354 1.0363 1.9452 c0.0022 1.298 -1.0483 2.352 -2.3465 2.3542 c-1.298 0.0023 -2.3523 -1.0482 -2.3545 -2.3462 c-0.0015 -0.8098 0.4068 -1.5248 1.0294 -1.9486 c0.067 -0.0457 0.0905 -0.1353 0.0492 -0.2051 l-1.6464 -2.7818 c-1.6859 0.9998 -2.8146 2.8394 -2.811 4.9415 c0.0056 3.1641 2.575 5.7248 5.7393 5.7192 c3.1641 -0.0054 5.7246 -2.575 5.7192 -5.7392 c-0.0037 -2.1022 -1.139 -3.938 -2.8284 -4.9318 z"],"Java":["M277.74 312.9 c9.8 -6.7 23.4 -12.5 23.4 -12.5 s-38.7 7 -77.2 10.2 c-47.1 3.9 -97.7 4.7 -123.1 1.3 c-60.1 -8 33 -30.1 33 -30.1 s-36.1 -2.4 -80.6 19 c-52.5 25.4 130 37 224.5 12.1 z","M192.34 280.8 c-19 -42.7 -83.1 -80.2 0 -145.8 C296 53.2 242.84 0 242.84 0 c21.5 84.5 -75.6 110.1 -110.7 162.6 c-23.9 35.9 11.7 74.4 60.2 118.2 z","M306.94 104.6 c0.1 0 -175.2 43.8 -91.5 140.2 c24.7 28.4 -6.5 54 -6.5 54 s62.7 -32.4 33.9 -72.9 c-26.9 -37.8 -47.5 -56.6 64.1 -121.3 z","M300.84 375.1 a12.19 12.19 0 0 1 -2 2.6 c128.3 -33.7 81.1 -118.9 19.8 -97.3 a17.33 17.33 0 0 0 -8.2 6.3 a70.45 70.45 0 0 1 11 -3 c31 -6.5 75.5 41.5 -20.6 91.4 z","M348 437.4 s14.5 11.9 -15.9 21.2 c-57.9 17.5 -240.8 22.8 -291.6 0.7 c-18.3 -7.9 16 -19 26.8 -21.3 c11.2 -2.4 17.7 -2 17.7 -2 c-20.3 -14.3 -131.3 28.1 -56.4 40.2 C232.84 509.4 401 461.3 348 437.4 z","M124.44 396 c-78.7 22 47.9 67.4 148.1 24.5 a185.89 185.89 0 0 1 -28.2 -13.8 c-44.7 8.5 -65.4 9.1 -106 4.5 c-33.5 -3.8 -13.9 -15.2 -13.9 -15.2 z","M304.24 493.2 c-78.7 14.8 -175.8 13.1 -233.3 3.6 c0 -0.1 11.8 9.7 72.4 13.6 c92.2 5.9 233.8 -3.3 237.1 -46.9 c0 0 -6.4 16.5 -76.2 29.7 z","M260.64 353 c-59.2 11.4 -93.5 11.1 -136.8 6.6 c-33.5 -3.5 -11.6 -19.7 -11.6 -19.7 c-86.8 28.8 48.2 61.4 169.5 25.9 a60.37 60.37 0 0 1 -21.1 -12.8 z"],"Cloudflare":["M16.5088 16.8447 c0.1475 -0.5068 0.0908 -0.9707 -0.1553 -1.3154 c-0.2246 -0.3164 -0.6045 -0.499 -1.0615 -0.5205 l-8.6592 -0.1123 a0.1559 0.1559 0 0 1 -0.1333 -0.0713 c-0.0283 -0.042 -0.0351 -0.0986 -0.021 -0.1553 c0.0278 -0.084 0.1123 -0.1484 0.2036 -0.1562 l8.7359 -0.1123 c1.0351 -0.0489 2.1601 -0.8868 2.5537 -1.9136 l0.499 -1.3013 c0.0215 -0.0561 0.0293 -0.1128 0.0147 -0.168 c-0.5625 -2.5463 -2.835 -4.4453 -5.5499 -4.4453 c-2.5039 0 -4.6284 1.6177 -5.3876 3.8614 c-0.4927 -0.3658 -1.1187 -0.5625 -1.794 -0.499 c-1.2026 0.119 -2.1665 1.083 -2.2861 2.2856 c-0.0283 0.31 -0.0069 0.6128 0.0635 0.894 C1.5683 13.171 0 14.7754 0 16.752 c0 0.1748 0.0142 0.3515 0.0352 0.5273 c0.0141 0.083 0.0844 0.1475 0.1689 0.1475 h15.9814 c0.0909 0 0.1758 -0.0645 0.2032 -0.1553 l0.12 -0.4268 z","M19.2656 11.2813 c-0.0771 0 -0.1611 0 -0.2383 0.0112 c-0.0566 0 -0.1054 0.0415 -0.127 0.0976 l-0.3378 1.1744 c-0.1475 0.5068 -0.0918 0.9707 0.1543 1.3164 c0.2256 0.3164 0.6055 0.498 1.0625 0.5195 l1.8437 0.1133 c0.0557 0 0.1055 0.0263 0.1329 0.0703 c0.0283 0.043 0.0351 0.1074 0.0214 0.1562 c-0.0283 0.084 -0.1132 0.1485 -0.204 0.1553 l-1.921 0.1123 c-1.041 0.0488 -2.1582 0.8867 -2.5527 1.914 l-0.1406 0.3585 c-0.0283 0.0713 0.0215 0.1416 0.0986 0.1416 h6.5977 c0.0771 0 0.1474 -0.0489 0.169 -0.126 c0.1122 -0.4082 0.1757 -0.837 0.1757 -1.2803 c0 -2.6025 -2.125 -4.727 -4.7344 -4.727"],"Pandas":["M16.922 0 h2.623 v18.104 h-2.623 z","M12.796 12.94 h2.623 v2.57 h-2.623 z","M12.796 5.903 h2.623 v5.446 h-2.623 z","M12.796 17.1 h2.623 v5.446 h-2.623 z","M4.456 5.896 h2.622 V24 H4.455 z","M8.669 8.455 h2.623 v2.57 H8.67 z","M8.669 12.606 h2.623 v5.447 H8.67 z","M8.669 1.419 h2.623 v5.446 H8.67 z"],"NumPy":["M10.315 4.876 L6.3048 2.8517 l-4.401 2.1965 l4.1186 2.0683 z","M12.1531 5.8037 l4.2045 2.1223 l-4.3622 2.1906 l-4.125 -2.0718 z","M17.7684 2.8824 l4.3193 2.1658 l-3.863 1.9402 l-4.2131 -2.1252 z","M15.9094 1.9495 L12.021 0 L8.1742 1.9193 l4.0068 2.0208 z","M12.8693 18.6938 V24 l4.7107 -2.3507 l-0.0053 -5.3085 z","M17.573 14.4881 l-0.0052 -5.2528 l-4.6985 2.3356 v5.2546 z","M23.2283 13.5036 v5.327 l-4.0178 2.0052 l-0.0029 -5.3028 z","M23.2283 11.641 V6.4214 l-4.0253 2.001 l0.0034 5.2633 z","M11.2062 11.571 L8.0333 9.9756 v6.895 s-3.8804 -8.2564 -4.2399 -8.998 c-0.0463 -0.0957 -0.2371 -0.2007 -0.2858 -0.2262 C2.8118 7.2812 0.773 6.2485 0.773 6.2485 V18.43 l2.8204 1.5076 v-6.3674 s3.8392 7.3775 3.878 7.458 c0.0389 0.0807 0.4245 0.8582 0.8362 1.1314 c0.5485 0.363 2.8992 1.7766 2.8992 1.7766 z"],"Vite":["M8.286 10.578 l0.512 -8.657 a0.306 0.306 0 0 1 0.247 -0.282 L17.377 0.006 a0.306 0.306 0 0 1 0.353 0.385 l-1.558 5.403 a0.306 0.306 0 0 0 0.352 0.385 l2.388 -0.46 a0.306 0.306 0 0 1 0.332 0.438 l-6.79 13.55 l-0.123 0.19 a0.294 0.294 0 0 1 -0.252 0.14 c-0.177 0 -0.35 -0.152 -0.305 -0.369 l1.095 -5.301 a0.306 0.306 0 0 0 -0.388 -0.355 l-1.433 0.435 a0.306 0.306 0 0 1 -0.389 -0.354 l0.69 -3.375 a0.306 0.306 0 0 0 -0.37 -0.36 l-2.32 0.536 a0.306 0.306 0 0 1 -0.374 -0.316 z","M23.262 2.652 L17.284 3.74 l-0.544 1.887 l2.077 -0.4 a0.8 0.8 0 0 1 0.84 0.369 a0.8 0.8 0 0 1 0.034 0.783 L12.9 19.93 l-0.013 0.025 l-0.015 0.023 l-0.122 0.19 a0.801 0.801 0 0 1 -0.672 0.37 a0.826 0.826 0 0 1 -0.634 -0.302 a0.8 0.8 0 0 1 -0.16 -0.67 l1.029 -4.981 l-1.12 0.34 a0.81 0.81 0 0 1 -0.86 -0.262 a0.802 0.802 0 0 1 -0.165 -0.67 l0.63 -3.08 l-2.027 0.468 a0.808 0.808 0 0 1 -0.768 -0.233 a0.81 0.81 0 0 1 -0.217 -0.6 l0.389 -6.57 l-7.44 -1.33 a0.612 0.612 0 0 0 -0.64 0.906 L11.58 23.691 a0.612 0.612 0 0 0 1.066 -0.004 l11.26 -20.135 a0.612 0.612 0 0 0 -0.644 -0.9 z"],"TensorFlow":["M1.292 5.856 L11.54 0 v24 l-4.095 -2.378 V7.603 l-6.168 3.564 l0.015 -5.31 z","M22.722 11.167 l-0.014 -5.31 L12.46 0 v24 l4.095 -2.378 V14.87 l3.092 1.788 l-0.018 -4.618 l-3.074 -1.756 V7.603 l6.168 3.564 z"]};
  const url = (vb, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`)}")`;
  const geo = k => { const s = KIT[k]; const [x,y,w,h] = s.vb.split(/[\s,]+/).map(Number), m = Math.max(w,h), S = m * .16, p = S * .5 + m * .03; return { s, S, vb:`${x-p} ${y-p} ${w+2*p} ${h+2*p}` }; };
  const used = name => { const key = ({ Cloudflare:"cloudflare workers" })[name] || name.toLowerCase(); return PROJECTS.filter(p => p.stack.some(s => s.toLowerCase() === key)); };
  const G = (a, b, deg = 160) => `linear-gradient(${deg}deg,${a},${b})`;
  /* [name, kind, note, colour or [[parts], background]..., finish] */
  const FOLDERS = [
    { name:"Work team", sw:"#D97757", fl:"#E7DFD2", fd:"#35312B", desc:"The four I build with every day.", items:[
      { n:"Claude Code", c:"AI pair", note:"My pair programmer for planning, writing and reviewing code.", bg:G("#E08A6C","#C96442") },
      { n:"Codex", c:"AI pair", note:"OpenAI's coding agent, for a second opinion and longer tasks.", bg:G("#2A2A2A","#050505") },
      { n:"Cursor", c:"Editor", note:"The editor I write most of my code in.", bg:G("#3C3C3C","#0E0E0E") },
      { n:"MCP", c:"Connector", note:"Model Context Protocol: how I plug my AI tools into other apps and data.", bg:G("#8B7CF6","#5B47E0") } ] },
    { name:"Languages", sw:"#3178C6", fl:"#DCE2E7", fd:"#2C3136", desc:"What I write in, from web apps to data studies to a Mac app.", items:[
      { n:"TypeScript", c:"Language", note:"Most of my web apps, front end to back end.", bg:"#3178C6" },
      { n:"JavaScript", c:"Language", note:"Where I started on the web. three.js and canvas work.", bg:"#F7DF1E" },
      { n:"Python", c:"Language", note:"Data, machine learning and computer vision.", parts:[[[0,2],G("#5A9FD4","#306998")],[[1,3],G("#FFE873","#FFD43B")]] },
      { n:"Swift", c:"Language", note:"For notchcode, my macOS app.", bg:G("#FD2020","#F88A36",20) },
      { n:"Java", c:"Language", note:"From my computer science degree.", parts:[[[1,2],"#E76F00"],[[0,3,4,5,6,7],"#5382A1"]], fin:"satin" },
      { n:"C++", c:"Language", note:"From my computer science degree.", bg:G("#659AD2","#004482") },
      { n:"SQL", c:"Language", note:"Kept a 50,000-record library database accurate at Santa Clara.", bg:G("#5B8DB8","#3A6A92"), fin:"satin" },
      { n:"HTML", c:"Markup", note:"The structure under every web page I build.", bg:G("#F06529","#E34F26") },
      { n:"CSS", c:"Styling", note:"Layout, type and motion, like on this site.", bg:G("#2965F1","#1572B6") } ] },
    { name:"Web & cloud", sw:"#5FA04E", fl:"#DDE3D8", fd:"#2D322B", desc:"How my apps get built, styled and put online.", items:[
      { n:"React", c:"Framework", note:"The interfaces of my newer web apps, and React Native for phone apps.", bg:"#58C4DC" },
      { n:"Next.js", c:"Framework", note:"React with pages and server rendering built in.", bg:"#0A0A0A" },
      { n:"Tailwind", c:"Styling", note:"Styling written straight into the markup.", bg:G("#56CCF8","#1EA7E8") },
      { n:"Three.js", c:"3D", note:"3D in the browser, like the lawn in mow your commits.", bg:"#111111" },
      { n:"Vite", c:"Build tool", note:"Fast builds and a fast dev server.", parts:[[[0],G("#41D1FF","#BD34FE",145)],[[1],G("#FFEA83","#FFA800")]] },
      { n:"Node.js", c:"Runtime", note:"JavaScript on the server, and most build scripts.", bg:"#5FA04E", fin:"satin" },
      { n:"Cloudflare", c:"Hosting", note:"Where my serverless back ends run, on Cloudflare Workers.", parts:[[[0],"#F38020"],[[1],"#FBAE40"]] } ] },
    { name:"Code & delivery", sw:"#F05032", fl:"#E5DFDA", fd:"#332E2B", desc:"How code gets saved, shared, packaged and written up.", items:[
      { n:"GitHub", c:"Code home", note:"Where every project lives, from issues to pull requests.", bg:G("#2A2A2A","#050505") },
      { n:"Git", c:"Version control", note:"Every project, in small commits with clear messages.", bg:"#F05032" },
      { n:"Docker", c:"Containers", note:"So an app runs the same on my Mac and on a server.", bg:"#2496ED" },
      { n:"npm", c:"Packages", note:"Installing packages and running build scripts.", bg:"#CB3837" },
      { n:"Markdown", c:"Docs", note:"READMEs, notes and project plans.", bg:"#111111", fin:"satin" } ] }
  ];
  const LAYOUT = {
    3:[[5,14,30,-5],[37,30,27,5],[69,10,26,-3]],
    4:[[6,6,25,-5],[52,0,24,4],[22,50,23,5],[66,47,24,-4]],
    5:[[3,4,22,-6],[38,0,21,4],[72,5,22,-3],[19,44,21,5],[55,42,22,-5]],
    6:[[3,2,21,-5],[38,0,20,4],[73,4,21,-3],[11,44,20,5],[46,42,21,-4],[78,46,19,6]],
    7:[[2,6,19,-6],[27,3,18,5],[51,8,18,-4],[76,4,19,6],[13,50,18,4],[39,52,18,-6],[64,49,19,3]],
    8:[[2,4,19,-6],[27,0,18,5],[51,5,18,-4],[77,1,18,6],[5,51,18,4],[30,54,18,-6],[54,49,18,3],[78,52,18,-4]],
    9:[[1,5,16,-6],[21,0,16,5],[41,6,16,-4],[61,1,16,6],[81,5,16,-3],[10,52,16,4],[31,55,16,-5],[52,50,16,3],[73,54,16,-4]]
  };
  const fd = $("#fd"), idx = $(".fs-idx", fd), rail = $(".fs-rail", fd), pos = $(".fs-pos", fd), prev = $(".fd-prev", fd), next = $(".fd-next", fd);
  const N = FOLDERS.length;
  let cur = -1;
  const hint = det => { det.innerHTML = `<p class="d-hint">${matchMedia("(hover:hover)").matches ? "Move over a sticker" : "Tap a sticker"} to see how I use it</p>`; };
  function info(it, det){
    const ps = used(it.n).slice(0,3);
    det.innerHTML = `<div class="d-name"><b>${it.n}</b><span>${it.c}</span></div><p>${it.note}</p>${ps.length ? `<div class="d-links">${ps.map(p => `<a class="go" href="#work-${p.slug}"><i><svg class="icon"><use href="#i-arrow"/></svg></i><u>${p.title}</u></a>`).join("")}</div>` : ""}`;
  }
  function sticker(it, k, pos, det){
    const { s, S, vb } = geo(it.n), [x,y,w,r] = pos;
    const ms = url(vb, `<g fill="#000" stroke="#000" stroke-width="${S}" stroke-linejoin="round" stroke-linecap="round">${s.inner}</g>`), ml = url(vb, `<g fill="#000">${s.inner}</g>`);
    const parts = it.parts ? it.parts.map(([ix, bg]) => [url(vb, `<path d="${ix.map(i => SUBS[it.n][i]).join(" ")}"/>`), bg]) : [[ml, it.bg]];
    const first = (it.parts ? it.parts[0][1] : it.bg).match(/#[0-9A-Fa-f]{6}/g).pop();
    const el = document.createElement("button"); el.type = "button"; el.className = "st"; el.dataset.fin = it.fin || "gloss";
    el.setAttribute("aria-label", `${it.n}, ${it.c}`);
    el.style.cssText = `--x:${x}%;--y:${y}%;--w:${w}%;--rot:${r}deg;--k:${k};--ms:${ms};--ml:${ml};--le:color-mix(in srgb,${first} 62%,#000)` + (s.ink ? `;--mi:${url(vb, `<g fill="#000">${s.ink}</g>`)}` : "") + (s.inkC ? `;--ink-c:${s.inkC}` : "") + (s.iz ? `;--iz:${s.iz}` : "");
    const sl = Array.from({ length:9 }, (_,j) => `<i class="st-sl" style="--z:${-(j+1)*1.3}px;--b:${(1 - j*.035).toFixed(2)}"></i>`).join("");
    const lsl = Array.from({ length:3 }, (_,j) => `<i class="st-lsl" style="--z:${(.7 + j*.55).toFixed(2)}px"></i>`).join("");
    const pl = parts.map(([m, bg]) => `<i class="st-part" style='--mp:${m};--pbg:${bg}'></i>`).join("");
    el.innerHTML = `<span class="st-shadow"><i></i><i></i></span><span class="st-obj">${sl}<i class="st-paper"></i>${s.ink && !s.iz ? '<i class="st-ink"></i>' : ""}${lsl}${pl}${s.ink && s.iz ? '<i class="st-ink"></i>' : ""}<i class="st-gloss"></i></span><span class="st-name">${it.n}</span>`;
    const obj = el.querySelector(".st-obj");
    el.addEventListener("pointermove", e => {
      if (e.pointerType === "touch") return;
      const b = el.getBoundingClientRect(), px = (e.clientX - b.left) / b.width, py = (e.clientY - b.top) / b.height;
      obj.style.setProperty("--mx", px * 100 + "%"); obj.style.setProperty("--my", py * 100 + "%"); obj.style.setProperty("--gx", (px - .5) * 40 + "%");
      if (still()) return; obj.classList.add("tracking");
      obj.style.setProperty("--rx", ((.5 - py) * 40).toFixed(1) + "deg"); obj.style.setProperty("--ry", ((px - .5) * 44).toFixed(1) + "deg");
    });
    el.addEventListener("pointerenter", () => info(it, det));
    el.addEventListener("focus", () => info(it, det));
    el.addEventListener("pointerleave", () => { obj.classList.remove("tracking"); ["--rx","--ry","--mx","--my","--gx"].forEach(v => obj.style.removeProperty(v)); });
    el.addEventListener("click", () => {
      $$(".st.on", rail).forEach(o => o !== el && o.classList.remove("on")); el.classList.add("on"); info(it, det);
      if (still()) return; obj.classList.remove("wob"); void obj.offsetWidth; obj.classList.add("wob");
    });
    return el;
  }
  const cards = FOLDERS.map((f,i) => {
    const b = document.createElement("button"); b.type = "button"; b.setAttribute("role","tab"); b.id = "fd-t" + i; b.setAttribute("aria-controls", "fd-p" + i);
    b.innerHTML = `<span class="tabnum">${pad(i+1)}</span>${f.name}`;
    b.addEventListener("click", () => go(i)); idx.append(b);
    const c = document.createElement("section"); c.className = "fdr"; c.id = "fd-p" + i; c.setAttribute("role","tabpanel"); c.setAttribute("aria-labelledby", "fd-t" + i);
    c.style.setProperty("--i", i);
    c.innerHTML = `<div class="fdr-back" aria-hidden="true"></div><div class="fdr-paper" aria-hidden="true"><i></i><i></i></div><div class="fdr-tab"><span class="tabnum">${pad(i+1)}</span>${f.name}</div>
      <div class="fd-body"><div class="fd-info"><p class="fd-count tabnum">Folder ${pad(i+1)} of ${pad(N)} · ${f.items.length} tools</p><h3 class="fd-title">${f.name}</h3><p class="fd-desc">${f.desc}</p><div class="fd-detail" aria-live="polite"></div></div><div class="fd-board"></div></div>`;
    const det = $(".fd-detail", c); hint(det);
    $(".fd-board", c).append(...f.items.map((it,k) => sticker(it, k, LAYOUT[f.items.length][k], det)));
    c.addEventListener("click", e => { if (!c.classList.contains("on")){ e.preventDefault(); e.stopPropagation(); go(i); } }, true);
    rail.append(c); return c;
  });
  const spot = i => Math.min(cards[i].offsetLeft, rail.scrollWidth - rail.clientWidth);
  function go(i){ i = Math.max(0, Math.min(N - 1, i)); rail.scrollTo({ left:spot(i), behavior:still() ? "instant" : "smooth" }); }
  function sync(){
    let best = 0, d = Infinity;
    cards.forEach((c,i) => { const x = Math.abs(rail.scrollLeft - spot(i)); if (x < d - 1){ d = x; best = i; } });
    if (best === cur) return; cur = best;
    cards.forEach((c,i) => { c.classList.toggle("on", i === cur); });
    cards[cur].classList.add("seen");
    $$(".st.on", rail).forEach(o => { if (!cards[cur].contains(o)) o.classList.remove("on"); });
    [...idx.children].forEach((b,j) => { b.setAttribute("aria-selected", j === cur); b.tabIndex = j === cur ? 0 : -1; });
    pos.textContent = `${pad(cur+1)} / ${pad(N)}`;
    prev.disabled = cur === 0; next.disabled = cur === N - 1;
  }
  let raf = 0;
  rail.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; sync(); }); }, { passive:true });
  addEventListener("resize", () => { cur = -1; sync(); });
  prev.addEventListener("click", () => go(cur - 1));
  next.addEventListener("click", () => go(cur + 1));
  idx.addEventListener("keydown", e => { const k = { ArrowRight:1, ArrowLeft:-1 }[e.key]; if (k){ e.preventDefault(); const n = Math.max(0, Math.min(N - 1, cur + k)); go(n); idx.children[n].focus(); } });
  sync();
}
/* what I do pictures */
$$(".sk-art[data-art]").forEach(f => f.prepend(artCanvas(f.dataset.art, 200, 112)));
/* ---------------- popovers + prefs ---------------- */
function togglePop(btn, pop, force){
  const open = force ?? pop.hidden; $$(".pop").forEach(p => p.hidden = true); $$(".tool").forEach(b => b.setAttribute("aria-expanded","false"));
  pop.hidden = !open; btn.setAttribute("aria-expanded", open);
}
$("#btn-status").addEventListener("click", e => { e.stopPropagation(); togglePop(e.currentTarget, $("#pop-status")); });
$("#btn-display").addEventListener("click", e => { e.stopPropagation(); togglePop(e.currentTarget, $("#pop-display")); });
document.addEventListener("click", e => { if (!e.target.closest(".pop")) { $$(".pop").forEach(p => p.hidden = true); $$(".tool").forEach(b => b.setAttribute("aria-expanded","false")); } });
document.addEventListener("keydown", e => { if (e.key !== "Escape") return; const b = $('.tool[aria-expanded="true"]'); $$(".pop").forEach(p => p.hidden = true); $$(".tool").forEach(t => t.setAttribute("aria-expanded","false")); if (b) b.focus(); });
$("#skip").addEventListener("click", e => { e.preventDefault(); $("#main").focus(); });

const root = document.documentElement;
function applyPref(k, v){
  if (k === "theme"){ if (v === "system") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", v); }
  if (k === "images") root.classList.toggle("show-original", v === "original");
  if (k === "motion") root.classList.toggle("calm", v === "calm");
  $$(`[data-pref="${k}"] button`).forEach(b => b.setAttribute("aria-pressed", b.dataset.v === v));
  store.set("tei-" + k, v);
}
$$("[data-pref]").forEach(g => g.addEventListener("click", e => { const b = e.target.closest("button"); if (b) applyPref(g.dataset.pref, b.dataset.v); }));
["theme","images","motion"].forEach(k => { const v = store.get("tei-" + k); if (v) applyPref(k, v); });

/* live clock (San Jose) */
function tick(){
  const now = new Date();
  const t = new Intl.DateTimeFormat("en-GB",{ timeZone:"America/Los_Angeles", hour:"2-digit", minute:"2-digit", second:"2-digit", hour12:false }).format(now);
  $$(".js-clock").forEach(el => el.textContent = t);
  const la = new Date(now.toLocaleString("en-US",{ timeZone:"America/Los_Angeles" })), me = new Date(now.toLocaleString("en-US"));
  const d = Math.round((me - la) / 36e5);
  $$(".js-diff").forEach(el => el.textContent = d === 0 ? "Same time as you" : `You're ${d > 0 ? "+" : ""}${d}h`);
}
tick(); setInterval(tick, 1000);

/* copy email + form */
const toast = msg => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), 2200); };
$("#copy-email").addEventListener("click", () => {
  const txt = $("#email-text").textContent;
  const fallback = () => { const r = document.createRange(); r.selectNodeContents($("#email-text")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast("Selected. Press ⌘C / Ctrl+C to copy"); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => toast("Email copied"), fallback); else fallback();
});
$("#to-top").addEventListener("click", () => window.scrollTo({ top:0, behavior: still() ? "instant" : "smooth" }));
function still(){ return root.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches; }
/* ---------------- aluminum card: chip, tilt, sheen, flip ---------------- */
$$(".cc-chip").forEach(c => { const a = art("chip", 40, 30); c.getContext("2d").drawImage(a,0,0); });

$$("[data-tilt]").forEach(wrap => {
  const flip = wrap.querySelector(".ccard-flip"), faces = wrap.querySelectorAll(".alu");
  const sheen = (mx,my) => faces.forEach(f => { f.style.setProperty("--mx", mx + "%"); f.style.setProperty("--my", my + "%"); });
  wrap.addEventListener("pointermove", e => {
    const r = wrap.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    sheen(px * 100, py * 100);
    if (still()) return;
    flip.classList.add("tracking");
    flip.style.setProperty("--rx", ((.5 - py) * 12).toFixed(2) + "deg"); flip.style.setProperty("--ry", ((px - .5) * 16).toFixed(2) + "deg");
  });
  wrap.addEventListener("pointerleave", () => { flip.classList.remove("tracking"); flip.style.setProperty("--rx","0deg"); flip.style.setProperty("--ry","0deg"); sheen(22, 8); });
  if (wrap.hasAttribute("data-flip")){
    const toggle = () => { flip.classList.remove("tracking"); const on = flip.classList.toggle("flipped"); wrap.setAttribute("aria-pressed", on);
      flip.querySelector(".cc-front").setAttribute("aria-hidden", on); flip.querySelector(".cc-back").setAttribute("aria-hidden", !on); };
    wrap.addEventListener("click", toggle);
    wrap.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); toggle(); } });
    const fb = $("#flip-btn"); if (fb) fb.addEventListener("click", toggle);
  }
});
/* sheen follows the pointer on case-study plates too (delegated; plates are re-rendered) */
document.addEventListener("pointermove", e => {
  const p = e.target.closest && e.target.closest("[data-tilt-sheen]"); if (!p) return;
  const r = p.getBoundingClientRect(); p.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100) + "%"); p.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100) + "%");
});

/* ---------------- the globe: over the horizon on the first screen, then turning with the story ---------------- */
new Globe($("#hero-globe"), {
  still, lat:2, lon:180, spin:4, labels:$$("#hero-labels [data-place]"),
  fit:(w,h) => { const r = w > 860 ? Math.min(w * .5, (h - 78) / .68) : Math.min(w * .5, (h - 70) / .72); return { r, cx:w / 2, cy:54 + r * 1.03 }; },
  /* fly to Shanghai, cross the Pacific, rest, start again */
  onframe:(g, dt, stop) => { if (stop){ g.hop = [1, 1]; return; } if (g.dev < 1){ g.clock = 0; g.hop = [0, 0]; return; } g.clock = (g.clock + dt) % 15000; const e = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }; g.hop = [e(g.clock / 1700), e((g.clock - 2000) / 7000)]; },
});
{
  const LON = [118, 126, 238, 241], chapters = $$(".chapter"), box = $("#story-globe"); let p = 0;
  const want = () => { const pin = box.getBoundingClientRect(), stacked = innerWidth <= 860, y0 = stacked ? (pin.bottom + innerHeight) / 2 : innerHeight * .52, ys = chapters.map(c => { const r = c.getBoundingClientRect(); return (r.top + r.bottom) / 2; });
    if (y0 <= ys[0]) return 0; for (let k = 0; k < ys.length - 1; k++) if (y0 < ys[k + 1]) return k + (y0 - ys[k]) / (ys[k + 1] - ys[k]); return ys.length - 1; };
  /* wait a little at each stop: the flight happens between chapters */
  const ease = v => { const k = Math.floor(v), f = v - k, t = Math.max(0, Math.min(1, (f - .16) / .68)); return k + t * t * (3 - 2 * t); };
  new Globe(box, { still, lat:24, lon:LON[0], labels:$$("#story-labels [data-place]"), fit:(w,h) => { const r = Math.min(w, h) * .43; return { r, cx:w / 2, cy:h / 2 }; },
    onframe:(g, dt, stop) => { const t = ease(want()); p = stop ? t : p + (t - p) * Math.min(1, dt / 130); const k = Math.min(2, Math.floor(p)); g.base = LON[k] + (LON[k + 1] - LON[k]) * (p - k); g.hop = [Math.max(0, Math.min(1, p)), Math.max(0, Math.min(1, p - 1))]; chapters.forEach((c, i) => c.classList.toggle("here", Math.round(p) === i)); } });
}

$$("[data-story]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); $$(".chapter")[a.dataset.story].scrollIntoView({ block:"center", behavior:still() ? "instant" : "smooth" }); }));

/* ---------------- router ---------------- */
const VIEWS = ["home","works","skills","about","contact"];
/* going back returns you to where you were; following a link starts at the top */
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
const spots = {}; let here = null, followed = false;
document.addEventListener("click", e => { const a = e.target.closest('a[href^="#"]'); if (a && !e.defaultPrevented && a.hash !== location.hash) followed = true; });
/* a short cross-fade between pages; browsers without view transitions just switch */
function turn(){
  if (still() || document.hidden || !document.startViewTransition) return route();
  document.startViewTransition(route).ready.catch(() => {});  /* a newer click cancels the fade, not the page change */
}
function route(){
  let h = location.hash.slice(1) || "home"; let view = "lost";
  if (h === "lab"){ h = "works"; history.replaceState(null, "", "#works"); }
  if (h.startsWith("work-")){ const p = PROJECTS.find(q => "work-" + q.slug === h); if (p){ renderCase(p); view = "case"; } }
  else if (VIEWS.includes(h)) view = h;
  if (view !== "case") leaveCase();
  $$(".view").forEach(v => v.classList.toggle("on", v.dataset.view === view));
  [...root.classList].filter(c => c.startsWith("route-")).forEach(c => root.classList.remove(c));
  root.classList.add("route-" + view);
  const navKey = view === "case" ? "works" : view;
  $$("[data-nav]").forEach(a => a.dataset.nav === navKey ? a.setAttribute("aria-current","page") : a.removeAttribute("aria-current"));
  const first = here === null, y = first || followed ? 0 : spots[h] || 0; here = h; followed = false;
  const h1 = $(".view.on h1"), name = view === "case" || view === "lost" ? h1.textContent : view[0].toUpperCase() + view.slice(1);
  document.title = view === "home" ? "Tei (Evan) Chang | Software Engineer" : `${name} | Tei (Evan) Chang`;
  if (!first){ h1.tabIndex = -1; h1.focus({ preventScroll:true }); }
  window.scrollTo({ top:y, behavior:"instant" });
  onScroll();
}
window.addEventListener("hashchange", turn);

/* scroll rail */
const railI = $(".rail i");
function onScroll(){
  const y = scrollY; if (here !== null) spots[here] = y;
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const frac = innerHeight / document.documentElement.scrollHeight;
  root.style.setProperty("--sy", Math.min(y, 400) + "px");
  railI.parentNode.classList.toggle("off", root.classList.contains("route-home") && y < innerHeight * .6);
  railI.style.height = Math.max(8, frac * 100) + "%"; railI.style.top = (y / max) * (100 - Math.max(8, frac * 100)) + "%";
}
let ticking = false;
window.addEventListener("scroll", () => { if (!ticking){ ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); } }, { passive:true });
window.addEventListener("resize", onScroll);

route();
