/* Project covers: a 1-bit drawing on a quiet sheet. The real screenshot fades in on hover, or mid-screen on phones. */
import { artCanvas } from "./bits.js";

const pad = n => String(n).padStart(2, "0");
const mid = matchMedia("(hover:none)").matches ? new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("show", e.isIntersecting)), { rootMargin:"-32% 0px -32% 0px" }) : null;

export function cover(p, i, cls = ""){
  const a = document.createElement("a"), f = p.figs[0]; a.className = `cover ${cls}`; a.href = "#work-" + p.slug;
  a.innerHTML = `<span class="cv-sheet"><span class="cv-art"></span>${f ? `<span class="cv-shot${f.src.endsWith(".svg") ? " svg" : ""}${p.dom === "data" ? " chart" : ""}"><img src="${f.src}" alt="" loading="lazy"></span>` : ""}<span class="cv-no tabnum">${pad(i + 1)}</span></span>
    <span class="cv-txt"><span class="cv-top"><h3>${p.title}</h3><span class="when tabnum">${p.kind}, ${p.year}</span></span><span class="sum">${p.sum}</span></span>`;
  const art = artCanvas(p.art, 200, 125, "cv-pix"); art.removeAttribute("role"); art.removeAttribute("aria-label"); art.setAttribute("aria-hidden", "true"); a.querySelector(".cv-art").append(art);
  if (mid && f) mid.observe(a);
  return a;
}
