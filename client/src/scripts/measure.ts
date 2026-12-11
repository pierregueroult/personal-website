import "./site";
// 404: a live dimension line from the pointer to the way home, labelled in millimetres.
(() => {
  const svg = document.getElementById("measure");
  const home = document.getElementById("home-link");
  if (!svg || !home || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  const PX_PER_MM = 12;
  const TICK = 8;
  const line = document.getElementById("measure-line");
  const tickA = document.getElementById("measure-a");
  const tickB = document.getElementById("measure-b");
  const label = document.getElementById("measure-label");
  if (!line || !tickA || !tickB || !label) return;
  const set = (el: Element, attrs: Record<string, number | string>) =>
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, typeof v === "number" ? v.toFixed(1) : v));
  let pointer: { x: number; y: number } | null = null;
  let frame = 0;

  const render = (): void => {
    frame = 0;
    if (!pointer) return;
    const box = home.getBoundingClientRect();
    // aim at the nearest point of the button, so the line ends on its edge
    const bx = Math.min(Math.max(pointer.x, box.left), box.right);
    const by = Math.min(Math.max(pointer.y, box.top), box.bottom);
    const dx = bx - pointer.x;
    const dy = by - pointer.y;
    const length = Math.hypot(dx, dy);
    const near = length < 24;
    svg.classList.toggle("is-near", near);
    if (near) {
      label.textContent = "you are home";
      label.removeAttribute("transform");
      set(label, { x: box.left, y: box.top - 12 });
      return;
    }

    const nx = -dy / length;
    const ny = dx / length;
    set(line, { x1: pointer.x, y1: pointer.y, x2: bx, y2: by });
    set(tickA, { x1: pointer.x - nx * TICK, y1: pointer.y - ny * TICK, x2: pointer.x + nx * TICK, y2: pointer.y + ny * TICK });
    set(tickB, { x1: bx - nx * TICK, y1: by - ny * TICK, x2: bx + nx * TICK, y2: by + ny * TICK });
    label.textContent = `${(length / PX_PER_MM).toFixed(1)} mm from home`;
    const angle = Math.atan2(dy, dx) * (180 / Math.PI);
    const upright = angle > 90 || angle < -90 ? angle + 180 : angle;
    const mx = (pointer.x + bx) / 2 + nx * 14;
    const my = (pointer.y + by) / 2 + ny * 14;
    set(label, { x: mx, y: my });
    label.setAttribute("transform", `rotate(${upright.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)})`);
  };

  window.addEventListener("pointermove", (event) => {
    pointer = { x: event.clientX, y: event.clientY };
    svg.classList.add("is-on");
    if (!frame) frame = requestAnimationFrame(render);
  }, { passive: true });
  document.addEventListener("pointerleave", () => svg.classList.remove("is-on"));
  window.addEventListener("scroll", () => { if (!frame) frame = requestAnimationFrame(render); }, { passive: true });
})();
