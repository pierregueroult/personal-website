import "./site";
import { gsap, ScrollTrigger } from "./gsap";
import { chartKit } from "./chart-kit";
import OFF_DESK from "../data/off-the-desk.json";
import type { StrengthData } from "../data/off-the-desk";

/** [weight in kg, height in px, thickness in px, fill, label ink] */
type Plate = [kg: number, height: number, width: number, fill: string, ink: string];

// Off the desk, chapter 01: the loaded bar and the progression small multiples.
(() => {
  const data: StrengthData = OFF_DESK.strength;
  const kit = chartKit;
  if (!data || !kit) return;
  const { el, text } = kit;

  // ------------------------------------------------------------------ the bar
  // competition plates: weight, height and thickness in px, fill, label ink
  const PLATES: Plate[] = [
    [25, 220, 30, "#d6473b", "#fff"],
    [20, 220, 26, "#2f6fd0", "#fff"],
    [15, 196, 22, "#e9c84a", "#1b2b22"],
    [10, 164, 18, "#3f9b5e", "#fff"],
    [5, 116, 14, "#f2f2ee", "#1b2b22"],
    [2.5, 94, 10, "#262a28", "#fff"],
    [1.25, 80, 8, "#b9c0c4", "#1b2b22"],
  ];
  const BAR_KG = 20;
  const MID = 170;
  const INNER_L = 330;
  const INNER_R = 670;
  const ARROW_STEPS: Partial<Record<string, number>> = { ArrowRight: 1, ArrowLeft: -1 };

  function platesFor(total: number): Plate[] {
    let side = (total - BAR_KG) / 2;
    const out: Plate[] = [];
    PLATES.forEach((plate) => {
      while (side >= plate[0] - 1e-9) {
        out.push(plate);
        side -= plate[0];
      }
    });
    return out;
  }

  function drawBar(svg: SVGSVGElement): void {
    const shaft = el("g", { class: "bb-shaft" }, svg);
    el("rect", { x: 40, y: MID - 7, width: 920, height: 14, rx: 3 }, shaft);
    el("rect", { class: "bb-collar", x: INNER_L - 4, y: MID - 22, width: 12, height: 44, rx: 2 }, shaft);
    el("rect", { class: "bb-collar", x: INNER_R - 8, y: MID - 22, width: 12, height: 44, rx: 2 }, shaft);
    for (let x = INNER_L + 30; x < INNER_R - 30; x += 6) el("line", { class: "bb-knurl", x1: x, x2: x + 4, y1: MID - 6, y2: MID + 6 }, shaft);
    // dimension line over the bare bar
    const dim = el("g", { class: "bb-dim" }, svg);
    el("line", { x1: INNER_L + 8, x2: INNER_R - 8, y1: 40, y2: 40 }, dim);
    el("line", { x1: INNER_L + 8, x2: INNER_L + 8, y1: 32, y2: 48 }, dim);
    el("line", { x1: INNER_R - 8, x2: INNER_R - 8, y1: 32, y2: 48 }, dim);
    text(dim, 500, 32, "bar, 20 kg, 1,310 mm between collars", "bb-dim__label");
  }

  function plateGroup(svg: SVGSVGElement, plates: Plate[], side: number): { group: SVGGElement; nodes: SVGGElement[] } {
    const group = el("g", { class: "bb-plates" }, svg);
    let edge = side < 0 ? INNER_L - 6 : INNER_R + 6;
    const nodes = plates.map(([kg, height, width, fill, ink]) => {
      const x = side < 0 ? edge - width : edge;
      edge += side * (width + 2);
      const g = el("g", { class: "bb-plate" }, group);
      el("rect", { x, y: MID - height / 2, width, height, rx: 3, fill }, g);
      if (width >= 14) {
        const label = text(g, 0, 0, String(kg), "bb-plate__kg");
        label.setAttribute("fill", ink);
        label.setAttribute("transform", `translate(${x + width / 2 + 4} ${MID}) rotate(-90)`);
      }
      return g;
    });
    return { group, nodes };
  }

  function buildBar(): void {
    const svg = document.getElementById("bar-chart");
    if (!(svg instanceof SVGSVGElement)) return;
    drawBar(svg);
    const sideNote = text(svg, 500, 310, "", "bb-side");
    const total = document.querySelector("[data-bar-total]");
    const ratio = document.querySelector("[data-bar-ratio]");
    if (!total || !ratio) return;
    const tabs = [...document.querySelectorAll<HTMLElement>(".lift-tabs [role=tab]")];
    let current: [SVGGElement, SVGGElement] | null = null;

    const load = (key: string): void => {
      const lift = data.lifts[key];
      const plates = platesFor(lift.best);
      const old = current;
      const left = plateGroup(svg, plates, -1);
      const right = plateGroup(svg, plates, 1);
      current = [left.group, right.group];
      sideNote.textContent = `per side: ${plates.map((p) => p[0]).join(" + ")} kg`;
      ratio.textContent = `${(lift.best / data.bodyweight).toFixed(2)} × bodyweight, ${lift.label.toLowerCase()}`;
      if (!kit.motionOk()) {
        old?.forEach((g) => g.remove());
        total.textContent = String(lift.best);
        return;
      }
      if (old) {
        gsap.to(old[0].children, { x: -420, autoAlpha: 0, duration: 0.35, stagger: { each: 0.03, from: "end" }, ease: "power2.in", onComplete: () => old[0].remove() });
        gsap.to(old[1].children, { x: 420, autoAlpha: 0, duration: 0.35, stagger: { each: 0.03, from: "end" }, ease: "power2.in", onComplete: () => old[1].remove() });
      }
      const delay = old ? 0.3 : 0;
      gsap.from(left.nodes, { x: -420, autoAlpha: 0, duration: 0.55, stagger: 0.07, ease: "power3.out", delay });
      gsap.from(right.nodes, { x: 420, autoAlpha: 0, duration: 0.55, stagger: 0.07, ease: "power3.out", delay });
      const counter = { v: Number(total.textContent) || 0 };
      gsap.to(counter, { v: lift.best, duration: 0.8, delay, ease: "power2.out",
        onUpdate: () => { total.textContent = String(Math.round(counter.v * 2) / 2); } });
    };

    function select(tab: HTMLElement, focus: boolean): void {
      tabs.forEach((other) => {
        const on = other === tab;
        other.setAttribute("aria-selected", String(on));
        other.tabIndex = on ? 0 : -1;
      });
      if (focus) tab.focus();
      load(tab.dataset.lift ?? "");
    }

    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => { if (tab.getAttribute("aria-selected") !== "true") select(tab, false); });
      tab.addEventListener("keydown", (event) => {
        const step = ARROW_STEPS[event.key];
        if (!step) return;
        event.preventDefault();
        select(tabs[(i + step + tabs.length) % tabs.length], true);
      });
    });
    const first = () => load(tabs.find((tab) => tab.getAttribute("aria-selected") === "true")?.dataset.lift ?? "");
    if (!kit.motionOk()) { first(); return; }
    // the plates go on when the bar comes into view
    ScrollTrigger.create({ trigger: svg, start: "top 75%", once: true, onEnter: first });
  }

  // ------------------------------------------------------------------ small multiples
  function buildMultiples(): void {
    const grid = document.getElementById("lift-multiples");
    if (!grid) return;
    const X0 = 34, X1 = 236, Y0 = 118, Y1 = 14, MIN = 40, MAX = 200;
    const x = (i: number) => X0 + (i / 11) * (X1 - X0);
    const y = (kg: number) => Y0 - ((kg - MIN) / (MAX - MIN)) * (Y0 - Y1);
    Object.values(data.lifts).forEach((lift) => {
      const figure = document.createElement("figure");
      figure.className = "lift-mini";
      const title = document.createElement("figcaption");
      title.textContent = lift.label;
      const svg = el("svg", { viewBox: "0 0 260 150", role: "img", "aria-label": `${lift.label}: ${lift.series[0]} kg in January, ${lift.best} kg now` });
      figure.append(title, svg);
      grid.append(figure);

      const g = el("g", { class: "rc-grid" }, svg);
      [50, 100, 150, 200].forEach((kg) => {
        el("line", { x1: X0, x2: X1, y1: y(kg), y2: y(kg) }, g);
        text(g, X0 - 6, y(kg) + 4, String(kg), "rc-axis rc-axis--y lm-axis");
      });
      text(svg, X0, 140, "Jan", "rc-axis lm-axis");
      text(svg, X1, 140, "Dec", "rc-axis lm-axis");
      const d = lift.series.map((kg, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(kg).toFixed(1)}`).join(" ");
      el("path", { class: "lm-area", d: `${d} L${X1} ${Y0} L${X0} ${Y0} Z` }, svg);
      el("path", { class: "lm-line", d }, svg);
      el("circle", { class: "lm-end", cx: x(11), cy: y(lift.best), r: 4 }, svg);
      const readout = text(svg, X1, y(lift.best) - 12, `${lift.best} kg`, "lm-label");
      const cross = el("line", { class: "lm-cross", x1: 0, x2: 0, y1: Y1, y2: Y0, visibility: "hidden" }, svg);
      const dot = el("circle", { class: "lm-dot", r: 4, cx: 0, cy: 0, visibility: "hidden" }, svg);
      lift.series.forEach((kg, i) => {
        const hit = el("rect", { class: "sc-hit", x: x(i) - 9, y: Y1, width: 18, height: Y0 - Y1 }, svg);
        hit.addEventListener("pointerenter", () => {
          cross.setAttribute("x1", String(x(i))); cross.setAttribute("x2", String(x(i))); cross.setAttribute("visibility", "visible");
          dot.setAttribute("cx", String(x(i))); dot.setAttribute("cy", String(y(kg))); dot.setAttribute("visibility", "visible");
          readout.textContent = `${data.months[i]}, ${kg} kg`;
          readout.setAttribute("x", String(Math.min(Math.max(x(i), 80), X1)));
          readout.setAttribute("y", String(y(kg) - 12));
        });
      });
      svg.addEventListener("pointerleave", () => {
        cross.setAttribute("visibility", "hidden");
        dot.setAttribute("visibility", "hidden");
        readout.textContent = `${lift.best} kg`;
        readout.setAttribute("x", String(X1));
        readout.setAttribute("y", String(y(lift.best) - 12));
      });
    });
  }

  function animate(): void {
    if (!kit.motionOk()) return;
    document.querySelectorAll<SVGPathElement>(".lm-line").forEach((path) => {
      const length = Math.ceil(path.getTotalLength()) + 2;
      gsap.fromTo(path, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0, duration: 1.2, ease: "power2.inOut",
        scrollTrigger: { trigger: "#lift-multiples", start: "top 80%", once: true } });
    });
    gsap.from(".gitlog li", { autoAlpha: 0, x: -12, duration: 0.4, stagger: 0.07, ease: "power2.out",
      scrollTrigger: { trigger: ".gitlog", start: "top 85%", once: true } });
  }

  buildBar();
  buildMultiples();
  document.fonts.ready.then(animate);
})();
