// Deskmat sketch: rulers, pen marks, sheet tracking. No dependencies.
import { parisTime, statusAt } from "../lib/status";

type Point = [x: number, y: number];
type Random = () => number;

const SVG_NS = "http://www.w3.org/2000/svg";
const RULER = 28;
const PX_PER_MM = 12;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Deterministic randomness so the pen marks look the same on every visit.
function makeRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// ------------------------------------------------------------------ rulers
function drawRulerNumbers(): void {
  const rulerX = document.querySelector(".ruler--x");
  const rulerY = document.querySelector(".ruler--y");
  if (!rulerX || !rulerY) return;
  rulerX.querySelectorAll(".ruler__num").forEach((n) => n.remove());
  rulerY.querySelectorAll(".ruler__num").forEach((n) => n.remove());
  for (let x = 120, cm = 1; x < window.innerWidth; x += 120, cm += 1) {
    rulerX.append(rulerNumber(cm, { left: `${x}px` }));
  }
  for (let y = 120, cm = 1; y < window.innerHeight; y += 120, cm += 1) {
    rulerY.append(rulerNumber(cm, { top: `${y}px` }));
  }
}

function rulerNumber(value: number, position: Partial<Pick<CSSStyleDeclaration, "left" | "top">>): HTMLSpanElement {
  const span = document.createElement("span");
  span.className = "ruler__num";
  span.textContent = String(value);
  Object.assign(span.style, position);
  return span;
}

function trackPointer(): void {
  const markerX = document.getElementById("marker-x");
  const markerY = document.getElementById("marker-y");
  const coords = document.getElementById("coords");
  if (!markerX || !markerY || !coords) return;
  let frame = 0;
  let last = { x: 0, y: 0 };
  // the resting text has the same shape as a reading, so the readout never changes width
  const resting = coords.textContent;

  const render = () => {
    frame = 0;
    markerX.style.transform = `translateX(${last.x - RULER}px)`;
    markerY.style.transform = `translateY(${last.y - RULER}px)`;
    const mmX = Math.max(0, (last.x - RULER) / PX_PER_MM).toFixed(1).padStart(5, "0");
    const mmY = Math.max(0, (last.y - RULER) / PX_PER_MM).toFixed(1).padStart(5, "0");
    coords.textContent = `x ${mmX} y ${mmY} mm`;
  };

  window.addEventListener("pointermove", (event) => {
    last = { x: event.clientX, y: event.clientY };
    document.body.classList.add("pointer-in");
    if (!frame) frame = requestAnimationFrame(render);
  }, { passive: true });
  document.addEventListener("pointerleave", () => {
    document.body.classList.remove("pointer-in");
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    coords.textContent = resting;
  });
}

function startClock(): void {
  const clock = document.getElementById("clock");
  if (!clock) return;
  // the status needs room: CSS shows it on wide screens only, the legend shows it everywhere
  const status = document.createElement("span");
  status.className = "readout__status";
  const tick = () => {
    const now = parisTime(new Date());
    clock.textContent = `Paris ${now.time}`;
    status.textContent = `, ${statusAt(now)}`;
    clock.append(status);
  };
  tick();
  setInterval(tick, 30_000);
}

// ------------------------------------------------------------------ pen marks
function smoothPath(points: Point[], closed = false): string {
  // Catmull-Rom through the points, written as cubic Béziers.
  const pts = closed ? [points[points.length - 1], ...points, points[0], points[1]] : [points[0], ...points, points[points.length - 1]];
  let d = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 2; i += 1) {
    const [p0, p1, p2, p3] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

function roughEllipse(width: number, height: number, random: Random): string {
  // A pen circling a word: a bit more than one turn, never quite closing on itself.
  const cx = width / 2;
  const cy = height / 2;
  const rx = width / 2 + 14;
  const ry = height / 2 + 10;
  const start = -Math.PI * 0.9 + random() * 0.3;
  const turns = 1.12;
  const steps = 14;
  const points: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = start + (i / steps) * Math.PI * 2 * turns;
    const wobble = 1 + (random() - 0.5) * 0.08 + (i / steps) * 0.06;
    points.push([cx + Math.cos(a) * rx * wobble, cy + Math.sin(a) * ry * wobble]);
  }
  return smoothPath(points);
}

