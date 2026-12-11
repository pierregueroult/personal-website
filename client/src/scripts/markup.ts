// The red pen: R (or the palette, or the legend) lets a visitor mark up the sheet like a reviewer
// marks up a drawing. Marks stay in this browser, per page, and can be sent on as a change request
// from /contact, which receives only the page and the number of marks.
import { loadExtras } from "./extras";

type Stroke = number[]; // x0, y0, x1, y1, ... in page pixels

const SVG_NS = "http://www.w3.org/2000/svg";
const MAX_STROKES = 200;
const MAX_POINTS = 600;
const key = `markup:${location.pathname}`;

const strokes: Stroke[] = load();
let layer: SVGSVGElement | undefined;
let bar: HTMLElement | undefined;
let drawing: { stroke: Stroke; path: SVGPathElement } | undefined;

function load(): Stroke[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return saved
      .filter((stroke): stroke is Stroke => Array.isArray(stroke) && stroke.every((n) => Number.isFinite(n)))
      .slice(0, MAX_STROKES)
      .map((stroke) => stroke.slice(0, MAX_POINTS * 2));
  } catch {
    return [];
  }
}

function save(): void {
  try {
    if (strokes.length) localStorage.setItem(key, JSON.stringify(strokes));
    else localStorage.removeItem(key);
  } catch { /* storage full or blocked: the marks last until the page closes */ }
}

/** A smooth line through the points: straight halves joined by quadratic curves. */
function pathData(stroke: Stroke): string {
  if (stroke.length < 4) return `M${stroke[0]} ${stroke[1]}h0.1`;
  let d = `M${stroke[0]} ${stroke[1]}`;
  for (let i = 2; i < stroke.length - 2; i += 2) {
    const midX = (stroke[i] + stroke[i + 2]) / 2;
    const midY = (stroke[i + 1] + stroke[i + 3]) / 2;
    d += `Q${stroke[i]} ${stroke[i + 1]} ${midX} ${midY}`;
  }
  return `${d}L${stroke.at(-2)} ${stroke.at(-1)}`;
}

function addPath(stroke: Stroke): SVGPathElement {
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", pathData(stroke));
  layer?.append(path);
  return path;
}

function fitLayer(): void {
  if (!layer) return;
  const root = document.documentElement;
  // shrink first, so a page that got shorter is not held open by the layer itself
  layer.setAttribute("width", "0");
  layer.setAttribute("height", "0");
  layer.setAttribute("width", String(root.scrollWidth));
  layer.setAttribute("height", String(root.scrollHeight));
}

function ensureLayer(): SVGSVGElement {
  if (layer) return layer;
  layer = document.createElementNS(SVG_NS, "svg");
  layer.classList.add("markup");
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);
  fitLayer();
  strokes.forEach(addPath);
  window.addEventListener("resize", fitLayer);

  layer.addEventListener("pointerdown", (event) => {
    if (!isOn() || event.button !== 0 || strokes.length >= MAX_STROKES) return;
    event.preventDefault();
    layer?.setPointerCapture(event.pointerId);
    const stroke = [Math.round(event.pageX), Math.round(event.pageY)];
    drawing = { stroke, path: addPath(stroke) };
  });
  layer.addEventListener("pointermove", (event) => {
    if (!drawing || drawing.stroke.length >= MAX_POINTS * 2) return;
    const x = Math.round(event.pageX);
    const y = Math.round(event.pageY);
    const [lastX, lastY] = drawing.stroke.slice(-2);
    if (Math.hypot(x - lastX, y - lastY) < 3) return;
    drawing.stroke.push(x, y);
    drawing.path.setAttribute("d", pathData(drawing.stroke));
  });
  const finish = (): void => {
    if (!drawing) return;
    strokes.push(drawing.stroke);
    drawing = undefined;
    save();
    updateBar();
  };
  layer.addEventListener("pointerup", finish);
  layer.addEventListener("pointercancel", finish);
  return layer;
}

function ensureBar(): HTMLElement {
  if (bar) return bar;
  bar = document.createElement("div");
  bar.className = "markup-bar";
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", "Red pen");
  bar.hidden = true;
  bar.innerHTML = `
    <span class="markup-bar__pen" aria-hidden="true"></span>
    <span class="markup-bar__count" aria-live="polite"></span>
    <button type="button" data-markup="undo">undo</button>
    <button type="button" data-markup="clear">clear</button>
    <a data-markup="send" href="/contact">send as a change request</a>
    <button type="button" data-markup="done">done <kbd>esc</kbd></button>`;
  bar.addEventListener("click", (event) => {
    const action = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-markup]")?.dataset.markup : undefined;
    if (action === "undo") undo();
    else if (action === "clear") clear();
    else if (action === "done") stopMarkup();
  });
  document.body.append(bar);
  return bar;
}

function updateBar(): void {
  if (!bar) return;
  const count = bar.querySelector(".markup-bar__count");
  const send = bar.querySelector<HTMLAnchorElement>("[data-markup='send']");
  if (count) count.textContent = strokes.length ? `${strokes.length} mark${strokes.length === 1 ? "" : "s"}` : "draw anywhere on the sheet";
  if (send) {
    const query = new URLSearchParams({ markup: location.pathname, marks: String(strokes.length) });
    send.href = `/contact?${query}`;
    send.hidden = strokes.length === 0;
  }
}

function undo(): void {
  if (!strokes.length) return;
  strokes.pop();
  layer?.lastElementChild?.remove();
  save();
  updateBar();
}

function clear(): void {
  strokes.length = 0;
  layer?.replaceChildren();
  save();
  updateBar();
}

/** Resolves once no modal dialog is open (they close after a 160 ms animation). */
export async function afterDialogs(): Promise<void> {
  for (let i = 0; i < 20 && document.querySelector("dialog[open]"); i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

export const isOn = (): boolean => document.documentElement.classList.contains("is-marking");

export async function startMarkup(): Promise<void> {
  if (isOn()) return;
  await loadExtras();
  ensureLayer();
  fitLayer();
  const toolbar = ensureBar();
  updateBar();
  toolbar.hidden = false;
  document.documentElement.classList.add("is-marking");
  // started from the palette or the legend: wait until that dialog has closed, or focus goes back to it
  await afterDialogs();
  toolbar.querySelector<HTMLElement>("[data-markup='done']")?.focus({ preventScroll: true });
}

export function stopMarkup(): void {
  if (!isOn()) return;
  document.documentElement.classList.remove("is-marking");
  if (bar) bar.hidden = true;
}

export function toggleMarkup(): void {
  if (isOn()) stopMarkup(); else void startMarkup();
}

const typingIn = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (/^(input|textarea|select)$/i.test(target.tagName) || target.isContentEditable);

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.repeat || typingIn(event.target) || document.querySelector("dialog[open]")) return;
  const plain = !event.metaKey && !event.ctrlKey && !event.shiftKey;
  if (event.key === "Escape" && isOn()) stopMarkup();
  else if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === "z" && isOn()) { event.preventDefault(); undo(); }
  else if (plain && event.key === "r") toggleMarkup();
});

// Marks left on an earlier visit show again, without the pen in hand.
if (strokes.length) void loadExtras().then(ensureLayer);
