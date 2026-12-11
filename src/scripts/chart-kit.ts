// Small helpers shared by the off-the-desk charts. Data only ever reaches the DOM through
// setAttribute and textContent.
type SvgAttrs = Record<string, string | number>;

export const chartKit = (() => {
  const SVG = "http://www.w3.org/2000/svg";

  function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: SvgAttrs, parent?: Element): SVGElementTagNameMap[K] {
    const node = document.createElementNS(SVG, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
    parent?.appendChild(node);
    return node;
  }

  function text(parent: Element, x: number, y: number, value: string, cls: string): SVGTextElement {
    const node = el("text", { x, y, class: cls }, parent);
    node.textContent = value;
    return node;
  }

  // a tooltip inside a .chart-scroll wrapper, placed in viewBox units of the given svg
  function showTip(tip: HTMLElement, svg: SVGSVGElement, lines: string[], vx: number, vy: number): void {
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

  const motionOk = (): boolean => {
    const ok = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return ok;
  };

  const thousands = (n: number): string => n.toLocaleString("en-US");

  return { el, text, showTip, motionOk, thousands };
})();
