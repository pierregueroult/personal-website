import "./site";
import { gsap, ScrollTrigger } from "./gsap";
import { Flip } from "gsap/Flip";

// Notes index: tag and title filters (animated with GSAP Flip when available) and a figure preview on hover.
(() => {
  const entries = [...document.querySelectorAll<HTMLElement>(".entry")];
  if (!entries.length) return;

  const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (motion) gsap.registerPlugin(Flip);

  const years = [...document.querySelectorAll<HTMLElement>(".year")];
  const tagButtons = [...document.querySelectorAll<HTMLElement>("[data-tag]")];
  const search = document.querySelector<HTMLInputElement>("[data-filter]");
  const status = document.querySelector(".filters__status");
  const none = document.querySelector<HTMLElement>(".none");
  const pen = document.querySelector<HTMLElement>(".filters__pen");
  if (!search || !status || !none) return;
  let tag = new URLSearchParams(location.search).get("tag") || "all";
  if (!tagButtons.some((b) => b.dataset.tag === tag)) tag = "all";

  // ---------------------------------------------------------------- filter
  function matches(entry: HTMLElement, query: string): boolean {
    const tags = (entry.dataset.tags ?? "").split(" ");
    const title = (entry.querySelector(".entry__title")?.textContent ?? "").toLowerCase();
    return (tag === "all" || tags.includes(tag)) && (!query || title.includes(query));
  }

  function movePen(animate: boolean): void {
    const button = tagButtons.find((b) => b.dataset.tag === tag);
    if (!button || !pen) return;
    const x = button.offsetLeft;
    const width = button.offsetWidth;
    if (motion && animate) gsap.to(pen, { x, width, duration: 0.5, ease: "power3.inOut" });
    else Object.assign(pen.style, { transform: `translateX(${x}px)`, width: `${width}px` });
  }

  const apply = (animate = true): void => {
    document.getElementById("preview")?.classList.remove("is-on");
    const query = search.value.trim().toLowerCase();
    const state = motion && animate ? Flip.getState([...entries, ...years]) : null;

    let shown = 0;
    entries.forEach((entry) => {
      const visible = matches(entry, query);
      entry.hidden = !visible;
      if (visible) shown += 1;
    });
    years.forEach((year) => { year.hidden = !year.querySelector(".entry:not([hidden])"); });
    none.hidden = shown > 0;
    tagButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tag === tag)));
    status.textContent = tag === "all" && !query ? "" : `${shown} of ${entries.length} notes`;

    const url = new URL(location.href);
    if (tag === "all") url.searchParams.delete("tag"); else url.searchParams.set("tag", tag);
    history.replaceState(null, "", url);

    movePen(animate);
    if (!state) return;
    Flip.from(state, {
      targets: [...entries, ...years],
      duration: 0.55,
      ease: "power3.inOut",
      absolute: true,
      nested: true,
      prune: true,
      onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.4, delay: 0.15, stagger: 0.03 }),
      onLeave: (els) => gsap.to(els, { autoAlpha: 0, duration: 0.25 }),
      onComplete: () => ScrollTrigger.refresh(),
    });
  };

  tagButtons.forEach((button) => button.addEventListener("click", () => {
    tag = button.dataset.tag ?? "all";
    apply();
  }));
  let typing = 0;
  search.addEventListener("input", () => {
    clearTimeout(typing);
    typing = window.setTimeout(() => apply(), 120);
  });
  document.querySelector("[data-reset]")?.addEventListener("click", () => {
    tag = "all";
    search.value = "";
    apply();
  });

  // a note linked by hash (from the palette or the series card) gets a pen flash
  const flashHash = (): void => {
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (!target || !target.classList.contains("entry")) return;
    if (target.hidden) { tag = "all"; search.value = ""; apply(false); }
    target.classList.remove("is-flash");
    void target.offsetWidth;
    target.classList.add("is-flash");
  };
  window.addEventListener("hashchange", flashHash);

  // ---------------------------------------------------------------- preview
  const FIGURES: Record<string, string> = {
    state: '<rect x="14" y="40" width="58" height="30"/><rect x="128" y="12" width="58" height="30"/><rect x="128" y="70" width="58" height="30"/><path d="M72 50 C 96 40, 104 30, 128 27"/><path d="M72 60 C 96 70, 104 80, 128 85"/><path class="hot" d="M30 70 C 24 96, 60 96, 52 72"/>',
    seq: '<path class="dash" d="M30 8 V108 M100 8 V108 M170 8 V108"/><path d="M30 24 H100"/><path d="M100 42 H170"/><path d="M170 60 H100"/><path class="hot" d="M100 78 H30"/><path d="M30 96 H100"/>',
    queue: '<rect x="12" y="44" width="26" height="26"/><rect x="44" y="44" width="26" height="26"/><rect class="hot" x="76" y="44" width="26" height="26"/><rect x="108" y="44" width="26" height="26"/><path d="M140 57 H186"/><path d="M186 57 l-8 -5 v10z"/><path class="dash" d="M89 40 V16 H160"/>',
    graph: '<circle cx="100" cy="16" r="8"/><circle cx="50" cy="58" r="8"/><circle cx="150" cy="58" r="8"/><circle class="hot" cx="30" cy="100" r="8"/><circle cx="76" cy="100" r="8"/><circle cx="150" cy="100" r="8"/><path d="M95 22 L56 52 M105 22 L144 52 M46 65 L34 93 M55 65 L72 93 M150 66 V92"/>',
    bars: '<path d="M14 104 H190"/><rect x="24" y="30" width="22" height="74"/><rect x="58" y="54" width="22" height="50"/><rect class="hot" x="92" y="14" width="22" height="90"/><rect x="126" y="70" width="22" height="34"/><rect x="160" y="84" width="22" height="20"/>',
  };
  const preview = document.getElementById("preview");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!preview || !finePointer) { flashHash(); apply(false); return; }

  const fig = preview.querySelector(".preview__fig");
  const ref = preview.querySelector(".preview__ref");
  const place = motion
    ? { x: gsap.quickTo(preview, "x", { duration: 0.45, ease: "power3" }), y: gsap.quickTo(preview, "y", { duration: 0.45, ease: "power3" }) }
    : { x: (v: number) => { preview.style.setProperty("--x", `${v}px`); }, y: (v: number) => { preview.style.setProperty("--y", `${v}px`); } };

  // on wide screens the figure sits in the year column, so it never hides the title being read
  const yearColumn = document.querySelector(".year__num");
  const wide = window.matchMedia("(min-width: 900px)");
  window.addEventListener("pointermove", (event) => {
    place.x(wide.matches && yearColumn ? yearColumn.getBoundingClientRect().left : event.clientX + 24);
    place.y(event.clientY - 70);
  }, { passive: true });

  entries.forEach((entry, i) => {
    const link = entry.querySelector("a");
    if (!link) return;
    link.addEventListener("pointerenter", () => {
      if (!fig || !ref) return;
      fig.innerHTML = `<svg viewBox="0 0 200 116">${FIGURES[entry.dataset.preview ?? ""] || FIGURES.bars}</svg>`;
      ref.textContent = `fig. ${String(i + 1).padStart(2, "0")}, ${entry.querySelector(".entry__tags")?.textContent}`;
      preview.classList.add("is-on");
      if (motion) {
        gsap.fromTo(fig.querySelectorAll("path, rect, circle"), { strokeDashoffset: 300 }, { strokeDashoffset: 0, duration: 0.7, stagger: 0.04, ease: "power2.out" });
        gsap.to(preview, { rotation: (i % 2 ? 2 : -2), duration: 0.4, ease: "power2.out" });
      }
    });
    link.addEventListener("pointerleave", () => preview.classList.remove("is-on"));
  });

  flashHash();
  apply(false);
})();
