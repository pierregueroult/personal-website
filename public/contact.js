// Contact: the change-request form. It validates, stamps a reference, then hands the text to the
// visitor's mail app through a mailto link. Nothing is sent or stored by the page itself.
(() => {
  const form = document.getElementById("cr-form");
  if (!form) return;
  const EMAIL = "hello@noevalmont.dev";
  const MAX = 1500;
  const motionOk = () => Boolean(window.gsap) && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // a reference that looks like a ticket number: year and day of year, plus a short random suffix
  const now = new Date();
  const day = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86_400_000);
  const ref = `CR-${now.getFullYear()}-${String(day).padStart(3, "0")}${Math.floor(Math.random() * 10)}`;
  form.querySelector("[data-cr-ref]").textContent = ref;
  form.querySelector("[data-cr-stamp-ref]").textContent = ref;

  const context = form.elements.context;
  const counter = form.querySelector("[data-cr-count]");
  const updateCount = () => {
    const length = context.value.length;
    counter.textContent = `${length.toLocaleString("en-US")} / ${MAX.toLocaleString("en-US")}`;
    counter.classList.toggle("is-near", length > MAX * 0.9);
  };
  context.addEventListener("input", updateCount);
  updateCount();

  // our own messages instead of the browser's bubbles, linked with aria-describedby
  const checks = [
    { input: form.elements.name, error: "cr-name-err", ok: (v) => v.trim().length > 0 },
    { input: form.elements.email, error: "cr-email-err", ok: (v, el) => v.trim().length > 0 && el.validity.valid },
    { input: context, error: "cr-context-err", ok: (v) => v.trim().length >= 10 },
  ];
  function validate() {
    let first = null;
    checks.forEach(({ input, error, ok }) => {
      const valid = ok(input.value, input);
      const message = document.getElementById(error);
      message.hidden = valid;
      input.setAttribute("aria-invalid", String(!valid));
      const described = new Set((input.getAttribute("aria-describedby") || "").split(" ").filter(Boolean));
      if (valid) described.delete(error); else described.add(error);
      if (described.size) input.setAttribute("aria-describedby", [...described].join(" "));
      else input.removeAttribute("aria-describedby");
      if (!valid && !first) first = input;
    });
    return first;
  }
  checks.forEach(({ input }) => input.addEventListener("blur", () => { if (input.getAttribute("aria-invalid")) validate(); }));

  function mailto() {
    const data = new FormData(form);
    const clean = (key, max) => String(data.get(key) || "").trim().slice(0, max);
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
  }

  const stamp = form.querySelector(".cr-stamp");
  const done = form.querySelector("[data-cr-done]");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const invalid = validate();
    if (invalid) { invalid.focus(); return; }
    form.classList.add("is-stamped");
    done.textContent = `Stamped ${ref}. Your mail app should open with the request ready to send. If it doesn't, write to ${EMAIL}.`;
    if (motionOk()) {
      window.gsap.fromTo(stamp, { autoAlpha: 0, scale: 2.2, rotate: -22 }, { autoAlpha: 1, scale: 1, rotate: -9, duration: 0.45, ease: "back.out(1.6)" });
    }
    setTimeout(() => { window.location.href = mailto(); }, motionOk() ? 700 : 0);
  });
})();
