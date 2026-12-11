// Moves and zooms the exploration map. The base SVG is put inline so the camera is its viewBox:
// its strokes keep their width (vector-effect) and stay sharp at any zoom. The pins and the
// lettering are HTML over it, placed from their map units at each frame. Drag or the arrow keys
// move; pinch, ctrl + scroll, double-click, + and − zoom; "fit" goes back to the photos. The
// locator of France shows what the view covers, and a click on it goes there.

export interface MapCamera {
  /** Brings a point of the map, in map units, to the middle of the view, or to `left` px from its
   * left edge, zoomed in a little. */
  flyTo(x: number, y: number, left?: number): void;
  /** Where a point of the map is in the view, in pixels from its top left corner. */
  toView(x: number, y: number): [number, number];
  /** Shows the given points of the map, in map units, with room round them. */
  frame(points: [number, number][]): void;
  /** Runs `draw` after each frame the camera renders. */
  onFrame(draw: () => void): void;
  /** Measures again what the lettering keeps clear of, after something was laid over the map. */
  refresh(): void;
}

interface View { cx: number; cy: number; zoom: number }

const MAX_ZOOM = 24;
// how many kilometres a thousand pixels of the view show when it goes to a photo
const FOCUS_KM = 55;
const NICE_KM = [1, 2, 5, 10, 20, 50, 100];

