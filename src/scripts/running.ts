import "./site";
import { gsap, ScrollTrigger } from "./gsap";
import { chartKit } from "./chart-kit";
import OFF_DESK from "../data/off-the-desk.json";
import type { RunningData } from "../data/off-the-desk";

/** What the scroll-driven race animation needs from the marathon chart. */
interface RaceControl {
  setIndex: (index: number) => void;
  last: number;
}

// Off the desk, chapter 03: the marathon pace trace with live telemetry, and the season chart.
(() => {
  const data: RunningData = OFF_DESK.running;
  const kit = chartKit;
  if (!data || !kit) return;
  const { el, text } = kit;
  const canHover = window.matchMedia("(hover: hover)").matches;
  const SUB3 = 180 / 42.195; // min per km

  const clockTime = (minutes: number): string => {
    const total = Math.round(minutes * 60);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };
  const mmss = (minutes: number): string => {
    const total = Math.round(Math.abs(minutes) * 60);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  };

  // ------------------------------------------------------------------ marathon
  function buildRace(): RaceControl | null {
    const svg = document.getElementById("race-chart");
    if (!(svg instanceof SVGSVGElement)) return null;
    const { points, water } = data.race;
    const X0 = 60, X1 = 960, BASE = 320, TOP = 50, FAST = 3.8, SLOW = 5.0;
    const KM = points[points.length - 1][0];
    const x = (km: number) => X0 + (km / KM) * (X1 - X0);
    const y = (pace: number) => TOP + ((pace - FAST) / (SLOW - FAST)) * (BASE - TOP);
    const line = points.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)} ${y(p[3]).toFixed(1)}`).join(" ");
    const area = `${line} L${X1} ${BASE} L${X0} ${BASE} Z`;

    const raceName = document.querySelector(".race__name");
    const raceDate = document.querySelector(".race__date");
    if (!raceName || !raceDate) return null;
    raceName.textContent = data.race.name;
    raceDate.textContent = `${data.race.date}, 42.195 km, road`;

    const grid = el("g", { class: "rc-grid" }, svg);
    [4.0, 4.5, 5.0].forEach((pace) => {
      el("line", { x1: X0, x2: X1, y1: y(pace), y2: y(pace) }, grid);
      text(grid, X0 - 8, y(pace) + 4, mmss(pace), "rc-axis rc-axis--y");
    });
    text(svg, X0 - 8, TOP - 22, "min/km", "rc-axis rc-axis--y");
    for (let km = 0; km <= 40; km += 5) {
      el("line", { class: "rc-tick", x1: x(km), x2: x(km), y1: BASE, y2: BASE + 6 }, svg);
      text(svg, x(km), BASE + 24, km ? `${km}` : "km 0", "rc-axis");
    }
    water.forEach((km) => el("line", { class: "rc-aid", x1: x(km), x2: x(km), y1: TOP - 10, y2: BASE }, svg));
    text(svg, x(water[0]), TOP - 16, "water, every 5 km", "rc-aid-label");

    el("path", { class: "rc-area", d: area }, svg);
    const clip = el("clipPath", { id: "rc-done" }, el("defs", {}, svg));
    const clipRect = el("rect", { x: 0, y: 0, width: X0, height: 400 }, clip);
    el("path", { class: "rc-area rc-area--done", d: area, "clip-path": "url(#rc-done)" }, svg);
    el("line", { class: "rc-target", x1: X0, x2: X1, y1: y(SUB3), y2: y(SUB3) }, svg);
    const sub3 = text(svg, X0 + 10, y(SUB3) + 20, "sub-3 pace, 4:15.9", "rc-target__t");
    sub3.setAttribute("text-anchor", "start");
    el("path", { class: "rc-line", d: line }, svg);
    el("path", { class: "rc-line rc-line--done", d: line, "clip-path": "url(#rc-done)" }, svg);
    el("line", { class: "rc-base", x1: X0, x2: X1, y1: BASE, y2: BASE }, svg);

    // pen notes, placed from the data
    const at = (km: number) => points[Math.round(km / 0.2)];
    const notes = el("g", { class: "rc-notes" }, svg);
    const fast = at(2.4);
    el("path", { class: "pen", d: `M${x(2.4) + 70} ${y(fast[3]) - 34} C ${x(2.4) + 40} ${y(fast[3]) - 36}, ${x(2.4) + 12} ${y(fast[3]) - 26}, ${x(2.4) + 2} ${y(fast[3]) - 8}` }, notes);
    text(notes, x(2.4) + 76, y(fast[3]) - 30, "too fast, felt easy", "dg-note");
    const wall = points.slice(160, 190).reduce((worst, p) => (p[3] > worst[3] ? p : worst));
    el("path", { class: "pen", d: `M${x(wall[0]) - 80} ${y(wall[3]) + 30} C ${x(wall[0]) - 50} ${y(wall[3]) + 34}, ${x(wall[0]) - 16} ${y(wall[3]) + 24}, ${x(wall[0]) - 4} ${y(wall[3]) + 8}` }, notes);
    text(notes, x(wall[0]) - 86, y(wall[3]) + 36, "the wall, km 35", "dg-note rc-note-end");
    const kick = at(41.4);
    text(notes, x(41.4) - 10, y(kick[3]) - 22, "kick", "dg-note rc-note-end");
    el("path", { class: "rc-flag", d: `M${X1} ${BASE} V${BASE - 46} l18 7 l-18 7` }, notes);
    text(notes, X1 + 24, BASE - 34, clockTime(data.race.time), "rc-finish");

    const runner = el("g", { class: "rc-runner" }, svg);
    const stem = el("line", { class: "rc-runner__stem", x1: 0, x2: 0, y1: 0, y2: BASE }, runner);
    const dot = el("circle", { class: "rc-runner__dot", r: 7, cx: 0, cy: 0 }, runner);

    const readout: Record<string, HTMLElement> = Object.fromEntries([...document.querySelectorAll<HTMLElement>("[data-t]")].map((node) => [String(node.dataset.t), node]));
    const scrub = document.getElementById("race-scrub");
    if (!(scrub instanceof HTMLInputElement)) return null;
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

    const setIndex = (index: number): void => {
      const clamped = Math.max(0, Math.min(points.length - 1, index));
      const i = Math.floor(clamped);
      const t = clamped - i;
      const a = points[i];
      const b = points[Math.min(i + 1, points.length - 1)];
      const km = lerp(a[0], b[0], t);
      const elapsed = lerp(a[2], b[2], t);
      const px = x(km).toFixed(1);
      const py = y(lerp(a[3], b[3], t)).toFixed(1);
      clipRect.setAttribute("width", px);
      dot.setAttribute("cx", px);
      dot.setAttribute("cy", py);
      stem.setAttribute("x1", px);
      stem.setAttribute("x2", px);
      stem.setAttribute("y1", py);
      const gap = elapsed - km * SUB3;
      readout.km.textContent = km.toFixed(1);
      readout.time.textContent = clockTime(elapsed);
      readout.pace.textContent = `${mmss(a[3])} /km`;
      readout.gap.textContent = `${gap > 0 ? "+" : "−"}${mmss(gap)}`;
      readout.gap.classList.toggle("is-behind", gap > 0);
      readout.hr.textContent = `${a[4]} bpm`;
      scrub.value = String(Math.round(clamped));
      scrub.setAttribute("aria-valuetext", `km ${km.toFixed(1)}, ${clockTime(elapsed)} elapsed, ${mmss(a[3])} per km`);
    };

    let scrollIndex = points.length - 1;
    scrub.addEventListener("input", () => { scrollIndex = Number(scrub.value); setIndex(scrollIndex); });
    if (canHover) {
      svg.addEventListener("pointermove", (event) => {
        const ctm = svg.getScreenCTM();
        if (!ctm) return;
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
        setIndex(((point.x - X0) / (X1 - X0)) * KM / 0.2);
      });
      svg.addEventListener("pointerleave", () => setIndex(scrollIndex));
    }
    setIndex(scrollIndex);
    return { setIndex: (index) => { scrollIndex = index; setIndex(index); }, last: points.length - 1 };
  }

  // ------------------------------------------------------------------ season
  function buildSeason(): void {
    const svg = document.getElementById("season-chart");
    const tip = document.getElementById("season-tip");
    if (!(svg instanceof SVGSVGElement) || !tip) return;
    const weeks = data.weeks;
    const X0 = 50, X1 = 970, BASE = 230, TOP = 30, MAX = 100, SLOTS = 52;
    const slot = (X1 - X0) / SLOTS;
    const width = slot - 4;
    const y = (km: number) => BASE - (km / MAX) * (BASE - TOP);
    const figure = svg.closest("figure");

    const grid = el("g", { class: "rc-grid" }, svg);
    [25, 50, 75, 100].forEach((km) => {
      el("line", { x1: X0, x2: X1, y1: y(km), y2: y(km) }, grid);
      text(grid, X0 - 8, y(km) + 4, `${km}`, "rc-axis rc-axis--y");
    });
    text(svg, X0 - 8, TOP - 14, "km", "rc-axis rc-axis--y");
    "JFMAMJJASOND".split("").forEach((month, i) => text(svg, X0 + ((i * 52) / 12 + 0.5) * slot, BASE + 24, month, "rc-axis"));

    const bars = el("g", { class: "sc-bars" }, svg);
    weeks.forEach(([week, km, runs]) => {
      const left = X0 + (week - 1) * slot + 2;
      const top = y(km);
      const r = 3;
      const bar = el("path", {
        class: "sc-bar",
        d: `M${left} ${BASE} V${top + r} Q${left} ${top} ${left + r} ${top} H${left + width - r} Q${left + width} ${top} ${left + width} ${top + r} V${BASE} Z`,
      }, bars);
      const hit = el("rect", { class: "sc-hit", x: left - 2, y: TOP, width: slot, height: BASE - TOP }, svg);
      const show = () => {
        figure?.classList.add("has-hot");
        bars.querySelectorAll(".is-hot").forEach((node) => node.classList.remove("is-hot"));
        bar.classList.add("is-hot");
        kit.showTip(tip, svg, [`week ${week}${week === 41 ? ", race week" : ""}`, `${km} km`, `${runs} runs`], left + width / 2, top);
      };
      hit.addEventListener("pointerenter", show);
      hit.addEventListener("pointerdown", show);
    });
    svg.addEventListener("pointerleave", () => {
      figure?.classList.remove("has-hot");
      bars.querySelectorAll(".is-hot").forEach((node) => node.classList.remove("is-hot"));
      tip.hidden = true;
    });
    for (let week = weeks.length + 1; week <= SLOTS; week += 1) {
      el("rect", { class: "sc-future", x: X0 + (week - 1) * slot + 2, y: BASE - 24, width, height: 24 }, svg);
    }

    const race = weeks.find(([week]) => week === 41);
    const rx = X0 + 40 * slot + 2 + width / 2;
    const notes = el("g", { class: "rc-notes" }, svg);
    if (race) {
      el("path", { class: "pen", d: `M${rx + 60} ${y(race[1]) - 40} C ${rx + 36} ${y(race[1]) - 42}, ${rx + 10} ${y(race[1]) - 32}, ${rx + 2} ${y(race[1]) - 8}` }, notes);
      text(notes, rx + 66, y(race[1]) - 36, "race week", "dg-note");
    }
    const peak = weeks.reduce((best, week) => (week[1] > best[1] ? week : best));
    text(notes, X0 + (peak[0] - 1) * slot - 4, y(peak[1]) - 14, `peak, ${peak[1]} km`, "dg-note rc-note-end");

    const body = document.querySelector("#season-table tbody");
    weeks.forEach(([week, km, runs]) => {
      const row = document.createElement("tr");
      [String(week), `${km} km`, String(runs)].forEach((value) => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      });
      body?.append(row);
    });
  }

  // ------------------------------------------------------------------ motion
  function animate(race: RaceControl | null): void {
    if (!kit.motionOk()) return;
    const mm = gsap.matchMedia();
    if (race) {
      mm.add("(min-width: 1000px) and (min-height: 700px)", () => {
        const proxy = { i: 0 };
        race.setIndex(0);
        gsap.to(proxy, {
          i: race.last, ease: "none",
          scrollTrigger: { trigger: ".race", start: "top 64px", end: "+=1600", pin: true, scrub: 0.6 },
          onUpdate: () => race.setIndex(proxy.i),
        });
        return () => race.setIndex(race.last);
      });
    }
    gsap.from(".sc-bar", { scaleY: 0, transformOrigin: "50% 100%", duration: 0.7, ease: "power3.out", stagger: 0.015,
      scrollTrigger: { trigger: "#season-chart", start: "top 80%", once: true } });
    gsap.utils.toArray<HTMLElement>(".tiles").forEach((tiles) => {
      gsap.from(tiles.children, { autoAlpha: 0, y: 16, duration: 0.6, stagger: 0.07, ease: "power3.out",
        scrollTrigger: { trigger: tiles, start: "top 88%", once: true } });
    });
    gsap.from(".chapter", { autoAlpha: 0, x: -14, duration: 0.5, stagger: 0.08, ease: "power3.out", delay: 0.4 });
    gsap.from(".slo__list li", { autoAlpha: 0, y: 16, duration: 0.5, stagger: 0.08, ease: "power3.out",
      scrollTrigger: { trigger: ".slo__list", start: "top 85%", once: true } });
    gsap.fromTo(".zones__list li", { "--grow": 0 }, { "--grow": 1, duration: 1.1, stagger: 0.08, ease: "power3.inOut",
      scrollTrigger: { trigger: ".zones", start: "top 85%", once: true } });
    gsap.from(".records__table tbody tr", { autoAlpha: 0, x: -12, duration: 0.45, stagger: 0.06, ease: "power2.out",
      scrollTrigger: { trigger: ".records__table", start: "top 85%", once: true } });
    ScrollTrigger.refresh();
  }

  buildSeason();
  const race = buildRace();
  document.fonts.ready.then(() => animate(race));
})();
