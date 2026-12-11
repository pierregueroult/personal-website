// Small helpers shared by the off-the-desk charts. Data only ever reaches the DOM through
// setAttribute and textContent.
(() => {
  const SVG = "http://www.w3.org/2000/svg";

  function el(tag, attrs, parent) {
    const node = document.createElementNS(SVG, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    parent?.appendChild(node);
    return node;
  }

  function text(parent, x, y, value, cls) {
    const node = el("text", { x, y, class: cls }, parent);
    node.textContent = value;
    return node;
  }

  // a tooltip inside a .chart-scroll wrapper, placed in viewBox units of the given svg
  function showTip(tip, svg, lines, vx, vy) {
    tip.replaceChildren();
    lines.forEach((line, i) => {
      const node = document.createElement(i ? "span" : "strong");
      node.textContent = line;
      tip.append(node);
    });
    tip.hidden = false;
    const box = svg.getBoundingClientRect();
    const scale = box.width / svg.viewBox.baseVal.width;
    tip.style.left = `${Math.min(Math.max(vx * scale, 80), box.width - 80)}px`;
    tip.style.top = `${vy * scale - 12}px`;
  }

  const motionOk = () => {
    const ok = Boolean(window.gsap && window.ScrollTrigger) && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (ok) window.gsap.registerPlugin(window.ScrollTrigger);
    return ok;
  };

  const thousands = (n) => n.toLocaleString("en-US");

  window.chartKit = { el, text, showTip, motionOk, thousands };
})();
