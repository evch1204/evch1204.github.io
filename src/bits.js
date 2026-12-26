/* ---------------- 1-bit engine ---------------- */
export const BAYER = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v => (v + .5) / 16);
export function lumOf(src, w, h, contrast = 0){
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0,0,w,h); x.drawImage(src,0,0,w,h);
  const d = x.getImageData(0,0,w,h).data, L = new Float32Array(w*h), k = (100 + contrast) / 100;
  for (let i = 0; i < w*h; i++){ let v = (0.2126*d[i*4] + 0.7152*d[i*4+1] + 0.0722*d[i*4+2]) / 255; L[i] = Math.min(1, Math.max(0, (v - .5) * k + .5)); }
  return L;
}
export function dither(L, w, h, out, algo = "bayer", ink = [22,21,19]){
  out.width = w; out.height = h;
  const x = out.getContext("2d"), img = x.createImageData(w,h), p = img.data, E = algo === "fs" ? Float32Array.from(L) : L;
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++){
    const n = y*w + i; let on;
    if (algo === "fs"){ const old = E[n]; const nv = old < .5 ? 0 : 1; on = nv === 0; const er = old - nv;
      if (i+1 < w) E[n+1] += er*7/16; if (y+1 < h){ if (i) E[n+w-1] += er*3/16; E[n+w] += er*5/16; if (i+1 < w) E[n+w+1] += er/16; } }
    else if (algo === "threshold") on = L[n] < .5;
    else on = L[n] < BAYER[(y%4)*4 + (i%4)];
    if (on){ p[n*4] = ink[0]; p[n*4+1] = ink[1]; p[n*4+2] = ink[2]; p[n*4+3] = 255; }
  }
  x.putImageData(img,0,0); return out;
}