function roughUnderline(width: number, height: number, random: Random): string {
  const y = height + 4;
  const points: Point[] = [];
  const steps = 6;
  for (let i = 0; i <= steps; i += 1) {
    points.push([-4 + (i / steps) * (width + 10), y + (random() - 0.5) * 3 + (i / steps) * 2]);
  }
  return smoothPath(points);
}

function addMark(element: Element, kind: "circle" | "underline", random: Random): void {
  const { width, height } = element.getBoundingClientRect();
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.classList.add("mark-svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.style.left = "0";
  svg.style.top = "0";
  const path = document.createElementNS(SVG_NS, "path");
  path.classList.add("pen");
  path.setAttribute("d", kind === "circle" ? roughEllipse(width, height, random) : roughUnderline(width, height, random));
  svg.append(path);
  element.querySelector(".mark-svg")?.remove();
  element.append(svg);
  element.classList.add("draw");
}

function placeMarks(): void {
  const random = makeRandom(2027);
  document.querySelectorAll(".circled").forEach((el) => addMark(el, "circle", random));
  document.querySelectorAll(".underlined").forEach((el) => addMark(el, "underline", random));
  document.querySelectorAll(".note").forEach((el) => el.classList.add("draw"));
  document.querySelectorAll<SVGGeometryElement>(".draw .pen").forEach((path) => {
    path.style.setProperty("--len", String(Math.ceil(path.getTotalLength() + 2)));
  });
}

function drawMark(target: Element): void {
  target.classList.add("is-drawn");
}

function revealMarks(): void {
  // with motion, the hero's marks are drawn by motion-run.ts once its intro ends
  const heroWaits = !reducedMotion;
  const targets = [...document.querySelectorAll<HTMLElement>(".draw")].filter((t) => !(heroWaits && t.closest(".hero")));
  if (reducedMotion || !("IntersectionObserver" in window)) {
    targets.forEach((t) => t.classList.add("is-drawn"));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      // a small delay per mark, so the pen seems to move from one to the next
      const delay = Number(entry.target.getAttribute("data-delay") || 0);
      setTimeout(() => entry.target.classList.add("is-drawn"), delay);
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.6 });
  targets.forEach((t, i) => { t.dataset.delay = String((i % 3) * 180); observer.observe(t); });
}

// ------------------------------------------------------------------ sheets
function trackSheets(): void {
  const sheets = [...document.querySelectorAll(".sheet")];
  const number = document.getElementById("sheet-n");
  const title = document.getElementById("sheet-t");
  if (!number || !title || !sheets.length) return;
  const navLinks = [...document.querySelectorAll<HTMLAnchorElement>(".topbar nav a")];
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      number.textContent = entry.target.getAttribute("data-sheet");
      title.textContent = entry.target.getAttribute("data-title");
      navLinks.forEach((a) => a.toggleAttribute("aria-current", a.hash === `#${entry.target.id}`));
      navLinks.forEach((a) => { if (a.hasAttribute("aria-current")) a.setAttribute("aria-current", "true"); });
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  sheets.forEach((s) => observer.observe(s));
}

// ------------------------------------------------------------------ activity
function drawHeatmap(): void {
  const heat = document.getElementById("heat");
  if (!heat) return;
  // One digit per day from the page (src/lib/activity.ts): 0 to 4, "-" for the days to come.
  const fragment = document.createDocumentFragment();
  for (const level of heat.dataset.levels ?? "") {
    const cell = document.createElement("i");
    cell.style.setProperty("--o", level === "-" ? "0" : String([0.06, 0.25, 0.45, 0.7, 0.95][Number(level)]));
    fragment.append(cell);
  }
  heat.append(fragment);
}

// ------------------------------------------------------------------ contact
function enableCopy(): void {
  document.querySelectorAll<HTMLElement>("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy ?? "");
        button.textContent = "Copied";
        showTick(button);
      } catch {
        button.textContent = "Copy failed, select the address";
      }
      setTimeout(() => { button.textContent = "Copy email"; }, 2000);
    });
  });
}

