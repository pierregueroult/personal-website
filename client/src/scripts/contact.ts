import { EMAIL } from "../data/site";
import "./site";
import { gsap } from "./gsap";

type Field = HTMLInputElement | HTMLTextAreaElement;

interface Check {
  input: Field;
  error: string;
  ok: (value: string, el: Field) => boolean;
}

// Contact: the change-request form. It validates, stamps a reference, then hands the text to the
// visitor's mail app through a mailto link. Nothing is sent or stored by the page itself.
(() => {
  const form = document.getElementById("cr-form");
  if (!(form instanceof HTMLFormElement)) return;
  const MAX = 1500;
  const motionOk = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const refOut = form.querySelector("[data-cr-ref]");
  const stampRef = form.querySelector("[data-cr-stamp-ref]");
  const context = form.elements.namedItem("context");
  const name = form.elements.namedItem("name");
  const email = form.elements.namedItem("email");
  const counter = form.querySelector("[data-cr-count]");
  const done = form.querySelector("[data-cr-done]");
  if (!refOut || !stampRef || !counter || !done) return;
  if (!(context instanceof HTMLTextAreaElement) || !(name instanceof HTMLInputElement) || !(email instanceof HTMLInputElement)) return;

  // a reference that looks like a ticket number: year and day of year, plus a short random suffix
  const now = new Date();
  const day = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000);
  const ref = `CR-${now.getFullYear()}-${String(day).padStart(3, "0")}${Math.floor(Math.random() * 10)}`;
  refOut.textContent = ref;
  stampRef.textContent = ref;

  const updateCount = () => {
    const length = context.value.length;
    counter.textContent = `${length.toLocaleString("en-US")} / ${MAX.toLocaleString("en-US")}`;
    counter.classList.toggle("is-near", length > MAX * 0.9);
  };
  // Arriving from the red pen (scripts/markup.ts): name the page that was marked up. Only a
  // clean site path and a count are taken from the address, and only into an empty field.
  const params = new URLSearchParams(location.search);
  const marked = params.get("markup") ?? "";
  const marks = Number(params.get("marks"));
  if (/^\/[a-z0-9/-]{0,80}$/.test(marked) && Number.isInteger(marks) && marks > 0 && marks <= 200 && !context.value) {
    context.value = `I marked up ${marked} with the red pen (${marks} mark${marks === 1 ? "" : "s"}). What I circled, and why: `;
  }
  // Arriving from a photo's card (scripts/exploration.ts): name the photo, a clean id only.
  const photo = params.get("photo") ?? "";
  if (/^[a-z0-9-]{1,60}$/.test(photo) && !context.value) {
    context.value = `I would like to reuse the photo ${photo} from /off-the-desk/exploration. Where, how and for how long: `;
  }
  context.addEventListener("input", updateCount);
  updateCount();

  // our own messages instead of the browser's bubbles, linked with aria-describedby
  const checks: Check[] = [
    { input: name, error: "cr-name-err", ok: (v) => v.trim().length > 0 },
    { input: email, error: "cr-email-err", ok: (v, el) => v.trim().length > 0 && el.validity.valid },
    { input: context, error: "cr-context-err", ok: (v) => v.trim().length >= 10 },
  ];
  function validate(): Field | null {
    let first: Field | null = null;
    for (const { input, error, ok } of checks) {
      const valid = ok(input.value, input);
      const message = document.getElementById(error);
      if (message) message.hidden = valid;
      input.setAttribute("aria-invalid", String(!valid));
      const described = new Set((input.getAttribute("aria-describedby") || "").split(" ").filter(Boolean));
      if (valid) described.delete(error); else described.add(error);
      if (described.size) input.setAttribute("aria-describedby", [...described].join(" "));
      else input.removeAttribute("aria-describedby");
      if (!valid && !first) first = input;
    }
    return first;
  }
  checks.forEach(({ input }) => input.addEventListener("blur", () => { if (input.getAttribute("aria-invalid")) validate(); }));

  const mailto = (): string => {
    const data = new FormData(form);
    const clean = (key: string, max: number) => String(data.get(key) || "").trim().slice(0, max);
    const subject = `[${ref}] ${clean("type", 40)}, from ${clean("name", 80)}`;
    const body = [
      clean("context", MAX),
      "",
      "---",
      `Reply to: ${clean("email", 120)}`,
      `Needed by: ${clean("when", 40)}`,
      `Ref: ${ref}`,
    ].join("\n");
    return `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const stamp = form.querySelector(".cr-stamp");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const invalid = validate();
    if (invalid) { invalid.focus(); return; }
    form.classList.add("is-stamped");
    done.textContent = `Stamped ${ref}. Your mail app should open with the request ready to send. If it doesn't, write to ${EMAIL}.`;
    if (motionOk()) {
      gsap.fromTo(stamp, { autoAlpha: 0, scale: 2.2, rotate: -22 }, { autoAlpha: 1, scale: 1, rotate: -9, duration: 0.45, ease: "back.out(1.6)" });
    }
    setTimeout(() => { window.location.href = mailto(); }, motionOk() ? 700 : 0);
  });
})();
