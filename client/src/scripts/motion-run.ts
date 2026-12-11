import { gsap, ScrollTrigger, SplitText } from "./gsap";
import { drawMark } from "./app";

// The motion layer itself, fetched by motion.ts only for visitors who accept motion. The hero
// stays as it is until GSAP is here; only then is it hidden for its intro.
export function startMotion(): void {
  const root = document.documentElement;
  root.classList.add("has-motion");
  // if anything below fails, never leave the hero hidden
  const failsafe = setTimeout(() => root.classList.remove("has-motion"), 4000);

  const drawHeroMarks = () => {
    document.querySelectorAll(".hero .draw").forEach((mark, i) => {
      setTimeout(() => drawMark(mark), i * 260);
    });
  };

  function heroIntro() {
    clearTimeout(failsafe);
    if (!document.querySelector(".hero")) return;
    // the failsafe already showed the hero (slow network): never hide it again to replay the intro
    if (!root.classList.contains("has-motion")) { drawHeroMarks(); return; }
    const parts = [".hero .hl", ".hero__status", ".spec > div", ".hero__lede"];
    gsap.timeline({ defaults: { ease: "power3.out" }, onComplete: drawHeroMarks })
      .set(parts, { visibility: "visible" })
      .from(".hero__status", { y: 12, autoAlpha: 0, duration: 0.5 })
      .from(".hero .hl", { yPercent: 50, autoAlpha: 0, filter: "blur(10px)", duration: 1.1, stagger: 0.12 }, "-=0.2")
      .from(".spec > div", { x: -16, autoAlpha: 0, duration: 0.5, stagger: 0.06 }, "-=0.6")
      .from(".hero__lede", { y: 16, autoAlpha: 0, duration: 0.6 }, "<0.1");
  }

  function revealHeadings() {
    // a title that just morphed in through a view transition is already in place
    const arrived = root.classList.contains("vt-arrived");
    document.querySelectorAll(".sheet__head h2, .contact__title, .doc__title, .profile__name, .lost__line").forEach((heading) => {
      if (arrived && heading.matches(".doc__title, .profile__name")) return;
      SplitText.create(heading, {
        type: "lines",
        mask: "lines",
        autoSplit: true,
        onSplit: (self) => gsap.from(self.lines, {
          yPercent: 110,
          duration: 0.9,
          stagger: 0.08,
          ease: "power4.out",
          scrollTrigger: { trigger: heading, start: "top 88%", once: true },
        }),
      });
    });
    gsap.utils.toArray<HTMLElement>(".sheet__head p, .doc__dek, .doc__meta > div").forEach((el, i) => {
      gsap.from(el, { y: 14, autoAlpha: 0, duration: 0.6, delay: (i % 5) * 0.05, scrollTrigger: { trigger: el, start: "top 90%", once: true } });
    });
  }

  function pinMethod() {
    const flow = document.querySelector(".flow");
    if (!flow) return;
    const steps = flow.querySelectorAll("li");
    const mm = gsap.matchMedia();
    mm.add("(min-width: 900px) and (min-height: 700px)", () => {
      gsap.set(steps, { autoAlpha: 0.22 });
      const tl = gsap.timeline({
        scrollTrigger: { trigger: "#method", start: "top top", end: "+=1000", pin: true, scrub: 0.6 },
      });
      tl.to(".flow__progress", { scaleX: 1, ease: "none", duration: steps.length });
      steps.forEach((step, i) => tl.to(step, { autoAlpha: 1, duration: 0.3 }, i + 0.05));
    });
    mm.add("(max-width: 899px), (max-height: 699px)", () => {
      gsap.from(steps, { autoAlpha: 0, y: 16, stagger: 0.1, scrollTrigger: { trigger: flow, start: "top 80%", once: true } });
    });
  }

  function measureBars() {
    document.querySelectorAll(".dim").forEach((dim) => {
      gsap.fromTo(dim.querySelectorAll(".dim__bar"),
        { clipPath: "inset(-20px 100% -20px -20px)" },
        { clipPath: "inset(-20px -240px -20px -20px)", duration: 1.2, ease: "power3.inOut", stagger: 0.25,
          scrollTrigger: { trigger: dim, start: "top 80%", once: true } });
    });
  }

  function countUp() {
    const format = (value: number, el: HTMLElement): string => {
      if (el.dataset.format === "time") {
        const minutes = Math.floor(value);
        const seconds = Math.round((value - minutes) * 60);
        return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
      }
      if (el.dataset.format === "compact") return `${Math.round(value / 1000)}k`;
      return Math.round(value).toLocaleString("en-US") + (el.dataset.suffix || "");
    };
    document.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
      const finalText = el.textContent;
      const counter = { value: el.dataset.format === "time" ? 22 : 0 };
      el.textContent = format(counter.value, el);
      gsap.to(counter, {
        value: parseFloat(el.dataset.count ?? ""),
        duration: 1.6,
        ease: "power2.out",
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
        onUpdate: () => { el.textContent = format(counter.value, el); },
        onComplete: () => { el.textContent = finalText; },
      });
    });
  }

  function heatWave() {
    const cells = document.querySelectorAll("#heat i");
    if (!cells.length) return;
    gsap.from(cells, {
      autoAlpha: 0, scale: 0.3, duration: 0.4, ease: "power2.out",
      stagger: { amount: 1.2, grid: [52, 7], from: "start" },
      scrollTrigger: { trigger: "#heat", start: "top 80%", once: true },
    });
  }

  function drawDiagrams() {
    document.querySelectorAll<SVGSVGElement>(".diagram svg").forEach((svg) => {
      const strokes = svg.querySelectorAll<SVGGeometryElement>(".dg-wire:not(.dg-wire--bad), .pen");
      strokes.forEach((path) => {
        const length = Math.ceil(path.getTotalLength()) + 2;
        gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });
      });
      const tl = gsap.timeline({
        scrollTrigger: { trigger: svg, start: "top 78%", end: "center 42%", scrub: 0.5 },
      });
      const step = (method: "from" | "to", selector: string, vars: gsap.TweenVars, position?: gsap.Position): void => {
        const targets = svg.querySelectorAll(selector);
        if (targets.length) tl[method](targets, vars, position);
      };
      step("from", ".dg-zone", { autoAlpha: 0, duration: 0.3 });
      step("from", ".dg-box", { autoAlpha: 0, y: 12, duration: 0.4, stagger: 0.06 }, "<");
      step("from", ".dg-label", { autoAlpha: 0, duration: 0.3, stagger: 0.04 }, "<0.2");
      step("to", ".dg-wire:not(.dg-wire--bad)", { strokeDashoffset: 0, duration: 0.5, stagger: 0.12, ease: "none" });
      step("from", ".dg-head, .dg-small, .dg-wire--bad", { autoAlpha: 0, duration: 0.3, stagger: 0.04 }, "<0.2");
      step("to", ".pen", { strokeDashoffset: 0, duration: 0.5, stagger: 0.1, ease: "none" });
      step("from", ".dg-note", { autoAlpha: 0, duration: 0.3, stagger: 0.1 }, "<0.2");
    });
  }

  function penSidenotes() {
    gsap.utils.toArray<HTMLElement>(".sidenote span").forEach((note) => {
      gsap.from(note, { autoAlpha: 0, x: 14, rotation: -6, duration: 0.7, ease: "back.out(1.6)",
        scrollTrigger: { trigger: note, start: "top 80%", once: true } });
    });
  }

  function readingProgress() {
    if (!document.getElementById("progress")) return;
    gsap.to("#progress", {
      scaleX: 1, ease: "none",
      scrollTrigger: { trigger: "main", start: "top top", end: "bottom bottom", scrub: 0.3 },
    });
  }

  function cursorTag() {
    const tag = document.getElementById("cursor-tag");
    if (!tag || window.matchMedia("(hover: none)").matches) return;
    gsap.set(tag, { x: -200, y: -200, scale: 0.8 });
    const xTo = gsap.quickTo(tag, "x", { duration: 0.35, ease: "power3" });
    const yTo = gsap.quickTo(tag, "y", { duration: 0.35, ease: "power3" });
    window.addEventListener("pointermove", (event) => { xTo(event.clientX + 16); yTo(event.clientY + 18); }, { passive: true });
    document.querySelectorAll<HTMLElement>("[data-cursor]").forEach((el) => {
      el.addEventListener("pointerenter", () => {
        tag.textContent = el.dataset.cursor ?? "";
        gsap.to(tag, { autoAlpha: 1, scale: 1, duration: 0.25, ease: "power2.out", overwrite: "auto" });
      });
      el.addEventListener("pointerleave", () => {
        gsap.to(tag, { autoAlpha: 0, scale: 0.8, duration: 0.2, overwrite: "auto" });
      });
    });
  }

  // ---------------------------------------------------------------- about
  function drawStroke(path: SVGGeometryElement, vars: gsap.TweenVars = {}): gsap.core.Tween {
    const length = Math.ceil(path.getTotalLength()) + 2;
    return gsap.fromTo(path, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0, ease: "power2.inOut", ...vars });
  }

  function profileIntro() {
    if (!document.querySelector(".profile")) return;
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.from(".profile__banner", { clipPath: "inset(0 100% 0 0)", duration: 1, ease: "power3.inOut" })
      .from(".profile__dim", { scaleX: 0, transformOrigin: "50% 50%", duration: 0.8 }, "-=0.4")
      .from(".profile__dimlabel", { autoAlpha: 0, y: 6, duration: 0.4 }, "-=0.3")
      .from(".avatar", { scale: 0.6, autoAlpha: 0, duration: 0.7, ease: "back.out(1.7)" }, 0.5);
    const pen = document.querySelector<SVGGeometryElement>(".avatar .pen");
    if (pen) tl.add(drawStroke(pen, { duration: 1 }), 0.9);
    tl.from(".avatar__note", { autoAlpha: 0, x: -10, duration: 0.5 }, 1.6)
      .from(".profile__id > :not(.profile__name)", { autoAlpha: 0, y: 14, duration: 0.6, stagger: 0.07 }, 0.7)
      .from(".profile__stats > div", { autoAlpha: 0, y: 14, duration: 0.5, stagger: 0.06 }, 1);
  }

  function timelineRail() {
    const list = document.querySelector(".timeline__list");
    if (!list) return;
    const rail = document.createElement("span");
    rail.className = "timeline__rail";
    rail.setAttribute("aria-hidden", "true");
    list.prepend(rail);
    gsap.fromTo(rail, { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: { trigger: list, start: "top 60%", end: "bottom 60%", scrub: 0.4 } });

    const odometer = document.querySelector(".timeline__odometer");
    // The year the page opens on, before any role is reached: the year it was built.
    const latest = odometer?.textContent ?? undefined;
    const showYear = (year: string | undefined): void => {
      if (!odometer || odometer.textContent === year) return;
      gsap.timeline()
        .to(odometer, { yPercent: -40, autoAlpha: 0, duration: 0.18, ease: "power2.in" })
        .add(() => { odometer.textContent = year ?? ""; })
        .fromTo(odometer, { yPercent: 40 }, { yPercent: 0, autoAlpha: 1, duration: 0.3, ease: "power3.out" });
    };
    const roles = [...list.querySelectorAll<HTMLElement>(".role")];
    roles.forEach((role, i) => {
      gsap.from(role.querySelectorAll(".role__logo, .role__body > *"), {
        autoAlpha: 0, x: 20, duration: 0.6, stagger: 0.05, ease: "power3.out",
        scrollTrigger: { trigger: role, start: "top 82%", once: true },
      });
      ScrollTrigger.create({
        trigger: role, start: "top 60%",
        onEnter: () => { role.classList.add("is-reached"); showYear(role.dataset.year); },
        onLeaveBack: () => { role.classList.remove("is-reached"); showYear(i ? roles[i - 1].dataset.year : latest); },
      });
    });
  }

  function skillBars() {
    const skills = document.querySelectorAll(".skill");
    if (!skills.length) return;
    gsap.fromTo(skills, { "--grow": 0 }, {
      "--grow": 1, duration: 1.1, ease: "power3.inOut", stagger: 0.08,
      scrollTrigger: { trigger: ".skills", start: "top 80%", once: true },
    });
  }

  function tiltQuotes() {
    const cards = document.querySelectorAll<HTMLElement>("[data-tilt]");
    if (!cards.length) return;
    gsap.from(cards, { autoAlpha: 0, y: 30, rotation: (i) => (i ? 2 : -2), duration: 0.8, stagger: 0.12, ease: "power3.out",
      scrollTrigger: { trigger: cards[0].parentElement, start: "top 80%", once: true } });
    if (window.matchMedia("(hover: none)").matches) return;
    cards.forEach((card) => {
      const rx = gsap.quickTo(card, "rotationX", { duration: 0.5, ease: "power3" });
      const ry = gsap.quickTo(card, "rotationY", { duration: 0.5, ease: "power3" });
      card.addEventListener("pointermove", (event) => {
        const box = card.getBoundingClientRect();
        ry(((event.clientX - box.left) / box.width - 0.5) * 8);
        rx(-((event.clientY - box.top) / box.height - 0.5) * 8);
      });
      card.addEventListener("pointerleave", () => { rx(0); ry(0); });
    });
  }

  // ---------------------------------------------------------------- notes index
  function notesIndex() {
    if (!document.querySelector(".years")) return;
    const brace = document.querySelector<SVGGeometryElement>(".series__brace .pen");
    if (brace) drawStroke(brace, { duration: 1.1, delay: 0.4 });
    gsap.from(".series__label, .series__list li, .series__note", { autoAlpha: 0, x: -12, duration: 0.5, stagger: 0.08, delay: 0.6 });
    gsap.set(".entry", { autoAlpha: 0, y: 18 });
    ScrollTrigger.batch(".entry", {
      start: "top 92%",
      once: true,
      onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.55, stagger: 0.05, ease: "power3.out" }),
    });
    gsap.utils.toArray<HTMLElement>(".year__num").forEach((num) => {
      gsap.from(num, { autoAlpha: 0, x: -24, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: num, start: "top 90%", once: true } });
    });
  }

  // ---------------------------------------------------------------- 404
  function lostSheet() {
    const sheet = document.querySelector(".lost__sheet");
    if (!sheet) return;
    const code = SplitText.create(".lost__code", { type: "chars" });
    gsap.timeline({ defaults: { ease: "power3.out" } })
      .from(".lost__frame", { scale: 0.92, autoAlpha: 0, duration: 0.9 })
      .from(code.chars, { yPercent: -120, rotation: (i) => [-14, 9, -6][i % 3], autoAlpha: 0, duration: 0.9, stagger: 0.12, ease: "bounce.out" }, "-=0.4")
      .from(".lost__ref, .lost__text, .lost__actions", { autoAlpha: 0, y: 14, duration: 0.5, stagger: 0.08 }, "-=0.5");
    if (window.matchMedia("(hover: none)").matches) return;
    const x = gsap.quickTo(".lost__code", "x", { duration: 0.8, ease: "power3" });
    const y = gsap.quickTo(".lost__code", "y", { duration: 0.8, ease: "power3" });
    window.addEventListener("pointermove", (event) => {
      x((event.clientX / innerWidth - 0.5) * -24);
      y((event.clientY / innerHeight - 0.5) * -16);
    }, { passive: true });
  }

  // ---------------------------------------------------------------- uses
  // the parts are drawn exploded; scrolling takes the assembled desk apart
  function explodeDesk() {
    const figure = document.querySelector("[data-explode]");
    if (!figure) return;
    const parts = [...figure.querySelectorAll<SVGElement>(".iso-part")];
    const balloons = figure.querySelectorAll(".balloon");
    const axes = figure.querySelectorAll(".axis");
    const rows = document.querySelectorAll(".bom-list li");
    const build = (scrollTrigger: ScrollTrigger.Vars) => gsap.timeline({ scrollTrigger })
      .fromTo(parts, { y: 0 }, { y: (i) => Number(parts[i].dataset.lift), duration: 1, ease: "power2.inOut", stagger: 0.04 })
      .fromTo(balloons, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, stagger: 0.05 }, 0.6)
      .fromTo(axes, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.5)
      .fromTo(rows, { autoAlpha: 0.25, x: 12 }, { autoAlpha: 1, x: 0, duration: 0.3, stagger: 0.05 }, 0.6)
      .to(".explode__hint", { autoAlpha: 0, duration: 0.2 }, 0);
    const mm = gsap.matchMedia();
    mm.add("(min-width: 1000px) and (min-height: 700px)", () => {
      build({ trigger: ".explode", start: "top 64px", end: "+=900", pin: true, scrub: 0.6 });
    });
    mm.add("(max-width: 999px), (max-height: 699px)", () => {
      build({ trigger: figure, start: "top 70%", end: "bottom 45%", scrub: 0.6 });
    });
  }

  // ---------------------------------------------------------------- now
  function nowPage() {
    const stamp = document.querySelector(".stamp");
    if (!stamp) return;
    gsap.from(stamp, { scale: 2.4, rotation: -24, autoAlpha: 0, duration: 0.5, delay: 0.7, ease: "power4.in",
      onComplete: () => gsap.fromTo(stamp, { x: -3 }, { x: 0, duration: 0.25, ease: "elastic.out(1.4, 0.3)" }) });
    gsap.from(".now-list > div", { autoAlpha: 0, y: 18, duration: 0.6, stagger: 0.08, ease: "power3.out",
      scrollTrigger: { trigger: ".now-list", start: "top 85%", once: true } });
    gsap.utils.toArray<HTMLElement>(".gauge").forEach((gauge) => {
      gsap.fromTo(gauge, { "--grow": 0 }, { "--grow": 1, duration: 1.4, ease: "power3.inOut", delay: 0.3,
        scrollTrigger: { trigger: gauge, start: "top 90%", once: true } });
    });
    gsap.from(".note--now", { autoAlpha: 0, x: -10, rotation: -4, duration: 0.6, ease: "back.out(1.6)",
      scrollTrigger: { trigger: ".note--now", start: "top 90%", once: true } });
    gsap.from(".diff li", { autoAlpha: 0, x: -14, duration: 0.35, stagger: 0.09, ease: "power2.out",
      scrollTrigger: { trigger: ".diff", start: "top 80%", once: true } });
    gsap.utils.toArray<HTMLElement>(".rev").forEach((rev) => {
      ScrollTrigger.create({ trigger: rev, start: "top 85%", once: true, onEnter: () => rev.classList.add("is-seen") });
    });
  }

  // ---------------------------------------------------------------- print
  // anything still waiting for its scroll reveal must be on the paper
  window.addEventListener("beforeprint", () => {
    ScrollTrigger.getAll().forEach((trigger) => trigger.animation?.progress(1));
    gsap.set(".entry, .role__body > *, .role__logo, .quote", { autoAlpha: 1, x: 0, y: 0, rotation: 0 });
    document.querySelectorAll(".draw").forEach((mark) => mark.classList.add("is-drawn"));
  });

  document.fonts.ready.then(() => {
    heroIntro();
    revealHeadings();
    pinMethod();
    measureBars();
    countUp();
    heatWave();
    drawDiagrams();
    penSidenotes();
    readingProgress();
    cursorTag();
    profileIntro();
    timelineRail();
    skillBars();
    tiltQuotes();
    notesIndex();
    lostSheet();
    explodeDesk();
    nowPage();
    ScrollTrigger.refresh();
  });
}
