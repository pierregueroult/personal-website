import "./site";
import { gsap } from "./gsap";

type Grade = [level: string, label: string];

interface Kind {
  key: string;
  label: string;
  test: (entry: PerformanceResourceTiming) => boolean;
}

interface WeightRow {
  label: string;
  bytes: number;
  files: number;
  hidden: number;
}

// Colophon: contrast ratios read from the live stylesheet, and the weight of this page from Resource Timing.
(() => {
  const root = getComputedStyle(document.documentElement);
  const token = (name: string): string => root.getPropertyValue(name).trim();

  // ------------------------------------------------------------------ contrast (WCAG 2.2)
  const channel = (value: number): number => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (hex: string): number => {
    const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
    return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
  };
  const contrast = (a: string, b: string): number => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const grade = (ratio: number): Grade => {
    if (ratio >= 7) return ["aaa", "AAA, any text"];
    if (ratio >= 4.5) return ["aa", "AA, any text"];
    if (ratio >= 3) return ["large", "AA large text and graphics"];
    return ["deco", "decoration only"];
  };

  function buildSwatches(): void {
    const mat = token("--mat");
    document.querySelectorAll<HTMLElement>(".swatches [data-token]").forEach((item) => {
      const name = item.dataset.token ?? "";
      const hex = token(name);
      if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
      const ratio = contrast(hex, mat);
      const [level, label] = grade(ratio);
      const chip = document.createElement("span");
      chip.className = "swatch__chip";
      chip.style.background = hex;
      const body = document.createElement("span");
      body.className = "swatch__body";
      const title = document.createElement("span");
      title.className = "swatch__name";
      title.textContent = `${name}  ${hex}`;
      const role = document.createElement("span");
      role.className = "swatch__role";
      role.textContent = item.dataset.role ?? "";
      body.append(title, role);
      const score = document.createElement("span");
      score.className = `swatch__score status status--${level}`;
      const icon = document.createElement("span");
      icon.className = "status__icon";
      icon.setAttribute("aria-hidden", "true");
      score.append(icon, document.createTextNode(name === "--mat" ? "the reference" : `${ratio.toFixed(2)}:1, ${label}`));
      item.replaceChildren(chip, body, score);
    });
  }

  // ------------------------------------------------------------------ weight
  const KINDS: Kind[] = [
    { key: "html", label: "HTML and its inline CSS", test: (e) => e.initiatorType === "navigation" },
    { key: "css", label: "CSS", test: (e) => /\.css(\?|$)/.test(e.name) },
    { key: "fonts", label: "fonts", test: (e) => /\.woff2?(\?|$)/.test(e.name) },
    { key: "gsap", label: "GSAP", test: (e) => /\/gsap\.[\w-]+\.js(\?|$)/.test(e.name) },
    { key: "js", label: "own scripts", test: (e) => /\.js(\?|$)/.test(e.name) },
    { key: "img", label: "images", test: (e) => /\.(svg|png|jpe?g|webp|avif)(\?|$)/.test(e.name) },
  ];
  const kb = (bytes: number): string => `${(bytes / 1024).toFixed(1)} KB`;

  function measureWeight(): void {
    const box = document.querySelector<HTMLElement>(".weight");
    if (!box || !window.performance?.getEntriesByType) return;
    const body = box.querySelector("[data-weight-rows]");
    const totalOut = box.querySelector("[data-weight-total]");
    const note = box.querySelector("[data-weight-note]");
    const fill = box.querySelector<HTMLElement>("[data-weight-fill]");
    if (!body || !totalOut || !note || !fill) return;
    // "navigation" entries are PerformanceNavigationTiming, a subtype of PerformanceResourceTiming,
    // and "resource" entries are PerformanceResourceTiming: the lib types both lists as PerformanceEntry
    const entries = [...performance.getEntriesByType("navigation"), ...performance.getEntriesByType("resource")] as PerformanceResourceTiming[];
    const totals = new Map<string, WeightRow>(KINDS.map((kind) => [kind.key, { label: kind.label, bytes: 0, files: 0, hidden: 0 }]));
    entries.forEach((entry) => {
      const kind = KINDS.find((k) => k.test(entry));
      if (!kind) return;
      const row = totals.get(kind.key);
      if (!row) return;
      // transferSize is 0 from the cache; encodedBodySize still tells the compressed size
      const bytes = entry.transferSize || entry.encodedBodySize || 0;
      row.files += 1;
      row.bytes += bytes;
      if (!bytes) row.hidden += 1;
    });
    const rows = [...totals.values()].filter((row) => row.files);
    const total = rows.reduce((sum, row) => sum + row.bytes, 0);
    const budget = Number(box.dataset.budget) * 1024;

    body.replaceChildren(...rows.sort((a, b) => b.bytes - a.bytes).map((row) => {
      const tr = document.createElement("tr");
      const share = total ? Math.round((row.bytes / total) * 100) : 0;
      [row.label, String(row.files), row.hidden === row.files ? "not exposed" : kb(row.bytes), `${share} %`].forEach((value) => {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      });
      return tr;
    }));
    totalOut.textContent = kb(total);
    const under = total <= budget;
    note.textContent = under
      ? `${Math.round((total / budget) * 100)} % of the ${box.dataset.budget} KB budget`
      : `over the ${box.dataset.budget} KB budget`;
    box.classList.toggle("is-over", !under);
    const width = Math.min(total / budget, 1.2) / 1.2;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.fromTo(fill, { scaleX: 0 }, { scaleX: width, duration: 1.2, ease: "power3.inOut", transformOrigin: "0 50%" });
    } else {
      fill.style.transform = `scaleX(${width})`;
    }
  }

  buildSwatches();
  // fonts arrive last, so measure once they are in and the load event is over
  const afterLoad = () => document.fonts.ready.then(() => setTimeout(measureWeight, 300));
  if (document.readyState === "complete") afterLoad(); else window.addEventListener("load", afterLoad, { once: true });
})();