export async function startMapCamera(view: HTMLElement): Promise<MapCamera | undefined> {
  const base = view.querySelector<HTMLImageElement>("[data-map-base]");
  if (!base) return undefined;
  const mapWidth = Number(view.dataset.width);
  const mapHeight = Number(view.dataset.height);
  const unitsPerKm = Number(view.dataset.unitsPerKm);

  // the same file the <img> showed, from the cache, put inline
  const response = await fetch(base.currentSrc || base.src).catch(() => undefined);
  if (!response?.ok) return undefined;
  const parsed = new DOMParser().parseFromString(await response.text(), "image/svg+xml").documentElement;
  if (!(parsed instanceof SVGSVGElement)) return undefined;
  const svg = document.importNode(parsed, true);
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.setAttribute("class", "photo-map__base");
  svg.setAttribute("aria-hidden", "true");
  base.replaceWith(svg);

  const placed = [...view.querySelectorAll<HTMLElement>("[data-x], [data-y]")];
  const waterLines = [...svg.querySelectorAll<SVGPathElement>("mask path[data-w]")];
  // the zoom the water lines were last set for: a pan leaves them as they are
  let waterScale = 0;
  const insetSvg = view.querySelector<SVGSVGElement>("[data-inset-frame]");
  const insetRect = insetSvg?.querySelector("rect");
  const [fx, fy, fw, fh] = (insetSvg?.dataset.insetFrame ?? "0 0 0 0").split(" ").map(Number);
  const scaleBar = view.querySelector<HTMLElement>("[data-map-scale]");
  const scaleLabel = view.querySelector<HTMLElement>("[data-map-scale-label]");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  let width = 1;
  let height = 1;
  let camera: View = { cx: mapWidth / 2, cy: mapHeight / 2, zoom: 1 };
  let flight = 0;
  const frameListeners: (() => void)[] = [];
  // the pins' widths, read once per resize rather than at each frame
  const pinWidths = new Map<HTMLElement, number>();
  const dotWidths = new Map<HTMLElement, number>();
  const degreeLabels = [...view.querySelectorAll<HTMLElement>(".photo-map__lon, .photo-map__lat")];
  // what the pins' writing must keep clear of, in view pixels
  let obstacles: { x: number; y: number; w: number; h: number }[] = [];

  /** The widest box of the view's proportions that still fits in the map: zoom 1. */
  const widest = (): { w: number; h: number } => {
    const w = Math.min(mapWidth, (mapHeight * width) / height);
    return { w, h: (w * height) / width };
  };
  const box = (at: View): { x: number; y: number; w: number; h: number } => {
    const { w: w0, h: h0 } = widest();
    const w = w0 / at.zoom;
    const h = h0 / at.zoom;
    const x = Math.min(Math.max(at.cx - w / 2, 0), mapWidth - w);
    const y = Math.min(Math.max(at.cy - h / 2, 0), mapHeight - h);
    return { x, y, w, h };
  };
  const clamp = (at: View): View => {
    const zoom = Math.min(Math.max(at.zoom, 1), MAX_ZOOM);
    const { x, y, w, h } = box({ ...at, zoom });
    return { cx: x + w / 2, cy: y + h / 2, zoom };
  };

  function render(): void {
    const { x, y, w, h } = box(camera);
    svg.setAttribute("viewBox", `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
    const sx = width / w;
    const sy = height / h;
    // the water lines keep the width on screen they have on a 1600-unit map shown 1280 px wide
    if (sx !== waterScale) {
      waterScale = sx;
      for (const path of waterLines) path.setAttribute("stroke-width", ((Number(path.dataset.w) * 0.8) / sx).toFixed(2));
    }
    for (const node of placed) {
      const left = node.dataset.x === undefined ? undefined : (Number(node.dataset.x) - x) * sx;
      const top = node.dataset.y === undefined ? undefined : (Number(node.dataset.y) - y) * sy;
      if (left !== undefined) node.style.left = `${left.toFixed(1)}px`;
      if (top !== undefined) node.style.top = `${top.toFixed(1)}px`;
      // the sea's name gives way to the degrees written along the top edge
      const edge = node.classList.contains("photo-map__sea") ? 40 : -20;
      const off = (left !== undefined && (left < -40 || left > width + 40)) || (top !== undefined && (top < edge || top > height + 20));
      node.classList.toggle("is-off", off);
      // a pin writes its town on the side that has room for it
      if (left !== undefined && node.classList.contains("pin")) {
        node.classList.toggle("pin--west", left + (pinWidths.get(node) ?? 0) - 12 > width - 8);
      }
    }
    quieten();
    for (const draw of frameListeners) draw();
    if (insetRect) {
      insetRect.setAttribute("x", (fx + (x / mapWidth) * fw).toFixed(1));
      insetRect.setAttribute("y", (fy + (y / mapHeight) * fh).toFixed(1));
      insetRect.setAttribute("width", Math.max((w / mapWidth) * fw, 2).toFixed(1));
      insetRect.setAttribute("height", Math.max((h / mapHeight) * fh, 2).toFixed(1));
    }
    if (scaleBar && scaleLabel) {
      const pxPerKm = unitsPerKm * sx;
      const km = NICE_KM.find((value) => value * pxPerKm >= 70) ?? NICE_KM[NICE_KM.length - 1];
      scaleBar.style.setProperty("--bar", `${(km * pxPerKm).toFixed(1)}px`);
      scaleLabel.textContent = `${km} km`;
    }
  }

  /** Folds pins that sit on each other at this zoom into one: the pin of the photo on show, or else
   * the first, keeps the others' photos (data-group) and says how many it holds for them
   * (data-more). They unfold as the map is zoomed in. */
  function fold(): void {
    const pins = placed.filter((node) => node.classList.contains("pin") && !node.classList.contains("is-off"));
    pins.sort((a, b) => Number(b.hasAttribute("data-current")) - Number(a.hasAttribute("data-current")));
    const kept: { pin: HTMLElement; x: number; y: number; w: number; shots: string[] }[] = [];
    for (const pin of placed) if (pin.classList.contains("pin")) pin.classList.remove("is-folded");
    for (const pin of pins) {
      const left = parseFloat(pin.style.left);
      const top = parseFloat(pin.style.top);
      const w = dotWidths.get(pin) ?? 24;
      const x = pin.classList.contains("pin--west") ? left + 12 - w : left - 12;
      const shots = (pin.dataset.shots ?? "").split(" ");
      const keeper = kept.find((k) => x < k.x + k.w + 8 && x + w + 8 > k.x && Math.abs(top - k.y) < 32);
      if (keeper) {
        keeper.shots.push(...shots);
        pin.classList.add("is-folded");
      } else {
        kept.push({ pin, x, y: top, w, shots: [...shots] });
      }
    }
    for (const { pin, shots } of kept) {
      const own = (pin.dataset.shots ?? "").split(" ").length;
      const dot = pin.querySelector<HTMLElement>(".pin__dot");
      const more = shots.length > own ? `+${shots.length - own}` : undefined;
      if (more) pin.dataset.group = shots.join(" ");
      else delete pin.dataset.group;
      if (!dot || dot.dataset.more === more) continue;
      // the count widens the pin: measured again only when it changes
      if (more) dot.dataset.more = more;
      else delete dot.dataset.more;
      dotWidths.set(pin, dot.offsetWidth);
      pinWidths.set(pin, pin.offsetWidth);
    }
  }

  /** Hides the town of a pin whose writing would run into another's, or under the locator: its
   * number stays, and the town comes back once the map is zoomed in enough. */
  function quieten(): void {
    fold();
    const taken = [...obstacles];
    for (const pin of placed) {
      if (!pin.classList.contains("pin") || pin.classList.contains("is-off") || pin.classList.contains("is-folded")) continue;
      const left = parseFloat(pin.style.left);
      const top = parseFloat(pin.style.top);
      const full = pinWidths.get(pin) ?? 0;
      const westward = pin.classList.contains("pin--west");
      const rect = { x: westward ? left + 12 - full : left - 12, y: top - 14, w: full, h: 28 };
      const hits = taken.some((r) => rect.x < r.x + r.w && rect.x + rect.w > r.x && rect.y < r.y + r.h && rect.y + rect.h > r.y);
      pin.classList.toggle("is-quiet", hits);
      const dot = dotWidths.get(pin) ?? 24;
      taken.push(hits ? { x: westward ? left + 12 - dot : left - 12, y: top - 12, w: dot, h: 24 } : rect);
    }
    // the degrees written along the edges give way to the locator, the buttons and the towns
    const origin = view.getBoundingClientRect();
    for (const label of degreeLabels) {
      if (label.classList.contains("is-off")) continue;
      const r = label.getBoundingClientRect();
      const box = { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
      label.classList.toggle("is-off", taken.some((o) => box.x < o.x + o.w && box.x + box.w > o.x && box.y < o.y + o.h && box.y + box.h > o.y));
    }
  }

  function set(next: View): void {
    camera = clamp(next);
    render();
  }

  function fly(target: View): void {
    cancelAnimationFrame(flight);
    const from = camera;
    const to = clamp(target);
    if (reduced.matches) { set(to); return; }
    // a long way at a close zoom: rise over it, as a hand would lift the loupe off the plan
    const far = Math.hypot(to.cx - from.cx, to.cy - from.cy) / (widest().w / Math.max(from.zoom, to.zoom));
    const rise = far > 1 ? Math.log(far) : 0;
    const time = 520 + Math.min(rise, 3) * 180;
    const start = performance.now();
    const step = (now: number): void => {
      const t = Math.min((now - start) / time, 1);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      // zoom in log space, so the speed feels even
      const zoom = from.zoom * (to.zoom / from.zoom) ** e / Math.exp(rise * Math.sin(Math.PI * e));
      set({ cx: from.cx + (to.cx - from.cx) * e, cy: from.cy + (to.cy - from.cy) * e, zoom });
      if (t < 1) flight = requestAnimationFrame(step);
    };
    flight = requestAnimationFrame(step);
  }

  /** Zooms by `factor` keeping the map point under (px, py), in view pixels, where it is. */
  function zoomAt(px: number, py: number, factor: number, animate = false): void {
    const { x, y, w, h } = box(camera);
    const ux = x + (px / width) * w;
    const uy = y + (py / height) * h;
    const zoom = Math.min(Math.max(camera.zoom * factor, 1), MAX_ZOOM);
    const k = camera.zoom / zoom;
    const next = { cx: ux + (camera.cx - ux) * k, cy: uy + (camera.cy - uy) * k, zoom };
    if (animate) fly(next); else set(next);
  }

  function panBy(dx: number, dy: number): void {
    const { w, h } = box(camera);
    set({ ...camera, cx: camera.cx - (dx / width) * w, cy: camera.cy - (dy / height) * h });
  }

  /** The view that shows every pin with room for its town. */
  function fit(): View {
    const pins = placed.filter((node) => node.classList.contains("pin"));
    const xs = pins.map((pin) => Number(pin.dataset.x));
    const ys = pins.map((pin) => Number(pin.dataset.y));
    const [x0, x1] = [Math.min(...xs) - 60, Math.max(...xs) + 60];
    const [y0, y1] = [Math.min(...ys) - 60, Math.max(...ys) + 60];
    const { w: w0, h: h0 } = widest();
    const zoom = Math.min(w0 / (x1 - x0), h0 / (y1 - y0)) * 0.8;
    return clamp({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, zoom });
  }

  const local = (event: { clientX: number; clientY: number }): [number, number] => {
    const rect = view.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  };

  // drag and pinch
  const pointers = new Map<number, [number, number]>();
  let moved = 0;
  view.addEventListener("pointerdown", (event) => {
    // only the main button drags: a right click opens a menu and may never send its pointerup
    if (event.button !== 0) return;
    if (!pointers.size) moved = 0;
    if (event.target instanceof Element && event.target.closest("[data-map-tools], .photo-map__inset")) return;
    cancelAnimationFrame(flight);
    pointers.set(event.pointerId, local(event));
  });
  view.addEventListener("pointermove", (event) => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const now = local(event);
    if (pointers.size === 1) {
      moved += Math.abs(now[0] - last[0]) + Math.abs(now[1] - last[1]);
      if (moved > 6) {
        if (!view.hasPointerCapture(event.pointerId)) view.setPointerCapture(event.pointerId);
        view.classList.add("is-dragging");
        panBy(now[0] - last[0], now[1] - last[1]);
      }
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.entries()].map(([id, point]) => (id === event.pointerId ? now : point));
      const [a0, b0] = [...pointers.values()];
      const before = Math.hypot(a0[0] - b0[0], a0[1] - b0[1]);
      const after = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const midBefore = [(a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2];
      if (before > 0) zoomAt(mid[0], mid[1], after / before);
      panBy(mid[0] - midBefore[0], mid[1] - midBefore[1]);
      moved = 99;
    }
    pointers.set(event.pointerId, now);
  });
  const release = (event: PointerEvent): void => {
    if (!pointers.delete(event.pointerId)) return;
    if (pointers.size) return;
    view.classList.remove("is-dragging");
    // the click that ends a drag is swallowed below; the next one, from the keyboard too, goes through
    setTimeout(() => { moved = 0; }, 0);
  };
  view.addEventListener("pointerup", release);
  view.addEventListener("pointercancel", release);
  // a drag that ends on a pin does not open it
  view.addEventListener("click", (event) => {
    if (moved > 6) { event.preventDefault(); event.stopPropagation(); }
  }, true);

  // The wheel zooms the map, and hands over to the page at either end of the zoom, as a scrolling
  // box inside a page does. A gesture belongs to whichever it started on: a scroll of the page that
  // runs over the map keeps scrolling the page, and a zoom that hits its end does not then scroll.
  let pageScrolledAt = 0;
  let wheelAt = 0;
  // new: nothing yet; map: it zoomed; spent: it zoomed to an end; page: the page has it
  let latch: "new" | "map" | "page" | "spent" = "page";
  window.addEventListener("scroll", () => { if (latch !== "map") pageScrolledAt = performance.now(); }, { passive: true });
  view.addEventListener("wheel", (event) => {
    const now = performance.now();
    const fresh = now - wheelAt > 220;
    wheelAt = now;
    // a pinch on a trackpad comes as a wheel with ctrl: always the map's
    const pinch = event.ctrlKey || event.metaKey;
    if (fresh) latch = !pinch && now - pageScrolledAt < 220 ? "page" : "new";
    if (latch === "page" && !pinch) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
    const dy = event.deltaY * unit;
    const dx = event.deltaX * unit;
    if (Math.abs(dx) > Math.abs(dy)) {
      // a sideways swipe pans the map, or, when the map cannot move that way, is left to the browser
      const before = camera.cx;
      panBy(-dx, 0);
      if (Math.abs(camera.cx - before) < 1e-6) return;
      event.preventDefault();
      latch = "map";
      return;
    }
    const floor = Math.min(fit().zoom, camera.zoom);
    const atEnd = (dy > 0 && camera.zoom <= floor * 1.001) || (dy < 0 && camera.zoom >= MAX_ZOOM * 0.999);
    if (atEnd && !pinch) {
      // a gesture that starts at the end goes to the page; one that zoomed up to it stops there,
      // and the page scrolls from the next gesture on
      if (latch === "new") { latch = "page"; return; }
      event.preventDefault();
      latch = "spent";
      return;
    }
    event.preventDefault();
    latch = "map";
    const [px, py] = local(event);
    const factor = Math.exp(-dy * (pinch ? 0.01 : 0.0025));
    // zooming out stops at the whole roll, so the next scroll down goes on down the page
    zoomAt(px, py, dy > 0 && !pinch ? Math.max(factor, floor / camera.zoom) : factor);
  }, { passive: false });

  view.addEventListener("dblclick", (event) => {
    if (event.target instanceof Element && event.target.closest(".pin, [data-map-tools], .photo-map__inset")) return;
    const [px, py] = local(event);
    zoomAt(px, py, event.shiftKey ? 0.5 : 2, true);
  });

  view.tabIndex = 0;
  view.setAttribute("role", "group");
  view.setAttribute("aria-label", "Map of the photos: arrow keys move it, + and − zoom, 0 fits it to the photos");
  view.addEventListener("keydown", (event) => {
    if (event.target !== view) return;
    const moves: Record<string, [number, number]> = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] };
    if (moves[event.key]) { event.preventDefault(); panBy(...moves[event.key]); return; }
    if (event.key === "+" || event.key === "=") zoomAt(width / 2, height / 2, 1.5, true);
    else if (event.key === "-") zoomAt(width / 2, height / 2, 1 / 1.5, true);
    else if (event.key === "0") fly(fit());
  });

  const tools = view.querySelector<HTMLElement>("[data-map-tools]");
  tools?.addEventListener("click", (event) => {
    const zoom = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-zoom]")?.dataset.zoom : undefined;
    if (zoom === "in") zoomAt(width / 2, height / 2, 1.6, true);
    if (zoom === "out") zoomAt(width / 2, height / 2, 1 / 1.6, true);
    if (zoom === "fit") fly(fit());
  });
  insetSvg?.parentElement?.addEventListener("click", (event) => {
    const rect = insetSvg.getBoundingClientRect();
    const scale = insetSvg.viewBox.baseVal.width / rect.width;
    const ix = (event.clientX - rect.left) * scale;
    const iy = (event.clientY - rect.top) * scale;
    fly({ ...camera, cx: ((ix - fx) / fw) * mapWidth, cy: ((iy - fy) / fh) * mapHeight });
  });

  const measure = (): void => {
    width = view.clientWidth || 1;
    height = view.clientHeight || 1;
    for (const node of placed) {
      if (!node.classList.contains("pin")) continue;
      pinWidths.set(node, node.offsetWidth);
      dotWidths.set(node, node.querySelector<HTMLElement>(".pin__dot")?.offsetWidth ?? 24);
    }
    const origin = view.getBoundingClientRect();
    // the map's own furniture, and whatever is laid over the map from outside it (the print)
    const over = [...view.querySelectorAll<HTMLElement>(".photo-map__inset, .photo-map__north, .photo-map__note:not([hidden]), [data-map-tools], [data-map-scale]")];
    const laid = view.parentElement?.querySelector<HTMLElement>("[data-shot-card]:not([hidden])");
    obstacles = [...over, ...(laid ? [laid] : [])].map((node) => {
      const r = node.getBoundingClientRect();
      return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
    }).filter((r) => r.x < width && r.y < height && r.x + r.w > 0 && r.y + r.h > 0);
  };
  view.classList.add("is-live");
  for (const node of [tools, scaleBar, view.closest(".photo-map")?.querySelector<HTMLElement>("[data-map-hint]")]) node?.removeAttribute("hidden");
  measure();
  camera = fit();
  render();
  new ResizeObserver(() => { measure(); set(camera); }).observe(view);

  return {
    flyTo(x, y, left = width / 2) {
      const zoom = Math.min(Math.max(camera.zoom, widest().w / ((FOCUS_KM * width) / 1000 * unitsPerKm)), MAX_ZOOM);
      // the box's width at that zoom gives how many map units a pixel is
      const unitsPerPx = widest().w / zoom / width;
      fly({ cx: x + (width / 2 - left) * unitsPerPx, cy: y, zoom });
    },
    frame(points) {
      const xs = points.map(([x]) => x);
      const ys = points.map(([, y]) => y);
      const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
      const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
      const { w: w0, h: h0 } = widest();
      // room for the towns: the points take at most half the view
      const zoom = Math.min(w0 / Math.max((x1 - x0) * 2, 1), h0 / Math.max((y1 - y0) * 2, 1));
      fly({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, zoom });
    },
    toView(x, y) {
      const b = box(camera);
      return [((x - b.x) / b.w) * width, ((y - b.y) / b.h) * height];
    },
    onFrame(draw) {
      frameListeners.push(draw);
    },
    refresh() {
      measure();
      render();
    },
  };
}
