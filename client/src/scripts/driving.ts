import "./site";
import { gsap } from "./gsap";
import { chartKit } from "./chart-kit";
import { HERO, heroCar, heroOverlay } from "../lib/car-hero";

type Point = [x: number, y: number];
type LabelSide = "above" | "below" | "left" | "right";
type Station = [name: string, x: number, y: number, where: LabelSide];

interface Route {
  line: string;
  title: string;
  when: string;
  trips: string;
  km: string;
  note: string;
  path: Point[];
  badge: Point;
  stations: Station[];
}

interface Hub {
  at: Point;
  label: string;
  labelAt: Point;
}

// Off the desk, chapter 01: the Polo to turn round, the rolling odometer, the trips as a metro map.
(() => {
  const kit = chartKit;
  if (!kit) return;
  const { el, text } = kit;

  // ------------------------------------------------------------------ odometer
  function buildOdometer(): void {
    const odo = document.querySelector<HTMLElement>(".odo");
    if (!odo) return;
    const from = Number(odo.dataset.odoFrom);
    const to = Number(odo.dataset.odoTo);
    const digits = odo.querySelector(".odo__digits");
    if (!digits) return;
    const columns = Array.from({ length: 6 }, (_, i) => {
      const wheel = document.createElement("span");
      wheel.className = "odo__wheel";
      const strip = document.createElement("span");
      strip.className = "odo__strip";
      for (let n = 0; n <= 10; n += 1) {
        const cell = document.createElement("span");
        cell.textContent = String(n % 10);
        strip.append(cell);
      }
      wheel.append(strip);
      if (i === 3) {
        const sep = document.createElement("span");
        sep.className = "odo__sep";
        sep.textContent = ",";
        digits.append(sep);
      }
      digits.append(wheel);
      return strip;
    });

    // like a real odometer: a wheel only turns while every wheel to its right goes 9 to 0
    function show(value: number): void {
      columns.forEach((strip, i) => {
        const place = 10 ** (5 - i);
        const digit = Math.floor(value / place) % 10;
        const below = value % place;
        const roll = place === 1 ? value % 1 : Math.max(0, below - (place - 1));
        strip.style.transform = `translateY(${-(digit + roll) * 100 / 11}%)`;
      });
    }

    if (!kit.motionOk()) { show(to); return; }
    const counter = { v: from };
    show(from);
    gsap.to(counter, {
      v: to, duration: 3.2, ease: "power2.inOut", onUpdate: () => show(counter.v),
      scrollTrigger: { trigger: odo, start: "top 80%", once: true },
    });
  }

  // ------------------------------------------------------------------ metro map
  const ROUEN: Point = [560, 250];
  const PARIS: Point = [880, 420];
  const HUBS: Hub[] = [
    { at: ROUEN, label: "Rouen, home in 2024", labelAt: [584, 292] },
    { at: PARIS, label: "Paris, home since 2025", labelAt: [870, 470] },
  ];
  const ROUTES: Route[] = [
    { line: "R1", title: "Rouen to Caen", when: "2024", trips: "about 10", km: "about 260", note: "About ten times in 2024, never once on the A13. The country roads take longer and cost nothing, which is how I like my dependencies.",
      path: [ROUEN, [260, 250]], badge: [470, 250], stations: [["Pont-l'Évêque", 380, 250, "above"], ["Caen", 260, 250, "above"]] },
    { line: "R2", title: "Rouen to Mont-Saint-Michel", when: "May 2024", trips: "1", km: "about 540", note: "The Ascension weekend, with the rest of France. The tide was on time.",
      path: [[ROUEN[0], ROUEN[1] + 16], [276, 266], [156, 386], [70, 386]], badge: [216, 326], stations: [["Avranches", 156, 386, "below"], ["Mont-Saint-Michel", 70, 386, "above"]] },
    { line: "R3", title: "Rouen to Dieppe", when: "2024 to Aug. 2025", trips: "about 20", km: "about 130", note: "About once a month, an hour each way. Dieppe is also where Alpine builds its cars: see the roadmap below.",
      path: [[ROUEN[0] - 16, ROUEN[1]], [ROUEN[0] - 16, 80]], badge: [520, 165], stations: [["Dieppe", 560, 80, "right"]] },
    { line: "P1", title: "Paris to Dieppe", when: "since Sep. 2025", trips: "about 15", km: "about 400", note: "Same Dieppe, still about once a month, now through Rouen, the old home.",
      path: [PARIS, [710, 250], ROUEN, [560, 80]], badge: [795, 335], stations: [["Dieppe", 560, 80, "right"]] },
  ];
  const LABEL: Record<LabelSide, [dx: number, dy: number, anchor: string]> = { above: [0, -16, "middle"], below: [0, 26, "middle"], left: [-14, 5, "end"], right: [14, 5, "start"] };

  function buildMap(): void {
    const svg = document.getElementById("route-map");
    if (!(svg instanceof SVGSVGElement)) return;
    const card: Record<string, HTMLElement> = Object.fromEntries([...document.querySelectorAll<HTMLElement>("[data-route]")].map((node) => [String(node.dataset.route), node]));
    const resting = Object.fromEntries(Object.entries(card).map(([key, node]) => [key, node.textContent ?? ""]));
    const fill = (route: Route | null): void => {
      for (const key of ["line", "title", "when", "trips", "km", "note"] as const) {
        if (card[key]) card[key].textContent = route ? route[key] : resting[key];
      }
    };

    const groups: SVGGElement[] = ROUTES.map((route) => {
      const g = el("g", { class: "rm-line", tabindex: 0, role: "button", "aria-label": `${route.line}, ${route.title}, ${route.when}` }, svg);
      const d = route.path.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
      el("path", { class: "rm-track", d }, g);
      el("path", { class: "rm-hit", d }, g);
      route.stations.forEach(([name, x, y, where], i) => {
        const last = i === route.stations.length - 1;
        el("circle", { class: last ? "rm-stop rm-stop--end" : "rm-stop", cx: x, cy: y, r: last ? 8 : 5 }, g);
        const [dx, dy, anchor] = LABEL[where];
        const label = text(g, x + dx, y + dy, name, last ? "rm-name rm-name--end" : "rm-name");
        label.setAttribute("text-anchor", anchor);
      });
      const badge = el("g", { class: "rm-badge" }, g);
      const [mx, my] = route.badge;
      el("rect", { x: mx - 15, y: my - 10, width: 30, height: 20, rx: 10 }, badge);
      text(badge, mx, my + 4, route.line, "rm-badge__t");
      const on = () => { svg.classList.add("has-hot"); groups.forEach((other) => other.classList.toggle("is-hot", other === g)); fill(route); };
      g.addEventListener("pointerenter", on);
      g.addEventListener("focus", on);
      g.addEventListener("click", on);
      return g;
    });
    const off = () => { svg.classList.remove("has-hot"); groups.forEach((g) => g.classList.remove("is-hot")); fill(null); };
    svg.addEventListener("pointerleave", off);
    groups.forEach((g) => g.addEventListener("blur", () => { if (!svg.contains(document.activeElement)) off(); }));

    for (const { at: [x, y], label, labelAt: [lx, ly] } of HUBS) {
      const hub = el("g", { class: "rm-hub" }, svg);
      el("circle", { cx: x, cy: y, r: 16 }, hub);
      el("circle", { class: "rm-hub__inner", cx: x, cy: y, r: 7 }, hub);
      text(hub, lx, ly, label, "rm-name rm-name--hub");
    }
    // on a narrow screen the map scrolls sideways: open it on Rouen
    const scroller = svg.parentElement;
    if (scroller && scroller.scrollWidth > scroller.clientWidth) {
      scroller.scrollLeft = (ROUEN[0] / 1000) * scroller.scrollWidth - scroller.clientWidth / 2;
    }
  }

  function animate(): void {
    if (!kit.motionOk()) return;
    document.querySelectorAll<SVGPathElement>(".rm-track").forEach((path) => {
      const length = Math.ceil(path.getTotalLength()) + 2;
      gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });
    });
    gsap.timeline({ scrollTrigger: { trigger: "#route-map", start: "top 75%", once: true } })
      .from(".rm-hub", { scale: 0, transformOrigin: "50% 50%", duration: 0.5, ease: "back.out(2)" })
      .to(".rm-track", { strokeDashoffset: 0, duration: 1.1, stagger: 0.12, ease: "power2.inOut" }, "-=0.2")
      .from(".rm-stop, .rm-name, .rm-badge", { autoAlpha: 0, duration: 0.4, stagger: 0.015 }, "-=0.6")
      .add(() => document.querySelectorAll<SVGPathElement>(".rm-track").forEach((path) => { path.style.strokeDasharray = ""; path.style.strokeDashoffset = ""; }));
    gsap.utils.toArray<HTMLElement>(".tiles").forEach((tiles) => {
      gsap.from(tiles.children, { autoAlpha: 0, y: 16, duration: 0.6, stagger: 0.07, ease: "power3.out",
        scrollTrigger: { trigger: tiles, start: "top 88%", once: true } });
    });
    gsap.from(".incident-list li", { autoAlpha: 0, y: 16, duration: 0.5, stagger: 0.08, ease: "power3.out",
      scrollTrigger: { trigger: ".incident-list", start: "top 85%", once: true } });
  }

  /** Swaps the Polo's image for a live drawing that turns under a drag or the arrow keys. */
  function buildCarStage(): void {
    const stage = document.getElementById("car-stage");
    const notes = document.getElementById("car-notes");
    const image = stage?.querySelector("img");
    if (!stage || !notes || !image) return;
    const live = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    live.setAttribute("class", "car-stage__live");
    live.setAttribute("viewBox", `0 0 ${HERO.width} ${HERO.height}`);
    live.setAttribute("aria-hidden", "true");
    stage.insertBefore(live, image);
    image.remove();
    let yaw = HERO.yaw;
    let frame = 0;
    // the notes are set larger on a phone: measure a glyph in the drawing's units
    const noteWidth = (): number => {
      const sample = notes.querySelector<SVGTextElement>(".car-note");
      return sample ? (parseFloat(getComputedStyle(sample).fontSize) || 20) * 0.5 : 10;
    };
    const draw = (withNotes = true) => {
      live.innerHTML = heroCar(yaw);
      if (withNotes) notes.innerHTML = heroOverlay(yaw, noteWidth());
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); }); };
    draw();
    stage.classList.add("car-stage--live");
    stage.tabIndex = 0;
    stage.setAttribute("aria-label", "The Polo: turn it with the left and right arrow keys");
    stage.closest("figure")?.querySelector<HTMLElement>(".car-hint")?.removeAttribute("hidden");

    let lastX: number | null = null;
    stage.addEventListener("pointerdown", (event) => { lastX = event.clientX; stage.setPointerCapture(event.pointerId); });
    stage.addEventListener("pointermove", (event) => {
      if (lastX === null) return;
      const ratio = HERO.width / stage.getBoundingClientRect().width;
      yaw -= (event.clientX - lastX) * ratio * 0.4;
      lastX = event.clientX;
      schedule();
    });
    const release = () => { lastX = null; };
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    stage.addEventListener("keydown", (event) => {
      const step = event.key === "ArrowLeft" ? 15 : event.key === "ArrowRight" ? -15 : 0;
      if (!step) return;
      event.preventDefault();
      yaw += step;
      schedule();
    });

    // once, as it comes into view: a full turn on the spot, then the notes come back
    if (!kit.motionOk()) return;
    const turn = { yaw: HERO.yaw - 360 };
    stage.classList.add("car-stage--turning");
    yaw = turn.yaw;
    draw(false);
    gsap.to(turn, {
      yaw: HERO.yaw, duration: 2.8, ease: "power3.inOut",
      scrollTrigger: { trigger: stage, start: "top 85%", once: true },
      onUpdate: () => { yaw = turn.yaw; live.innerHTML = heroCar(yaw); },
      onComplete: () => { yaw = HERO.yaw; draw(); stage.classList.remove("car-stage--turning"); },
    });
  }

  buildCarStage();
  buildOdometer();
  buildMap();
  document.fonts.ready.then(animate);
})();
