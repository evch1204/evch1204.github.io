/* A globe drawn one pixel at a time, in ink on paper.
   Every pixel of the disc is worked out once (which latitude, which longitude at rest, how much light), so a frame
   is only a table lookup per pixel. That keeps a full-width globe under a millisecond or two on a laptop. */

const LW = 1440, LH = 720, RAD = Math.PI / 180;
/* 8 × 8 ordered-dither thresholds */
const B8 = (() => { let m = [[0]]; for (let n = 1; n < 8; n *= 2){ const s = m.length, o = Array.from({ length:s * 2 }, () => Array(s * 2));
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++){ const v = m[y][x] * 4; o[y][x] = v; o[y][x + s] = v + 2; o[y + s][x] = v + 3; o[y + s][x + s] = v + 1; } m = o; }
  return Float32Array.from(m.flat(), v => (v + .5) / 64); })();

let land = null;
const landReady = new Promise(done => { const im = new Image(); im.onload = () => {
  const c = document.createElement("canvas"); c.width = LW; c.height = LH; const x = c.getContext("2d", { willReadFrequently:true }); x.drawImage(im, 0, 0, LW, LH);
  const d = x.getImageData(0, 0, LW, LH).data; land = new Uint8Array(LW * LH); for (let i = 0; i < land.length; i++) land[i] = d[i * 4] > 127 ? 1 : 0; done();
}; im.onerror = done; im.src = "/assets/land.png"; });

export const PLACES = {
  taiwan:{ name:"Taiwan", lat:25.03, lon:121.56 },
  shanghai:{ name:"Shanghai", lat:31.23, lon:121.47 },
  california:{ name:"San Jose", lat:37.34, lon:-121.89 },
};
const unit = p => { const a = p.lat * RAD, b = p.lon * RAD; return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; };
/* great-circle path between two places, lifted off the ground in the middle */
function path(a, b, lift){
  const u = unit(a), v = unit(b), w = Math.acos(Math.min(1, u[0]*v[0] + u[1]*v[1] + u[2]*v[2])), n = Math.max(24, Math.round(w * 260));
  return Array.from({ length:n + 1 }, (_, i) => { const t = i / n, p = Math.sin((1 - t) * w) / Math.sin(w), q = Math.sin(t * w) / Math.sin(w), h = 1 + Math.sin(Math.PI * t) * lift; return u.map((c, k) => (c * p + v[k] * q) * h); });
}
const rgb = css => { const c = document.createElement("canvas"); c.width = c.height = 1; const x = c.getContext("2d"); x.fillStyle = css; x.fillRect(0, 0, 1, 1); const [r, g, b] = x.getImageData(0, 0, 1, 1).data; return (255 << 24 | b << 16 | g << 8 | r) >>> 0; };
const smooth = t => t * t * (3 - 2 * t);

