// A table, drawing or code block wider than the screen scrolls inside its own frame. While it
// overflows, the frame takes keyboard focus (so the arrow keys scroll it) and a name for
// screen readers; once it fits again, both go, so a wide screen gets no extra tab stop.
const FRAMES = ".table-wrap, .diagram, pre, .chart-scroll";

function frameName(frame: HTMLElement): string {
  const caption = frame.querySelector("figcaption, caption")?.textContent?.trim();
  if (caption) return caption;
  if (frame instanceof HTMLPreElement) return frame.dataset.language ? `Code, ${frame.dataset.language}` : "Code";
  if (frame.querySelector("table")) return "Table";
  return frame.querySelector("[aria-label]")?.getAttribute("aria-label") ?? "Scrolling content";
}

function syncFrame(frame: HTMLElement): void {
  const overflows = frame.scrollWidth > frame.clientWidth + 1;
  const ours = frame.dataset.scrollFrame === "on";
  if (overflows && !ours && !frame.hasAttribute("tabindex")) {
    frame.dataset.scrollFrame = "on";
    frame.tabIndex = 0;
    // a figure is already named by its caption and may not become a region
    if (frame.tagName === "FIGURE") return;
    frame.setAttribute("role", "region");
    frame.setAttribute("aria-label", frameName(frame));
  } else if (!overflows && ours) {
    delete frame.dataset.scrollFrame;
    frame.removeAttribute("tabindex");
    frame.removeAttribute("role");
    frame.removeAttribute("aria-label");
  }
}

(() => {
  const frames = [...document.querySelectorAll<HTMLElement>(FRAMES)].filter((frame) => !frame.parentElement?.closest(FRAMES));
  if (!frames.length) return;
  const observer = new ResizeObserver((entries) => entries.forEach((entry) => syncFrame(entry.target as HTMLElement)));
  frames.forEach((frame) => observer.observe(frame));
  document.fonts.ready.then(() => frames.forEach(syncFrame));
})();
