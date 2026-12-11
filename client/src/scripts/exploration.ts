// Chapter 02: the photos as a survey. A pin, or a mark on the ruler of time, lays the photo's print
// on the plan, with a leader from its pin; the pen line (the traverse) joins the photos in the
// order they were taken and is drawn up to the one on show. Hovering a pin shows small prints of
// every photo taken there, and each number in a pin opens its own photo. The address follows the
// photo on show (#shot-<id>), the page the copyright in each file points to.
import { startMapCamera, type MapCamera } from "./map-camera";
import { ROLL, UNKNOWN, exposure, frameNumber, imageSize, position, rights, takenAt, town, type Photo } from "../lib/photo-meta";

const DRAW_TIME = 700;
// a place shows at most this many prints over its pin, and a count of the rest
const FAN = 3;
const FAN_ANGLE = 9;
const FAN_SHIFT = 34;

const section = document.querySelector<HTMLElement>(".photo-map");
const view = section?.querySelector<HTMLElement>("[data-map-view]");
const card = section?.querySelector<HTMLElement>("[data-shot-card]");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

let camera: MapCamera | undefined;
let current = -1;
// how far the pen has gone: the traverse is drawn through the photos up to `walked`, the last
// stretch only `drawn` of the way (0 to 1) while it is being drawn
let walked = -1;
let drawn = 1;
let drawing = 0;

const slot = <T extends Element = HTMLElement>(name: string): T | null => card?.querySelector<T>(`[data-f="${name}"]`) ?? null;
const write = (name: string, value: string): void => {
  const node = slot(name);
  if (node) node.textContent = value;
};

/** Each photo's pin, and where it is on the map, looked up once. */
const pins = ROLL.map((photo) => section?.querySelector<HTMLElement>(`.pin[data-shots~="${photo.id}"]`) ?? null);
const points = pins.map((pin): [number, number] => [Number(pin?.dataset.x), Number(pin?.dataset.y)]);
const pinOf = (index: number): HTMLElement | null => pins[index] ?? null;
const pointOf = (index: number): [number, number] => points[index] ?? [Number.NaN, Number.NaN];
const trail = view?.querySelector("[data-trail]");
const walkedTrail = view?.querySelector("[data-walked]");
const leaderLine = view?.querySelector("[data-leader]");

function metadata(photo: Photo): Record<string, string> {
  return {
    taken: takenAt(photo.taken),
    place: photo.place,
    position: position(photo),
    camera: photo.camera ?? UNKNOWN,
    lens: photo.lens ?? UNKNOWN,
    exposure: exposure(photo),
    file: `${imageSize(photo)}, ${photo.id}.jpg`,
  };
}

/** Lights the pins and the marks of the given photos. */
function highlight(ids: string[]): void {
  for (const pin of section?.querySelectorAll<HTMLElement>(".pin") ?? []) {
    pin.classList.toggle("is-on", (pin.dataset.shots ?? "").split(" ").some((id) => ids.includes(id)));
  }
  for (const mark of section?.querySelectorAll<HTMLElement>("[data-pick]") ?? []) {
    const on = ids.includes(ROLL[Number(mark.dataset.pick)]?.id ?? "");
    mark.classList.toggle("is-on", on);
    // on a narrow screen the ruler scrolls: bring the photo on show into it
    const ruler = mark.closest<HTMLElement>(".roll__scale");
    if (on && ruler && ids.length === 1 && ruler.scrollWidth > ruler.clientWidth) {
      const at = mark.getBoundingClientRect().left - ruler.getBoundingClientRect().left;
      if (at < 0 || at > ruler.clientWidth - 30) ruler.scrollLeft += at - ruler.clientWidth / 2;
    }
    if (on) mark.setAttribute("aria-current", "true"); else mark.removeAttribute("aria-current");
  }
}

/** Whether the print lies over the plan (wide screens) rather than under it. */
function printOverMap(): DOMRect | null {
  if (!card || card.hidden || !view) return null;
  const printBox = card.getBoundingClientRect();
  const mapBox = view.getBoundingClientRect();
  return printBox.top < mapBox.bottom - 1 ? printBox : null;
}

