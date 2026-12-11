import "./site";
import { gsap } from "./gsap";
import { chartKit } from "./chart-kit";
import DATA from "../data/off-the-desk-driving.json";
import type { DrivingData } from "../data/off-the-desk";

type Point = [x: number, y: number];
type LabelSide = "above" | "below" | "left" | "right";
type Station = [name: string, x: number, y: number, where: LabelSide];

interface Route {
  line: string;
  title: string;
  trips: number;
  km: number;
  l100: number;
  note: string;
  path: Point[];
  stations: Station[];
}

// Off the desk, chapter 02: the rolling odometer, the trips as a metro map, consumption per tank.
(() => {
  const data: DrivingData = DATA;
  const kit = chartKit;
  if (!data || !kit) return;
  const { el, text, thousands } = kit;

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
  const HOME: Point = [420, 300];
  const ROUTES: Route[] = [
    { line: "L1", title: "Nantes to Brest", trips: 4, km: 2400, l100: 5.1, note: "Christmas and Easter with family, twice each. The N165 has no surprises left.",
      path: [HOME, [200, 300], [120, 220], [60, 220]], stations: [["Vannes", 300, 300, "below"], ["Lorient", 200, 300, "below"], ["Brest", 60, 220, "above"]] },
    { line: "L2", title: "Nantes to Saint-Malo", trips: 3, km: 1140, l100: 5.2, note: "Weekends by the sea. The ramparts make a good tempo run.",
      path: [HOME, [420, 190], [340, 110], [290, 110]], stations: [["Rennes", 420, 190, "right"], ["Saint-Malo", 290, 110, "above"]] },
    { line: "L3", title: "Nantes to Paris", trips: 4, km: 3080, l100: 5.4, note: "Meetups and one conference. The train is smarter, except when carrying a 3D printer.",
      path: [HOME, [500, 300], [690, 110], [790, 110]], stations: [["Angers", 500, 300, "below"], ["Le Mans", 600, 200, "right"], ["Paris", 790, 110, "above"]] },
    { line: "L4", title: "Nantes to Bordeaux", trips: 2, km: 1380, l100: 5.3, note: "A wedding, and the marathon recce: 30 km on the course, then the drive home.",
      path: [HOME, [420, 440], [500, 520], [570, 520]], stations: [["La Rochelle", 420, 440, "left"], ["Bordeaux", 570, 520, "right"]] },
    { line: "L5", title: "Nantes to Annecy", trips: 1, km: 1758, l100: 5.6, note: "Summer holiday, roof box on, 879 km in one day. That's the worst tank of the summer.",
      path: [HOME, [480, 360], [700, 360], [760, 420], [950, 420]], stations: [["Cholet", 480, 360, "below"], ["Clermont-Ferrand", 700, 360, "above"], ["Lyon", 760, 420, "below"], ["Annecy", 950, 420, "above"]] },
    { line: "L6", title: "Nantes to Pornic", trips: 15, km: 1500, l100: 4.9, note: "Sunday long runs on the coast path. Best consumption of the year: flat road, 70 km/h.",
      path: [HOME, [340, 380], [290, 380]], stations: [["Pornic", 290, 380, "below"]] },
  ];
  const LABEL: Record<LabelSide, [dx: number, dy: number, anchor: string]> = { above: [0, -16, "middle"], below: [0, 26, "middle"], left: [-14, 5, "end"], right: [14, 5, "start"] };

  function buildMap(): void {
    const svg = document.getElementById("route-map");
    if (!(svg instanceof SVGSVGElement)) return;
    const card: Record<string, HTMLElement> = Object.fromEntries([...document.querySelectorAll<HTMLElement>("[data-route]")].map((node) => [String(node.dataset.route), node]));
    const totals = ROUTES.reduce((sum, route) => ({ trips: sum.trips + route.trips, km: sum.km + route.km }), { trips: 0, km: 0 });
    const fill = (route: Route | null): void => {
      card.line.textContent = route ? route.line : "all lines";
      card.title.textContent = route ? route.title : "Six lines, all from Nantes";
      card.trips.textContent = String(route ? route.trips : totals.trips);
      card.km.textContent = thousands(route ? route.km : totals.km);
      card.l100.textContent = `${(route ? route.l100 : 5.33).toFixed(1)} L/100`;
      card.note.textContent = route ? route.note : `The other ${thousands(data.odoNow - data.odoStart - totals.km)} km are the commute and errands.`;
    };
    fill(null);

    const groups: SVGGElement[] = ROUTES.map((route) => {
      const g = el("g", { class: "rm-line", tabindex: 0, role: "button", "aria-label": `${route.line}, ${route.title}, ${route.trips} trips` }, svg);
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
      const [bx, by] = route.path[1];
      const mx = (HOME[0] + bx) / 2;
      const my = (HOME[1] + by) / 2;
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

    const hub = el("g", { class: "rm-hub" }, svg);
    el("circle", { cx: HOME[0], cy: HOME[1], r: 16 }, hub);
    el("circle", { class: "rm-hub__inner", cx: HOME[0], cy: HOME[1], r: 7 }, hub);
    text(hub, HOME[0] + 24, HOME[1] - 20, "Nantes, home", "rm-name rm-name--hub");
    // on a narrow screen the map scrolls sideways: open it on home, not on Brest
    const scroller = svg.parentElement;
    if (scroller && scroller.scrollWidth > scroller.clientWidth) {
      scroller.scrollLeft = (HOME[0] / 1000) * scroller.scrollWidth - scroller.clientWidth / 2;
    }
  }

  // ------------------------------------------------------------------ fill-ups
  function buildFills(): void {
    const svg = document.getElementById("fill-chart");
    const tip = document.getElementById("fill-tip");
    if (!(svg instanceof SVGSVGElement) || !tip) return;
    const X0 = 50, X1 = 970, Y0 = 210, Y1 = 24, L0 = 4.6, L1 = 6.2, TARGET = 5.5;
    const x = (day: number) => X0 + ((day - 1) / 364) * (X1 - X0);
    const y = (l: number) => Y0 - ((l - L0) / (L1 - L0)) * (Y0 - Y1);
    const g = el("g", { class: "rc-grid" }, svg);
    [4.8, 5.2, 5.6, 6.0].forEach((l) => {
      el("line", { x1: X0, x2: X1, y1: y(l), y2: y(l) }, g);
      text(g, X0 - 8, y(l) + 4, l.toFixed(1), "rc-axis rc-axis--y");
    });
    text(svg, X0 - 8, Y1 - 10, "L/100", "rc-axis rc-axis--y");
    "JFMAMJJASOND".split("").forEach((m, i) => text(svg, x(i * 30.4 + 15), Y0 + 26, m, "rc-axis"));
    el("line", { class: "fc-target", x1: X0, x2: X1, y1: y(TARGET), y2: y(TARGET) }, svg);
    text(svg, X1, y(TARGET) - 8, "target 5.5", "fc-target__t");
    const d = data.fills.map(([, day, , l], i) => `${i ? "L" : "M"}${x(day).toFixed(1)} ${y(l).toFixed(1)}`).join(" ");
    el("path", { class: "fc-trend", d }, svg);
    const dots = el("g", { class: "fc-dots" }, svg);
    data.fills.forEach(([tank, day, dist, l, odo]) => {
      const miss = l > TARGET;
      const dot = el("circle", { class: miss ? "fc-dot fc-dot--miss" : "fc-dot", cx: x(day), cy: y(l), r: 6 }, dots);
      const hit = el("circle", { class: "sc-hit", cx: x(day), cy: y(l), r: 16 }, svg);
      const date = new Date(Date.UTC(2026, 0, day)).toISOString().slice(0, 10);
      const show = () => {
        dots.querySelectorAll(".is-hot").forEach((n) => n.classList.remove("is-hot"));
        dot.classList.add("is-hot");
        kit.showTip(tip, svg, [`tank ${tank}, ${date}`, `${l.toFixed(2)} L/100 km${miss ? ", over target" : ""}`, `${dist} km on this tank`, `odometer ${thousands(odo)}`], x(day), y(l) - 8);
      };
      hit.addEventListener("pointerenter", show);
      hit.addEventListener("pointerdown", show);
    });
    svg.addEventListener("pointerleave", () => { tip.hidden = true; dots.querySelectorAll(".is-hot").forEach((n) => n.classList.remove("is-hot")); });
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
    gsap.from(".fc-dot", { autoAlpha: 0, scale: 0, transformOrigin: "50% 50%", duration: 0.35, stagger: 0.04, ease: "back.out(2)",
      scrollTrigger: { trigger: "#fill-chart", start: "top 80%", once: true } });
    gsap.utils.toArray<HTMLElement>(".tiles").forEach((tiles) => {
      gsap.from(tiles.children, { autoAlpha: 0, y: 16, duration: 0.6, stagger: 0.07, ease: "power3.out",
        scrollTrigger: { trigger: tiles, start: "top 88%", once: true } });
    });
    gsap.from(".incident-list li", { autoAlpha: 0, y: 16, duration: 0.5, stagger: 0.08, ease: "power3.out",
      scrollTrigger: { trigger: ".incident-list", start: "top 85%", once: true } });
  }

  buildOdometer();
  buildMap();
  buildFills();
  document.fonts.ready.then(animate);
})();