export class Globe {
  /* fit(w, h) → { r, cx, cy } in CSS pixels. lat is the tilt, lon the longitude facing you. */
  constructor(canvas, { fit, lat = -18, lon = 180, px = 2, still = () => false, labels = null, spin = 0, onframe = null }){
    Object.assign(this, { canvas, fit, lat, lon, base:lon, px, still, labels, spin, onframe, drag:0, vel:0, dev:0, t:0, ripples:[], hop:[1, 1], on:false });
    this.x = canvas.getContext("2d");
    const { taiwan, shanghai, california } = PLACES;
    this.legs = [path(taiwan, shanghai, .02), path(shanghai, california, .17)];
    this.colors();
    new ResizeObserver(() => { this.size(); this.draw(); this.run(); }).observe(canvas);
    new IntersectionObserver(([e]) => { this.on = e.isIntersecting; if (this.on) this.run(); }).observe(canvas);
    const mo = new MutationObserver(() => { this.colors(); this.draw(); this.run(); }); mo.observe(document.documentElement, { attributes:true, attributeFilter:["data-theme","class"] });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { this.colors(); this.draw(); });
    this.pointer();
    addEventListener("scroll", () => { if (this.on && this.still()) this.run(); }, { passive:true });  /* with motion off, only scrolling moves it */
    landReady.then(() => { this.size(); this.born = performance.now(); if (this.still()) this.dev = 1; this.draw(); this.run(); });
  }
  colors(){
    const s = getComputedStyle(document.documentElement), v = k => rgb(s.getPropertyValue(k).trim() || "#000");
    this.ink = v("--ink"); this.paper = v("--paper"); this.jay = v("--jay");
    this.night = (this.paper & 255) < 128;
  }
  size(){
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h || !land) return;
    const px = this.px = innerWidth > 1900 ? 3 : 2, W = Math.ceil(w / px), H = Math.ceil(h / px);
    this.W = W; this.H = H; this.canvas.width = W; this.canvas.height = H; this.img = this.x.createImageData(W, H); this.buf = new Uint32Array(this.img.data.buffer);
    const f = this.fit(w, h), R = this.R = f.r / px, cx = this.cx = f.cx / px, cy = this.cy = f.cy / px, ct = Math.cos(this.lat * RAD), st = Math.sin(this.lat * RAD);
    const idx = [], row = [], col = [], sea = [], soil = [], thr = [], halo = [];
    const lx = -.42, ly = .62, lz = .66;                                         /* the light, up and to the left */
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      const nx = (x + .5 - cx) / R, ny = -(y + .5 - cy) / R, d2 = nx * nx + ny * ny, th = B8[(y & 7) * 8 + (x & 7)];
      if (d2 > 1){ const g = (Math.sqrt(d2) - 1) * R / 15, up = Math.max(0, Math.min(1, (ny + nx * -.5 + .15) / .9)); if (g < 1 && th < .22 * up * (1 - g) ** 1.4) halo.push(y * W + x); continue; }
      const nz = Math.sqrt(1 - d2), Y = ny * ct + nz * st, Z = nz * ct - ny * st;  /* undo the tilt */
      const lat = Math.asin(Math.max(-1, Math.min(1, Y))), lon = Math.atan2(nx, Z);
      const lit = Math.max(0, nx * lx + ny * ly + nz * lz), rim = 1 - nz;
      idx.push(y * W + x); row.push(Math.min(LH - 1, Math.floor((.5 - lat / Math.PI) * LH)) * LW); col.push(Math.floor((lon / (2 * Math.PI) + 1) * LW));
      sea.push(.06 + (1 - lit) * .34 + rim ** 4 * .3); soil.push(.5 + (1 - lit) * .42); thr.push(th);
    }
    this.idx = Int32Array.from(idx); this.row = Int32Array.from(row); this.col = Int32Array.from(col); this.sea = Float32Array.from(sea); this.soil = Float32Array.from(soil); this.thr = Float32Array.from(thr); this.halo = Int32Array.from(halo);
  }
  /* unit vector (with height) → canvas pixels, plus whether it can be seen */
  put([X, Y, Z]){
    const l = this.lon * RAD, x1 = X * Math.cos(l) - Z * Math.sin(l), z1 = X * Math.sin(l) + Z * Math.cos(l), ct = Math.cos(this.lat * RAD), st = Math.sin(this.lat * RAD);
    const y2 = Y * ct - z1 * st, z2 = Y * st + z1 * ct;
    return [this.cx + x1 * this.R, this.cy - y2 * this.R, z2 > 0 || x1 * x1 + y2 * y2 > 1, z2 > 0];
  }
  dot(x, y, s, c){ x = Math.round(x - s / 2); y = Math.round(y - s / 2); for (let j = Math.max(0, y); j < Math.min(this.H, y + s); j++) for (let i = Math.max(0, x); i < Math.min(this.W, x + s); i++) this.buf[j * this.W + i] = c; }
  draw(){
    if (!this.buf) return;
    const { buf, idx, row, col, sea, soil, thr, halo, ink, night, W } = this, n = idx.length, dev = this.dev;
    buf.fill(0);
    if (dev > .6) for (let i = 0; i < halo.length; i++) buf[halo[i]] = ink;
    const turn = Math.floor((((this.lon % 360) + 360) % 360 + 180) / 360 * LW) % LW, rip = this.ripples;
    for (let i = 0; i < n; i++){
      const isLand = land[row[i] + (col[i] + turn) % LW]; let v = isLand ? soil[i] : sea[i];
      if (night) v = isLand ? 1.12 - v : (.5 - v) * .5;                          /* on dark paper the pixels are light, not shade */
      if (rip.length && !isLand){ const p = idx[i], x = p % W, y = (p / W) | 0;
        for (let k = 0; k < rip.length; k++){ const q = rip[k], dx = x - q.x, dy = (y - q.y) * 1.5, d = Math.sqrt(dx * dx + dy * dy) - q.r; if (d > -9 && d < 9) v += (1 - Math.abs(d) / 9) * q.a; } }
      if (thr[i] < v * dev) buf[idx[i]] = ink;
    }
    this.route(); this.x.putImageData(this.img, 0, 0); this.tag();
  }
  route(){
    /* paper behind, blue in front, so the line reads over land and sea */
    const seen = this.legs.map((L, k) => { const m = Math.round((L.length - 1) * Math.min(1, this.hop[k] * (this.dev >= 1 ? 1 : 0))); return L.slice(0, m + 1).map(p => { const q = this.put(p); return k ? q : [q[0], q[1], q[3]]; }); });
    seen.forEach(s => s.length > 1 && s.forEach(([x, y, v]) => v && this.dot(x, y, 5, this.paper)));
    seen.forEach(s => s.length > 1 && s.forEach(([x, y, v], i) => v && i % 6 < 4 && this.dot(x, y, 2, this.jay)));
    if (this.dev >= 1) for (const p of Object.values(PLACES)){ const [x, y,, v] = this.put(unit(p)); if (v){ this.dot(x, y, 9, this.paper); this.dot(x, y, 7, this.jay); this.dot(x, y, 3, this.paper); } }
    const k = this.hop[1] > 0 ? 1 : 0, L = this.legs[k], h = this.hop[k];
    if (this.dev >= 1 && h > .01 && h < .995){ const i = Math.max(1, Math.min(L.length - 2, Math.round(h * (L.length - 1)))), a = this.put(L[i - 1]), b = this.put(L[i + 1]), c = this.put(L[i]); if (c[2]) this.plane(c[0], c[1], Math.atan2(b[1] - a[1], b[0] - a[0])); }
  }
  plane(x, y, a){
    const S = 34, c = this.pc || (this.pc = Object.assign(document.createElement("canvas"), { width:S, height:S })), g = this.pg || (this.pg = c.getContext("2d", { willReadFrequently:true }));
    const shape = new Path2D("M13 0C13-1.6 9-2.1 6-2.1H3.4L-3-11H-6L-2.6-2.1H-8L-10.6-5H-12.6L-11.2 0L-12.6 5H-10.6L-8 2.1H-2.6L-6 11H-3L3.4 2.1H6C9 2.1 13 1.6 13 0Z");
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.translate(S / 2, S / 2); g.rotate(a); g.fillStyle = "#f00"; g.strokeStyle = "#0f0"; g.lineWidth = 5; g.lineJoin = "round"; g.stroke(shape); g.fill(shape);
    const d = g.getImageData(0, 0, S, S).data, ox = Math.round(x) - S / 2, oy = Math.round(y) - S / 2;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++){ const q = (j * S + i) * 4, X = ox + i, Y = oy + j; if (d[q + 3] < 128 || X < 0 || Y < 0 || X >= this.W || Y >= this.H) continue; this.buf[Y * this.W + X] = d[q] > 127 ? this.ink : this.paper; }
  }
  tag(){
    if (!this.labels) return;
    for (const el of this.labels){ const [x, y,, v] = this.put(unit(PLACES[el.dataset.place])); const inside = x > 0 && x < this.W && y > 0 && y < this.H; el.style.transform = `translate(${Math.round(x * this.px)}px,${Math.round(y * this.px)}px)`; el.classList.toggle("off", !v || !inside || this.dev < 1); }
  }
  pointer(){
    const c = this.canvas; let last = null, lastRip = 0;
    const at = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) / this.px, (e.clientY - b.top) / this.px]; };
    c.addEventListener("pointerdown", e => { last = e.clientX; this.vel = 0; this.held = true; c.setPointerCapture(e.pointerId); c.classList.add("held"); });
    c.addEventListener("pointermove", e => {
      if (this.held){ const d = (e.clientX - last) * .16; last = e.clientX; this.drag -= d; this.vel = -d; if (this.still()){ this.lon = this.base + this.drag; this.draw(); } return; }
      if (this.still() || e.pointerType === "touch") return;
      const now = performance.now(); if (now - lastRip > 90 && this.ripples.length < 7){ lastRip = now; const [x, y] = at(e); this.ripples.push({ x, y, r:2, a:.34 }); }
    });
    const up = () => { this.held = false; c.classList.remove("held"); };
    c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
  }
  run(){
    if (this.raf || !this.on || !this.buf) return; let then = performance.now();
    const step = now => {
      this.raf = 0; if (!this.on) return;
      const dt = Math.min(64, now - then); if (dt < 24){ this.raf = requestAnimationFrame(step); return; } then = now;
      if (this.still()){ this.dev = 1; if (this.onframe) this.onframe(this, 0, true); this.lon = this.base + this.drag; this.draw(); return; }
      this.t += dt; this.dev = Math.min(1, smooth(Math.min(1, (now - this.born) / 1100)));
      if (!this.held){ this.drag += this.vel; this.vel *= .93; if (Math.abs(this.vel) < .02){ this.vel = 0; this.drag *= .985; } }
      this.ripples = this.ripples.filter(q => { q.r += dt * .05; q.a *= .955; return q.a > .03; });
      if (this.onframe) this.onframe(this, dt, false);
      this.lon = this.base + this.drag + (this.spin ? Math.sin(this.t / 9000) * this.spin : 0);
      this.draw(); this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
}