/** The traverse, the walked part of it in pen, and the leader from the pin to the print. */
function drawInk(): void {
  if (!camera || !view) return;
  const toView = camera.toView;
  const onView = points.map(([x, y]) => toView(x, y));
  const line = (list: [number, number][]): string => list.map(([x, y], k) => `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  trail?.setAttribute("d", line(onView));
  const pen = walked < 0 ? [] : onView.slice(0, walked + 1);
  if (pen.length > 1 && drawn < 1) {
    const [ax, ay] = pen[pen.length - 2];
    const [bx, by] = pen[pen.length - 1];
    pen[pen.length - 1] = [ax + (bx - ax) * drawn, ay + (by - ay) * drawn];
  }
  walkedTrail?.setAttribute("d", pen.length > 1 ? line(pen) : "");

  const leader = leaderLine;
  const print = printOverMap();
  if (!leader) return;
  if (current < 0 || !print) { leader.setAttribute("d", ""); return; }
  const origin = view.getBoundingClientRect();
  const [px, py] = onView[current];
  const edge = print.right - origin.left;
  const y = Math.min(Math.max(py, print.top - origin.top + 28), print.bottom - origin.top - 28);
  // a technical leader: from the pin, a slanted run, then a short level shoulder into the print
  const shoulder = Math.min(28, Math.max(px - edge, 0) / 2);
  leader.setAttribute("d", px > edge + 4 ? `M${px.toFixed(1)} ${py.toFixed(1)}L${(edge + shoulder).toFixed(1)} ${y.toFixed(1)}H${edge.toFixed(1)}` : "");
}

/** Draws the pen line on to `index`: the last stretch is drawn in when it is one step on. */
function walkTo(index: number): void {
  cancelAnimationFrame(drawing);
  const stepOn = index === walked + 1 && index > 0;
  walked = index;
  if (!stepOn || reduced.matches) { drawn = 1; drawInk(); return; }
  const start = performance.now();
  const step = (now: number): void => {
    const t = Math.min((now - start) / DRAW_TIME, 1);
    drawn = 1 - (1 - t) ** 3;
    drawInk();
    if (t < 1) drawing = requestAnimationFrame(step);
  };
  drawing = requestAnimationFrame(step);
}

/** Lays the photo's print on the plan and takes the plan to its pin. */
function show(index: number): void {
  if (!card || index < 0 || index >= ROLL.length) return;
  current = index;
  const photo = ROLL[index];
  write("num", frameNumber(index));
  write("ref", `${town(photo)}, ${takenAt(photo.taken)}${photo.sample ? ", sample" : ""}`);
  write("title", photo.title);
  write("note", photo.note ?? "");
  write("w", `${photo.width} px`);
  write("h", `${photo.height} px`);
  write("stamp", rights(photo).replace(/, all rights reserved$/, ""));
  for (const [field, value] of Object.entries(metadata(photo))) {
    const node = card.querySelector(`[data-m="${field}"]`);
    if (node) node.textContent = value;
  }
  const link = slot<HTMLAnchorElement>("link");
  const image = slot<HTMLImageElement>("img");
  if (link && image) {
    link.href = `/photos/${photo.id}.jpg`;
    const k = 640 / Math.max(photo.width, photo.height);
    image.width = Math.round(photo.width * k);
    image.height = Math.round(photo.height * k);
    image.alt = `${photo.title}, ${photo.place}`;
    image.src = `/photos/${photo.id}-s.jpg`;
  }
  const ask = slot<HTMLAnchorElement>("ask");
  if (ask) ask.href = `/contact?photo=${encodeURIComponent(photo.id)}`;
  const [previous, next] = card.querySelectorAll<HTMLButtonElement>("[data-step]");
  previous.disabled = index === 0;
  next.disabled = index === ROLL.length - 1;
  peek(null);
  const opening = card.hidden;
  card.hidden = false;
  section?.querySelector<HTMLElement>("[data-map-note]")?.setAttribute("hidden", "");
  if (opening) camera?.refresh();
  history.replaceState(null, "", `#shot-${photo.id}`);
  for (const pin of section?.querySelectorAll<HTMLElement>(".pin[data-current]") ?? []) pin.removeAttribute("data-current");
  pinOf(index)?.setAttribute("data-current", "");
  highlight([photo.id]);
  walkTo(index);
  // the pin goes to the middle of the plan left free by the print, on its right
  const print = printOverMap();
  const box = view?.getBoundingClientRect();
  const left = print && box ? (print.right - box.left + box.width) / 2 : undefined;
  camera?.flyTo(...pointOf(index), left);
}

function putAway(): void {
  if (!card) return;
  current = -1;
  card.hidden = true;
  for (const pin of section?.querySelectorAll<HTMLElement>(".pin[data-current]") ?? []) pin.removeAttribute("data-current");
  section?.querySelector<HTMLElement>("[data-map-note]")?.removeAttribute("hidden");
  history.replaceState(null, "", location.pathname + location.search);
  highlight([]);
  walked = -1;
  camera?.refresh();
}

/** Small prints of the photos taken at a pin, fanned out over it, while the pointer is on it. */
function peek(pin: HTMLElement | null): void {
  const box = view?.querySelector<HTMLElement>("[data-peek]");
  if (!box) return;
  const group = pin?.dataset.group ?? pin?.dataset.shots ?? "";
  const ids = group.split(" ").filter(Boolean);
  if (!pin || !ids.length) { box.hidden = true; return; }
  if (box.dataset.for !== group) {
    box.dataset.for = group;
    const shown = ids.slice(0, FAN);
    const prints = shown.map((id, k) => {
      const index = ROLL.findIndex((photo) => photo.id === id);
      const figure = document.createElement("figure");
      const offset = k - (shown.length - 1) / 2;
      if (shown.length > 1) {
        figure.style.setProperty("--fan", `${offset * FAN_ANGLE}deg`);
        figure.style.setProperty("--shift", `${offset * FAN_SHIFT}px`);
      }
      const image = document.createElement("img");
      image.alt = "";
      image.decoding = "async";
      image.src = `/photos/${id}-s.jpg`;
      const label = document.createElement("figcaption");
      // fanned out, the cards behind show only their number: the front one covers the rest
      const front = k === shown.length - 1;
      label.textContent = front ? `${frameNumber(index)}, ${takenAt(ROLL[index].taken).replace(/, \d\d:\d\d$/, "")}` : frameNumber(index);
      figure.append(image, label);
      return figure;
    });
    box.replaceChildren(...prints);
    if (ids.length > FAN) {
      const more = document.createElement("span");
      more.className = "peek__more";
      more.textContent = `+${ids.length - FAN}`;
      more.style.setProperty("--reach", `${((shown.length - 1) / 2) * FAN_SHIFT}px`);
      box.append(more);
    }
  }
  box.hidden = false;
  // over the pin, or under it when the map's top edge is too close; never past the sides
  const left = parseFloat(pin.style.left);
  const top = parseFloat(pin.style.top);
  const half = box.offsetWidth / 2 + 12;
  const room = view?.clientWidth ?? 0;
  box.classList.toggle("peek--below", top < box.offsetHeight + 40);
  box.style.left = `${Math.min(Math.max(left, half), Math.max(room - half, half))}px`;
  box.style.top = `${top}px`;
}

// the photo on show, full screen, in a dialog over the page
const enlarged = section?.querySelector<HTMLDialogElement>("[data-enlarged]");
function fillEnlarged(): void {
  const photo = ROLL[current];
  if (!enlarged || !photo) return;
  const put = (name: string, value: string): void => {
    const node = enlarged.querySelector(`[data-e="${name}"]`);
    if (node) node.textContent = value;
  };
  put("num", `${frameNumber(current)} / ${frameNumber(ROLL.length - 1)}`);
  put("title", `${photo.title}, ${town(photo)}, ${takenAt(photo.taken)}`);
  put("stamp", rights(photo).replace(/, all rights reserved$/, ""));
  const image = enlarged.querySelector<HTMLImageElement>('[data-e="img"]');
  if (image) {
    image.width = photo.width;
    image.height = photo.height;
    image.alt = `${photo.title}, ${photo.place}`;
    image.src = `/photos/${photo.id}.jpg`;
  }
  const ask = enlarged.querySelector<HTMLAnchorElement>('[data-e="ask"]');
  if (ask) ask.href = `/contact?photo=${encodeURIComponent(photo.id)}`;
  const [previous, next] = enlarged.querySelectorAll<HTMLButtonElement>("[data-e-step]");
  previous.disabled = current === 0;
  next.disabled = current === ROLL.length - 1;
}
function enlarge(): void {
  if (!enlarged || current < 0) return;
  fillEnlarged();
  if (!enlarged.open) enlarged.showModal();
}
function stepEnlarged(step: number): void {
  const index = current + step;
  if (index < 0 || index >= ROLL.length) return;
  show(index);
  fillEnlarged();
}

function start(): void {
  if (!section || !view || !card) return;
  const indexOf = (id: string | undefined): number => ROLL.findIndex((photo) => photo.id === id);
  const plain = (event: MouseEvent): boolean => !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

  for (const pin of section.querySelectorAll<HTMLElement>(".pin")) {
    const ids = (pin.dataset.shots ?? "").split(" ").filter(Boolean);
    pin.addEventListener("click", (event) => {
      if (!plain(event)) return;
      event.preventDefault();
      peek(null);
      // pins folded into this one at this zoom: the map opens them up
      const group = (pin.dataset.group ?? "").split(" ").filter(Boolean);
      if (group.length > ids.length) {
        camera?.frame(group.map((id) => pointOf(indexOf(id))));
        return;
      }
      // a number in the pin opens its photo; elsewhere on a pin with several, a click steps through them
      const frame = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-frame]") : null;
      const at = ids.indexOf(ROLL[current]?.id ?? "");
      show(frame ? Number(frame.dataset.frame) : indexOf(ids[(at + 1) % ids.length]));
      if (!printOverMap()) card.scrollIntoView({ block: "nearest", behavior: reduced.matches ? "auto" : "smooth" });
    });
    pin.addEventListener("pointerenter", (event) => {
      highlight([...(pin.dataset.group ?? pin.dataset.shots ?? "").split(" "), ROLL[current]?.id ?? ""]);
      if (event.pointerType === "mouse") peek(pin);
    });
    pin.addEventListener("pointerleave", () => {
      highlight([ROLL[current]?.id ?? ""]);
      peek(null);
    });
  }

  for (const mark of section.querySelectorAll<HTMLAnchorElement>("[data-pick]")) {
    const index = Number(mark.dataset.pick);
    mark.addEventListener("click", (event) => {
      if (!plain(event)) return;
      event.preventDefault();
      show(index);
    });
    mark.addEventListener("pointerenter", () => {
      highlight([ROLL[index].id, ROLL[current]?.id ?? ""]);
      peek(pinOf(index));
    });
    mark.addEventListener("pointerleave", () => {
      highlight([ROLL[current]?.id ?? ""]);
      peek(null);
    });
  }

  card.addEventListener("click", (event) => {
    // the photo itself opens full screen; with a modifier key, it opens the file
    const photoLink = event.target instanceof Element ? event.target.closest("[data-f='link']") : null;
    if (photoLink && event instanceof MouseEvent && plain(event)) { event.preventDefault(); enlarge(); return; }
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("button") : null;
    if (!button) return;
    if (button.hasAttribute("data-enlarge")) { enlarge(); return; }
    if (button.dataset.step) show(current + Number(button.dataset.step));
    else if (button.hasAttribute("data-close")) putAway();
  });
  section.addEventListener("keydown", (event) => {
    // Escape in the full screen view closes that view only
    if (event.key === "Escape" && current >= 0 && !enlarged?.open) putAway();
  });
  enlarged?.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const step = target?.closest<HTMLElement>("[data-e-step]");
    if (step) stepEnlarged(Number(step.dataset.eStep));
    else if (target?.closest("[data-e-close]") || target === enlarged) enlarged.close();
  });
  enlarged?.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") stepEnlarged(-1);
    if (event.key === "ArrowRight") stepEnlarged(1);
  });
  void startMapCamera(view).catch(() => undefined).then((started) => {
    camera = started;
    // the map could not be put inline: it stays the picture the page was built with
    if (!camera) { view.classList.add("is-static"); return; }
    camera.onFrame(drawInk);
    const linked = indexOf(location.hash.replace(/^#shot-/, ""));
    if (linked >= 0) show(linked);
    else section.querySelector<HTMLElement>("[data-map-note]")?.removeAttribute("hidden");
    camera.refresh();
  });
}

start();