function createTick(button: Element): SVGSVGElement {
  const tick = document.createElementNS(SVG_NS, "svg");
  tick.setAttribute("class", "copy-tick");
  tick.setAttribute("viewBox", "0 0 22 22");
  tick.setAttribute("aria-hidden", "true");
  tick.innerHTML = '<path class="pen" d="M3 12 C 6 14, 8 17, 9 19 C 12 12, 15 7, 20 3"/>';
  button.after(tick);
  return tick;
}

function showTick(button: Element): void {
  const next = button.nextElementSibling;
  const tick = next && next.classList.contains("copy-tick") ? next : createTick(button);
  tick.classList.remove("is-on");
  requestAnimationFrame(() => requestAnimationFrame(() => tick.classList.add("is-on")));
}

function enableCodeCopy(): void {
  document.querySelectorAll<HTMLElement>("[data-copy-code]").forEach((button) => {
    button.addEventListener("click", async () => {
      const pre = button.closest(".code")?.querySelector("pre");
      if (!pre) return;
      const code = pre.innerText;
      try {
        await navigator.clipboard.writeText(code);
        button.textContent = "copied";
      } catch {
        button.textContent = "select it";
      }
      setTimeout(() => { button.textContent = "copy"; }, 1600);
    });
  });
}

function trackToc(): void {
  const links = [...document.querySelectorAll<HTMLAnchorElement>(".toc a")];
  if (!links.length) return;
  const headings = links.map((a) => document.querySelector(a.hash)).filter((h) => h !== null);
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((a) => a.toggleAttribute("aria-current", a.hash === `#${entry.target.id}`));
      links.forEach((a) => { if (a.hasAttribute("aria-current")) a.setAttribute("aria-current", "true"); });
    });
  }, { rootMargin: "0px 0px -70% 0px" });
  headings.forEach((h) => observer.observe(h));
}

// Paper can't be clicked: open every closed <details> for printing, then put them back.
function openDetailsForPrint(): void {
  let opened: HTMLDetailsElement[] = [];
  window.addEventListener("beforeprint", () => {
    opened = [...document.querySelectorAll<HTMLDetailsElement>("details:not([open])")];
    opened.forEach((details) => { details.open = true; });
  });
  window.addEventListener("afterprint", () => {
    opened.forEach((details) => { details.open = false; });
    opened = [];
  });
}

// A link from another page to an anchor (/#method) arrives through the cross-page view transition,
// and the browser can leave the new page at the top. Once the page is in place, land on the anchor,
// but only on a fresh navigation: a reload or a back keeps the scroll the browser restored.
function landOnAnchor(): void {
  let id = location.hash.slice(1);
  try { id = decodeURIComponent(id); } catch { return; }
  const target = id ? document.getElementById(id) : null;
  const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (!target || entry?.type !== "navigate") return;
  const land = () => {
    if (Math.abs(target.getBoundingClientRect().top - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0)) > 2) {
      target.scrollIntoView({ behavior: "instant", block: "start" });
    }
  };
  if (document.readyState === "complete") requestAnimationFrame(land);
  else window.addEventListener("load", () => requestAnimationFrame(land), { once: true });
}

// Below 1100 px the nav is a strip that scrolls sideways: bring the current section's link into it.
function showCurrentNavLink(): void {
  const nav = document.querySelector<HTMLElement>(".topbar nav");
  const current = nav?.querySelector<HTMLElement>('a[aria-current="true"]');
  if (!nav || !current || nav.scrollWidth <= nav.clientWidth) return;
  nav.scrollLeft = current.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2;
}

// ------------------------------------------------------------------ start
function start(): void {
  landOnAnchor();
  drawRulerNumbers();
  trackPointer();
  startClock();
  drawHeatmap();
  enableCopy();
  enableCodeCopy();
  trackSheets();
  trackToc();
  showCurrentNavLink();
  openDetailsForPrint();
  document.fonts.ready.then(() => { placeMarks(); revealMarks(); });
  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => { drawRulerNumbers(); placeMarks(); document.querySelectorAll(".draw").forEach((t) => t.classList.add("is-drawn")); }, 150);
  });
}

start();

export { drawMark, reducedMotion };