/* procedural grayscale scenes, one per project */
export function scene(kind, w, h){
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
  const g = v => `rgb(${v},${v},${v})`;
  const rad = (cx,cy,r0,r1,a,b) => { const q = x.createRadialGradient(cx,cy,r0,cx,cy,r1); q.addColorStop(0,g(a)); q.addColorStop(1,g(b)); return q; };
  const lin = (x0,y0,x1,y1,a,b) => { const q = x.createLinearGradient(x0,y0,x1,y1); q.addColorStop(0,g(a)); q.addColorStop(1,g(b)); return q; };
  x.fillStyle = "#fff"; x.fillRect(0,0,w,h); x.lineCap = "round"; x.lineJoin = "round";
  const W = w, H = h;
  switch(kind){
    case "calendar": {
      const cx = W*.5, top = H*.14, cw = W*.5, ch = H*.72, l = cx - cw/2;
      x.fillStyle = lin(l,top,l+cw,top+ch,150,235); x.fillRect(l,top,cw,ch);
      x.fillStyle = g(10); x.fillRect(l,top,cw,ch*.18);
      x.fillStyle = g(10); x.fillRect(l+cw*.22,top-H*.06,4,H*.1); x.fillRect(l+cw*.75,top-H*.06,4,H*.1);
      const cols = 7, rows = 4, gx = cw/cols, gy = ch*.82/rows;
      x.strokeStyle = g(40); x.lineWidth = 1;
      for (let r=0;r<rows;r++) for (let k=0;k<cols;k++){ x.strokeRect(l+k*gx+2, top+ch*.18+r*gy+2, gx-4, gy-4); }
      x.fillStyle = g(0); x.fillRect(l+4*gx+2, top+ch*.18+2*gy+2, gx-4, gy-4);
      x.strokeStyle = g(0); x.lineWidth = 5; x.beginPath(); x.moveTo(W*.78,H*.62); x.lineTo(W*.84,H*.72); x.lineTo(W*.95,H*.46); x.stroke();
      break; }
    case "chat": {
      x.fillStyle = rad(W*.3,H*.35,4,W*.35,30,200); x.beginPath(); x.roundRect(W*.08,H*.14,W*.42,H*.42,10); x.fill();
      x.beginPath(); x.moveTo(W*.16,H*.54); x.lineTo(W*.14,H*.68); x.lineTo(W*.26,H*.55); x.fill();
      x.strokeStyle = g(0); x.lineWidth = 2.5; x.beginPath(); x.roundRect(W*.52,H*.42,W*.4,H*.38,10); x.stroke();
      x.fillStyle = "#fff"; x.font = `800 ${H*.26}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("A", W*.29, H*.36);
      x.fillStyle = g(0); x.font = `700 ${H*.22}px sans-serif`; x.fillText("文", W*.72, H*.62);
      x.fillStyle = g(0); [[.6,.18],[.72,.18],[.84,.18]].forEach(([a,b])=>{ x.beginPath(); x.arc(W*a,H*b,3.5,0,7); x.fill(); });
      x.strokeStyle = g(60); x.lineWidth = 1.5; x.beginPath(); x.moveTo(W*.6,H*.18); x.lineTo(W*.84,H*.18); x.stroke();
      break; }
    case "receipt": {
      const l = W*.32, r = W*.62, t = H*.08, b = H*.86;
      x.fillStyle = lin(l,t,r,b,250,175); x.beginPath(); x.moveTo(l,t); x.lineTo(r,t); x.lineTo(r,b);
      for (let k=0;k<8;k++){ x.lineTo(r-(k+.5)*(r-l)/8, b-(k%2?0:7)); } x.lineTo(l,b); x.closePath(); x.fill();
      x.strokeStyle = g(0); x.lineWidth = 1.6; x.stroke();
      x.fillStyle = g(0); for (let k=0;k<5;k++){ x.fillRect(l+8, t+12+k*11, (r-l)*(.35+((k*37)%40)/100), 3); x.fillRect(r-24, t+12+k*11, 16, 3); }
      x.fillRect(l+8, b-26, r-l-16, 4);
      x.fillStyle = rad(W*.8,H*.62,2,W*.14,40,230); x.beginPath(); x.roundRect(W*.68,H*.44,W*.24,H*.34,6); x.fill();
      x.strokeStyle = g(0); x.lineWidth = 3; x.beginPath(); x.arc(W*.8,H*.46,W*.06,Math.PI,0); x.stroke();
      break; }
    case "helmet": {
      x.fillStyle = rad(W*.3,H*.36,3,W*.26,90,10); x.beginPath(); x.ellipse(W*.34,H*.56,W*.2,H*.36,0,Math.PI,0); x.fill();
      x.fillStyle = g(0); x.fillRect(W*.1,H*.54,W*.48,H*.07);
      x.fillStyle = g(200); x.fillRect(W*.32,H*.22,W*.04,H*.32);
      x.setLineDash([5,4]); x.strokeStyle = g(0); x.lineWidth = 1.5; x.strokeRect(W*.08,H*.12,W*.52,H*.58); x.setLineDash([]);
      x.fillStyle = g(0); x.font = `700 ${Math.round(H*.09)}px monospace`; x.fillText("PPE 0.98", W*.08, H*.08+2);
      x.fillStyle = rad(W*.8,H*.5,2,W*.13,250,0); x.beginPath(); x.arc(W*.8,H*.5,W*.12,0,7); x.fill();
      x.strokeStyle = g(0); x.lineWidth = 2; x.beginPath(); x.arc(W*.8,H*.5,W*.15,0,7); x.stroke();
      x.fillStyle = g(0); x.fillRect(W*.78,H*.78,W*.04,H*.14); x.fillRect(W*.7,H*.9,W*.2,H*.04);
      break; }
    case "posture": {
      x.fillStyle = rad(W*.44,H*.6,2,W*.22,30,255); x.fillRect(0,0,W,H);
      x.strokeStyle = g(0); x.lineWidth = 5;
      x.beginPath(); x.arc(W*.45,H*.2,H*.08,0,7); x.stroke();
      x.beginPath(); x.moveTo(W*.44,H*.3); x.quadraticCurveTo(W*.38,H*.5,W*.42,H*.66); x.lineTo(W*.6,H*.66); x.lineTo(W*.62,H*.9); x.stroke();
      x.beginPath(); x.moveTo(W*.42,H*.38); x.lineTo(W*.56,H*.48); x.lineTo(W*.66,H*.44); x.stroke();
      x.lineWidth = 3; x.beginPath(); x.moveTo(W*.34,H*.3); x.lineTo(W*.36,H*.7); x.lineTo(W*.62,H*.72); x.moveTo(W*.4,H*.72); x.lineTo(W*.38,H*.92); x.moveTo(W*.58,H*.72); x.lineTo(W*.6,H*.92); x.stroke();
      x.fillStyle = g(0); x.fillRect(W*.64,H*.4,W*.2,H*.03); x.fillRect(W*.72,H*.43,W*.02,H*.48);
      break; }
    case "sun": {
      x.fillStyle = lin(0,0,0,H,255,180); x.fillRect(0,0,W,H);
      x.fillStyle = rad(W*.5,H*.82,2,W*.3,0,120); x.beginPath(); x.arc(W*.5,H*.82,W*.22,Math.PI,0); x.fill();
      x.strokeStyle = g(0); x.lineWidth = 2;
      for (let k=0;k<=12;k++){ const a = Math.PI + k*Math.PI/12; x.beginPath(); x.moveTo(W*.5+Math.cos(a)*W*.26,H*.82+Math.sin(a)*W*.26); x.lineTo(W*.5+Math.cos(a)*W*.36,H*.82+Math.sin(a)*W*.36); x.stroke(); }
      x.fillStyle = g(0); x.fillRect(0,H*.82,W,2);
      break; }
    case "court": {
      x.strokeStyle = g(0); x.lineWidth = 2;
      x.strokeRect(W*.08,H*.1,W*.84,H*.84); x.strokeRect(W*.38,H*.1,W*.24,H*.42);
      x.beginPath(); x.arc(W*.5,H*.52,W*.12,0,Math.PI); x.stroke();
      x.beginPath(); x.arc(W*.5,H*.14,W*.36,.05,Math.PI-.05); x.stroke();
      x.beginPath(); x.arc(W*.5,H*.18,4,0,7); x.stroke();
      let s = 7; const rnd = () => (s = (s*9301 + 49297) % 233280) / 233280;
      for (let k=0;k<70;k++){ const a = rnd()*Math.PI, r = rnd()*W*.42; const px = W*.5+Math.cos(a)*r, py = H*.16+Math.sin(a)*r*.9; if (py > H*.9) continue;
        x.fillStyle = rad(px,py,0,6,Math.round(rnd()*120),255); x.beginPath(); x.arc(px,py,5,0,7); x.fill(); }
      break; }
    case "bars": {
      const n = 7, bw = W*.08;
      for (let k=0;k<n;k++){ const bh = H*(.2 + ((k*53)%60)/100); const bx = W*.12 + k*W*.1;
        x.fillStyle = lin(0,H*.9-bh,0,H*.9,10,190); x.fillRect(bx,H*.9-bh,bw,bh); }
      x.fillStyle = g(0); x.fillRect(W*.08,H*.9,W*.82,2);
      x.strokeStyle = g(0); x.lineWidth = 2; x.beginPath(); x.moveTo(W*.14,H*.5); x.lineTo(W*.36,H*.34); x.lineTo(W*.56,H*.42); x.lineTo(W*.82,H*.14); x.stroke();
      x.fillStyle = g(0); x.beginPath(); x.moveTo(W*.82,H*.1); x.lineTo(W*.82,H*.28); x.lineTo(W*.86,H*.24); x.lineTo(W*.89,H*.31); x.lineTo(W*.91,H*.3); x.lineTo(W*.88,H*.23); x.lineTo(W*.93,H*.23); x.closePath(); x.fill();
      break; }
    case "thermo": {
      x.fillStyle = lin(0,H*.1,0,H*.9,240,40); x.beginPath(); x.roundRect(W*.2,H*.1,W*.07,H*.62,10); x.fill();
      x.strokeStyle = g(0); x.lineWidth = 2; x.stroke();
      x.fillStyle = g(0); x.beginPath(); x.arc(W*.235,H*.78,H*.11,0,7); x.fill();
      for (let k=0;k<6;k++) x.fillRect(W*.29,H*.16+k*H*.09,W*.03,2);
      x.strokeStyle = g(0); x.lineWidth = 2.5; x.beginPath();
      for (let i=0;i<=60;i++){ const px = W*.4 + i*W*.009, py = H*.3 + Math.sin(i/6)*H*.1; i ? x.lineTo(px,py) : x.moveTo(px,py); } x.stroke();
      x.fillStyle = rad(W*.72,H*.66,2,W*.14,20,200); x.beginPath(); x.ellipse(W*.72,H*.66,W*.12,H*.13,-.6,0,7); x.fill();
      x.strokeStyle = g(0); x.lineWidth = 3; x.beginPath(); x.moveTo(W*.62,H*.92); x.quadraticCurveTo(W*.66,H*.78,W*.8,H*.56); x.stroke();
      break; }
    case "chip": {
      x.fillStyle = lin(0,0,W,H,110,235); x.beginPath(); x.roundRect(1,1,W-2,H-2,5); x.fill();
      x.strokeStyle = g(0); x.lineWidth = 1.4; x.stroke(); x.beginPath();
      x.moveTo(W*.34,1); x.lineTo(W*.34,H-1); x.moveTo(W*.66,1); x.lineTo(W*.66,H-1);
      x.moveTo(1,H*.36); x.lineTo(W*.34,H*.36); x.moveTo(1,H*.64); x.lineTo(W*.34,H*.64);
      x.moveTo(W*.66,H*.36); x.lineTo(W-1,H*.36); x.moveTo(W*.66,H*.64); x.lineTo(W-1,H*.64); x.stroke();
      break; }
    case "notch": {
      x.fillStyle = lin(0,H*.1,0,H*.8,215,140); x.beginPath(); x.roundRect(W*.16,H*.08,W*.68,H*.74,8); x.fill(); x.strokeStyle = g(0); x.lineWidth = 3; x.stroke();
      x.fillStyle = "#fff"; x.fillRect(W*.19,H*.14,W*.62,H*.62); x.fillStyle = g(0); x.beginPath(); x.roundRect(W*.33,H*.1,W*.34,H*.36,[0,0,9,9]); x.fill();
      x.fillStyle = "#fff"; x.fillRect(W*.37,H*.2,W*.16,3); x.fillRect(W*.37,H*.28,W*.22,3); x.beginPath(); x.roundRect(W*.37,H*.34,W*.1,H*.07,2); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 1.5; x.strokeRect(W*.5,H*.345,W*.1,H*.06);
      x.fillStyle = g(150); for (let k=0;k<4;k++) x.fillRect(W*.23,H*(.52+k*.055),W*(.22+((k*29)%30)/100),2);
      x.fillStyle = g(0); x.beginPath(); x.moveTo(W*.1,H*.84); x.lineTo(W*.9,H*.84); x.lineTo(W*.86,H*.93); x.lineTo(W*.14,H*.93); x.closePath(); x.fill();
      break; }
    case "emg": {
      x.strokeStyle = g(0); for (let r=0;r<3;r++){ const y0 = H*(.24+r*.27); x.lineWidth = 2; x.beginPath(); x.moveTo(W*.1,y0);
        for (let k=0;k<=90;k++){ const b = Math.exp(-(((k%30)-15)**2)/(12+r*8)); x.lineTo(W*.1+k*W*.009, y0 + Math.sin(k*2.4)*b*H*(.13-r*.03)); } x.stroke(); }
      x.fillStyle = lin(0,0,0,H,235,170); x.globalCompositeOperation = "multiply"; x.fillRect(W*.37,H*.08,W*.27,H*.84); x.globalCompositeOperation = "source-over";
      x.setLineDash([4,4]); x.lineWidth = 1.5; x.strokeRect(W*.37,H*.08,W*.27,H*.84); x.setLineDash([]);
      break; }
    case "lawn": {
      const z = W*.052; for (let r=0;r<5;r++) for (let k=0;k<16;k++){ const v = (k*37+r*61+k*r*13)%100, mown = r===2 && k<8; const px = W*.08+k*z, py = H*.3+r*z*1.05;
        x.fillStyle = mown ? g(248) : g(230 - v*2.1); x.fillRect(px,py,z-2,z-2); if (!mown && v>62){ x.fillStyle = g(0); x.fillRect(px+1,py-4,2,5); x.fillRect(px+4,py-6,2,7); } }
      const mx = W*.08+8*z, my = H*.3+2*z*1.05; x.fillStyle = g(0); x.fillRect(mx,my-6,z*1.5,z+2); x.fillRect(mx-z*.9,my-15,z*.9,3); x.fillRect(mx-z*.2,my-13,3,10);
      x.fillStyle = "#fff"; x.fillRect(mx+4,my-2,6,4); x.fillStyle = g(0); [0,1].forEach(q => { x.beginPath(); x.arc(mx+3+q*z*1.1,my+z-2,4,0,7); x.fill(); });
      break; }
    case "route": {
      x.strokeStyle = g(175); x.lineWidth = 2; for (let k=0;k<7;k++){ x.beginPath(); x.moveTo(W*(.14+k*.12),H*.08); x.lineTo(W*(.14+k*.12),H*.92); x.stroke(); } for (let k=0;k<5;k++){ x.beginPath(); x.moveTo(W*.1,H*(.14+k*.18)); x.lineTo(W*.9,H*(.14+k*.18)); x.stroke(); }
      x.fillStyle = lin(0,H*.5,0,H*.9,200,90); x.fillRect(W*.63,H*.52,W*.22,H*.15);
      x.strokeStyle = g(0); x.lineWidth = 5; x.beginPath(); x.moveTo(W*.26,H*.86); x.lineTo(W*.26,H*.32); x.lineTo(W*.5,H*.32); x.lineTo(W*.5,H*.14); x.lineTo(W*.74,H*.14); x.lineTo(W*.74,H*.5); x.stroke();
      [[.26,.86],[.26,.32],[.5,.14]].forEach(([a,b]) => { x.fillStyle = "#fff"; x.beginPath(); x.arc(W*a,H*b,6,0,7); x.fill(); x.lineWidth = 2.5; x.stroke(); });
      x.fillStyle = g(0); x.beginPath(); x.arc(W*.74,H*.36,9,Math.PI,0); x.lineTo(W*.74,H*.54); x.closePath(); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(W*.74,H*.35,3,0,7); x.fill();
      break; }
    case "doc": {
      x.fillStyle = lin(W*.4,0,W*.8,H,190,110); x.fillRect(W*.39,H*.14,W*.34,H*.8); x.fillStyle = "#fff"; x.strokeStyle = g(0); x.lineWidth = 3; x.beginPath(); x.moveTo(W*.31,H*.06); x.lineTo(W*.56,H*.06); x.lineTo(W*.66,H*.23); x.lineTo(W*.66,H*.86); x.lineTo(W*.31,H*.86); x.closePath(); x.fill(); x.stroke();
      x.fillStyle = g(120); x.beginPath(); x.moveTo(W*.56,H*.06); x.lineTo(W*.56,H*.23); x.lineTo(W*.66,H*.23); x.closePath(); x.fill(); x.lineWidth = 2; x.stroke();
      x.fillStyle = g(0); x.fillRect(W*.35,H*.16,W*.15,6); for (let k=0;k<6;k++) x.fillRect(W*.35,H*(.32+k*.08),W*(.17+((k*41)%90)/1000),2); x.fillRect(W*.55,H*.69,2,10);
      break; }
    case "flow": {
      x.strokeStyle = g(0); x.lineWidth = 2.5; x.fillStyle = lin(W*.08,0,W*.3,0,235,130); x.beginPath(); x.roundRect(W*.08,H*.34,W*.22,H*.26,7); x.fill(); x.stroke();
      x.fillStyle = "#fff"; x.beginPath(); x.moveTo(W*.5,H*.24); x.lineTo(W*.62,H*.47); x.lineTo(W*.5,H*.7); x.lineTo(W*.38,H*.47); x.closePath(); x.fill(); x.stroke();
      x.fillStyle = g(0); x.beginPath(); x.roundRect(W*.72,H*.1,W*.2,H*.24,7); x.fill(); x.fillStyle = lin(0,H*.6,0,H*.9,240,150); x.beginPath(); x.ellipse(W*.82,H*.76,W*.1,H*.14,0,0,7); x.fill(); x.stroke();
      const arrow = (a,b,c,d) => { x.beginPath(); x.moveTo(a,b); x.lineTo(c,d); x.stroke(); const t = Math.atan2(d-b,c-a); x.beginPath(); x.moveTo(c,d); x.lineTo(c-8*Math.cos(t-.5),d-8*Math.sin(t-.5)); x.moveTo(c,d); x.lineTo(c-8*Math.cos(t+.5),d-8*Math.sin(t+.5)); x.stroke(); };
      arrow(W*.3,H*.47,W*.375,H*.47); arrow(W*.59,H*.38,W*.71,H*.23); arrow(W*.59,H*.56,W*.71,H*.72);
      break; }
    case "cube": {
      const a = [W*.6,H*.32], q = H*.46, o = H*.2; x.lineWidth = 2.5; x.strokeStyle = g(0);
      x.fillStyle = lin(a[0],a[1],a[0]+q,a[1]+q,245,150); x.fillRect(a[0],a[1],q,q); x.strokeRect(a[0],a[1],q,q);
      x.fillStyle = g(215); x.beginPath(); x.moveTo(a[0],a[1]); x.lineTo(a[0]+o,a[1]-o); x.lineTo(a[0]+o+q,a[1]-o); x.lineTo(a[0]+q,a[1]); x.closePath(); x.fill(); x.stroke();
      x.fillStyle = g(50); x.beginPath(); x.moveTo(a[0]+q,a[1]); x.lineTo(a[0]+q+o,a[1]-o); x.lineTo(a[0]+q+o,a[1]-o+q); x.lineTo(a[0]+q,a[1]+q); x.closePath(); x.fill(); x.stroke();
      const wr = [W*.27,H*.9], tips = [[.09,.48],[.18,.16],[.27,.09],[.36,.16],[.44,.28]]; x.lineWidth = 2;
      tips.forEach(([u,v]) => { x.beginPath(); x.moveTo(...wr); const kx = wr[0]+(W*u-wr[0])*.55, ky = wr[1]+(H*v-wr[1])*.5; x.lineTo(kx,ky); x.lineTo(W*u,H*v); x.stroke(); [[kx,ky],[W*u,H*v],[(kx+W*u)/2,(ky+H*v)/2]].forEach(([m,n]) => { x.fillStyle = g(0); x.beginPath(); x.arc(m,n,3.4,0,7); x.fill(); }); });
      x.beginPath(); x.arc(...wr,5,0,7); x.fill();
      break; }
    case "type": {
      x.fillStyle = g(0); x.font = `800 ${H*.5}px "JetBrains Mono", monospace`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("TEI", W*.5, H*.42);
      x.fillStyle = lin(0,H*.7,W,H*.7,20,240); x.fillRect(W*.1,H*.74,W*.8,H*.12);
      break; }
  }
  return c;
}
const artCache = new Map();
export function art(kind, w = 200, h = 112){
  const k = kind + w + "x" + h;
  if (!artCache.has(k)){ const src = scene(kind, w, h); artCache.set(k, dither(lumOf(src,w,h,0), w, h, document.createElement("canvas"), "bayer")); }
  return artCache.get(k);
}
export function artCanvas(kind, w, h, cls = "pix"){
  const c = document.createElement("canvas"); const a = art(kind, w, h); c.width = a.width; c.height = a.height;
  c.getContext("2d").drawImage(a,0,0); c.className = cls; c.setAttribute("role","img"); c.setAttribute("aria-label", "1-bit illustration"); return c;
}

