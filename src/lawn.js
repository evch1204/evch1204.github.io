/* A year of real contributions as grass you can mow, on the mow your commits page. */
export function lawn(root, { levels, counts, start, still, onEnd = null }){
  const COLS = Math.ceil(levels.length / 7), ROWS = 7, C = 14, PAD = 14, TOP = 16, W = COLS * C + PAD * 2, H = ROWS * C + TOP + PAD;
  root.innerHTML = `<div class="lw"><canvas class="lw-c" tabindex="0" role="application" aria-label="Lawn made of a year of GitHub contributions. Drive the mower with the arrow keys, or point where it should go."></canvas><div class="lw-bar"><span class="tabnum lw-say" aria-live="polite"></span><button type="button" class="lw-re">Regrow</button></div></div>`;
  const cv = root.querySelector("canvas"), x = cv.getContext("2d"), say = root.querySelector(".lw-say"), dpr = Math.min(3, Math.max(2, devicePixelRatio || 1));
  cv.width = W * dpr; cv.height = H * dpr; cv.style.aspectRatio = `${W}/${H}`;
  const cut = new Uint8Array(levels.length), pops = [], keys = new Set(), m = { x:PAD + C * 1.5, y:TOP + C * 3.5, a:0, v:0 };
  const t0 = Date.parse(start), day = d => new Intl.DateTimeFormat("en-US", { timeZone:"UTC", month:"short", day:"numeric" }).format(t0 + d * 864e5);
  let aim = null, mown = 0, got = 0, combo = 0, best = 0, lastCut = 0, raf = 0, on = false, then = 0, ended = false;
  const days = [...levels].filter(l => l > 0).length;
  const tell = t => { say.textContent = t; };
  const reset = () => { cut.fill(0); pops.length = 0; Object.assign(m, { x:PAD + C * 1.5, y:TOP + C * 3.5, a:0, v:0 }); aim = null; mown = got = combo = best = 0; ended = false; tell(matchMedia("(hover:none)").matches ? "Drag on the grass to drive." : "Point where to mow, or use the arrow keys."); draw(0); };
  function draw(now){
    const s = getComputedStyle(root), ink = s.getPropertyValue("--ink").trim(), paper = s.getPropertyValue("--paper").trim(), blue = s.getPropertyValue("--jay").trim();
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); x.lineCap = "round";
    for (let d = 0; d < levels.length; d++){
      const c = (d / 7) | 0, r = d % 7, l = +levels[d], px = PAD + c * C, py = TOP + r * C;
      if (cut[d]){ x.globalAlpha = .07; x.fillStyle = ink; x.fillRect(px + 1, py + 1, C - 2, C - 2); x.globalAlpha = 1; continue; }
      x.strokeStyle = ink; x.globalAlpha = l ? 1 : .22; x.lineWidth = 1.5;
      const n = l ? 2 + l : 2, h = l ? 3 + l * 2.7 : 2; x.beginPath();
      for (let k = 0; k < n; k++){ const bx = px + 2.5 + k * (C - 5) / (n - 1), sw = still() || !l ? 0 : Math.sin(now / 620 + c * .5 + r + k) * (.35 + l * .3), hh = h * (.72 + ((d * 7 + k * 13) % 10) / 24); x.moveTo(bx, py + C - 1.5); x.quadraticCurveTo(bx, py + C - hh * .6, bx + sw, py + C - 1.5 - hh); }
      x.stroke(); x.globalAlpha = 1;
      if (counts[d] >= 50){ x.fillStyle = blue; x.beginPath(); x.arc(px + C * .5, py - 2.5, 2.3, 0, 7); x.fill(); }
    }
    x.save(); x.translate(m.x, m.y); x.rotate(m.a); x.fillStyle = paper; x.strokeStyle = ink; x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(-9, -3); x.lineTo(-17, -5); x.moveTo(-9, 3); x.lineTo(-17, 5); x.moveTo(-17, -6); x.lineTo(-17, 6); x.stroke();
    x.fillStyle = ink; [[-6, -8], [4, -8], [-6, 6], [4, 6]].forEach(([a, b]) => x.fillRect(a, b, 5, 2.6));
    x.fillStyle = blue; x.beginPath(); x.roundRect(-9, -6, 19, 12, 3); x.fill(); x.stroke(); x.fillStyle = paper; x.beginPath(); x.arc(0, 0, 3, 0, 7); x.fill(); x.stroke(); x.restore();
    x.font = '700 9px "JetBrains Mono", monospace'; x.textAlign = "center";
    for (const p of pops){ x.globalAlpha = Math.max(0, 1 - p.t / 800); x.lineWidth = 3; x.strokeStyle = paper; x.fillStyle = ink; const y = p.y - p.t / 60; x.strokeText(p.s, p.x, y); x.fillText(p.s, p.x, y); } x.globalAlpha = 1;
  }
  function step(now){
    raf = 0; if (!on) return; const dt = Math.min(50, now - then || 16); then = now;
    const kx = (keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0), ky = (keys.has("d") ? 1 : 0) - (keys.has("u") ? 1 : 0); let tx = 0, ty = 0;
    if (kx || ky){ aim = null; tx = kx; ty = ky; } else if (aim){ tx = aim.x - m.x; ty = aim.y - m.y; if (Math.hypot(tx, ty) < 5) tx = ty = 0; }
    const go = tx || ty; m.v += ((go ? .15 : 0) - m.v) * .16;
    if (go){ let da = Math.atan2(ty, tx) - m.a; da = Math.atan2(Math.sin(da), Math.cos(da)); m.a += da * Math.min(1, dt / 90); }
    m.x = Math.max(PAD, Math.min(W - PAD, m.x + Math.cos(m.a) * m.v * dt)); m.y = Math.max(TOP, Math.min(TOP + ROWS * C, m.y + Math.sin(m.a) * m.v * dt));
    for (let c = Math.floor((m.x - PAD - 8) / C); c <= (m.x - PAD + 8) / C; c++) for (let r = Math.floor((m.y - TOP - 7) / C); r <= (m.y - TOP + 7) / C; r++){
      const d = c * 7 + r; if (c < 0 || r < 0 || r > 6 || d >= levels.length || cut[d]) continue; cut[d] = 1;
      if (levels[d] > 0){ mown++; got += counts[d]; combo = now - lastCut < 900 ? combo + 1 : 1; best = Math.max(best, combo); lastCut = now; if (counts[d] > 3) pops.push({ x:PAD + c * C + C / 2, y:TOP + r * C, s:"+" + counts[d], t:0 });
        tell(`${day(d)}: ${counts[d]}. ${got.toLocaleString("en-US")} contributions mown${combo > 2 ? `, combo ×${combo}` : ""}`); }
    }
    if (mown === days && !ended){ ended = true; tell(`The whole year, mown. Best combo ×${best}.`); if (onEnd) onEnd(); }
    for (const p of pops) p.t += dt; while (pops.length && pops[0].t > 800) pops.shift();
    const lw = cv.parentNode; if (lw.scrollWidth > lw.clientWidth + 2) lw.scrollLeft = m.x / W * cv.clientWidth - lw.clientWidth / 2;  /* small screens follow the mower */
    draw(now); if (!still() || go || pops.length || m.v > .004) raf = requestAnimationFrame(step);
  }
  const wake = () => { if (!raf && on){ then = performance.now(); raf = requestAnimationFrame(step); } };
  const at = e => { const b = cv.getBoundingClientRect(); return { x:(e.clientX - b.left) / b.width * W, y:(e.clientY - b.top) / b.height * H }; };
  cv.addEventListener("pointermove", e => { if (e.pointerType === "touch" && !e.pressure) return; aim = at(e); wake(); });
  cv.addEventListener("pointerdown", e => { aim = at(e); wake(); }); cv.addEventListener("pointerleave", () => { aim = null; });
  const KEY = { ArrowRight:"r", ArrowLeft:"l", ArrowUp:"u", ArrowDown:"d", d:"r", a:"l", w:"u", s:"d" };
  cv.addEventListener("keydown", e => { const k = KEY[e.key]; if (!k || e.metaKey || e.ctrlKey) return; e.preventDefault(); keys.add(k); wake(); });
  cv.addEventListener("keyup", e => { keys.delete(KEY[e.key]); }); cv.addEventListener("blur", () => keys.clear());
  root.querySelector(".lw-re").addEventListener("click", () => { reset(); wake(); });
  const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }); io.observe(cv); reset();
  return { stop(){ on = false; io.disconnect(); cancelAnimationFrame(raf); }, focus(){ cv.focus({ preventScroll:true }); } };
}
