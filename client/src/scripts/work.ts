import "./site";
import { gsap } from "./gsap";
import { Flip } from "gsap/Flip";

// Work index: drawers that slide out of the plan chest, and a technology filter.
(() => {
  const drawers = [...document.querySelectorAll<HTMLDetailsElement>(".flat")];
  if (!drawers.length) return;
  const motionOk = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ------------------------------------------------------------------ drawers
  function slide(drawer: HTMLDetailsElement, open: boolean): void {
    const sheet = drawer.querySelector<HTMLElement>(".flat__sheet");
    if (!sheet) return;
    const inner = sheet.querySelectorAll(".flat__inner > *");
    gsap.killTweensOf([sheet, ...inner]);
    if (open) {
      drawer.open = true;
      drawer.classList.add("is-out");
      gsap.fromTo(sheet, { height: 0 }, { height: "auto", duration: 0.55, ease: "power3.out", clearProps: "height" });
      gsap.fromTo(inner, { autoAlpha: 0, y: -10 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.05, delay: 0.12, ease: "power2.out" });
      gsap.fromTo(sheet.querySelectorAll(".dim__bar"),
        { clipPath: "inset(-20px 100% -20px -20px)" },
        { clipPath: "inset(-20px -240px -20px -20px)", duration: 1, delay: 0.25, stagger: 0.2, ease: "power3.inOut" });
    } else {
      drawer.classList.remove("is-out");
      gsap.to(sheet, { height: 0, duration: 0.35, ease: "power2.in", onComplete: () => { drawer.open = false; gsap.set(sheet, { clearProps: "height" }); } });
    }
  }

  drawers.forEach((drawer) => {
    drawer.querySelector("summary")?.addEventListener("click", (event) => {
      if (!motionOk()) return; // native details: instant and fully accessible
      event.preventDefault();
      slide(drawer, !drawer.classList.contains("is-out"));
    });
    // keep the state class in step when the browser toggles it (find-in-page, no motion)
    drawer.addEventListener("toggle", () => { if (drawer.open) drawer.classList.add("is-out"); else if (!motionOk()) drawer.classList.remove("is-out"); });
  });

  // a link like work#qu1et opens that drawer
  function openFromHash(): void {
    const target = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
    if (!(target instanceof HTMLDetailsElement) || !target.classList.contains("flat")) return;
    target.open = true;
    target.classList.add("is-out");
  }
  openFromHash();
  window.addEventListener("hashchange", openFromHash);

  // ------------------------------------------------------------------ filter
  const buttons = [...document.querySelectorAll<HTMLElement>("[data-filter]")];
  const shown = document.querySelector("[data-shown]");
  const chest = document.querySelector<HTMLElement>(".chest");
  function applyFilter(tag: string | undefined): void {
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.filter === tag)));
    const animate = motionOk();
    // the chest's height follows the drawers instead of jumping in one frame
    const from = chest?.getBoundingClientRect().height ?? 0;
    if (chest) gsap.killTweensOf(chest);
    const state = animate ? Flip.getState(drawers) : null;
    let count = 0;
    drawers.forEach((drawer) => {
      const match = tag === "all" || (tag !== undefined && (drawer.dataset.tags ?? "").split(" ").includes(tag));
      drawer.hidden = !match;
      if (match) count += 1;
    });
    if (shown) shown.textContent = String(count);
    if (!state) return;
    if (chest) {
      gsap.set(chest, { clearProps: "height,overflow" });
      const to = chest.getBoundingClientRect().height;
      gsap.fromTo(chest, { height: from, overflow: "hidden" }, { height: to, duration: 0.5, ease: "power2.inOut", clearProps: "height,overflow" });
    }
    Flip.from(state, {
      duration: 0.5, ease: "power2.inOut", absolute: true, clearProps: "transform",
      onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, x: -24 }, { autoAlpha: 1, x: 0, duration: 0.4, clearProps: "transform,opacity,visibility" }),
      onLeave: (els) => gsap.to(els, { autoAlpha: 0, x: 24, duration: 0.3 }),
    });
  }
  buttons.forEach((button) => button.addEventListener("click", () => applyFilter(button.dataset.filter)));

  // ------------------------------------------------------------------ entrance
  document.fonts.ready.then(() => {
    if (!motionOk()) return;
    gsap.registerPlugin(Flip);
    // the CSS transition on transform would drag behind the tween, and the inline transform would
    // override the "pulled out" class afterwards: switch it off, then clear everything GSAP set
    drawers.forEach((drawer) => { drawer.style.transition = "none"; });
    gsap.from(drawers, {
      autoAlpha: 0, x: -40, duration: 0.6, stagger: 0.07, ease: "power3.out", delay: 0.3,
      clearProps: "transform,opacity,visibility",
      onComplete: () => drawers.forEach((drawer) => { drawer.style.transition = ""; }),
    });
  });
})();
