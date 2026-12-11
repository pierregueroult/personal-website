// The legend: "?" opens a drawing legend that lists the keys, the reading modes and where Pierre
// probably is right now. It is also how touch visitors find the red pen.
import { loadExtras } from "./extras";
import { afterDialogs, startMarkup } from "./markup";
import { isModeOn, isReadingMode } from "./reading";
import { parisTime, statusAt } from "../lib/status";

let dialog: HTMLDialogElement | undefined;

function build(): HTMLDialogElement {
  const sheet = document.createElement("dialog");
  sheet.className = "palette legend";
  sheet.setAttribute("aria-labelledby", "legend-title");
  sheet.innerHTML = `
    <div class="palette__sheet legend__sheet">
      <header class="legend__head">
        <h2 id="legend-title">Legend</h2>
        <button type="button" class="legend__close" data-legend-close>close <kbd>esc</kbd></button>
      </header>
      <dl class="legend__keys">
        <div><dt><kbd data-mod>⌘K</kbd> <kbd>/</kbd></dt><dd>Search pages, notes and actions</dd></div>
        <div><dt><kbd>R</kbd></dt><dd>Red pen: mark up this sheet, then send it as a change request</dd></div>
        <div><dt><kbd>?</kbd></dt><dd>This legend</dd></div>
        <div><dt><kbd>esc</kbd></dt><dd>Close, or put the pen down</dd></div>
      </dl>
      <div class="legend__row">
        <button type="button" class="legend__act" data-legend="search">open search</button>
        <button type="button" class="legend__act legend__act--pen" data-legend="pen">pick up the red pen</button>
      </div>
      <p class="legend__label" id="legend-modes">reading modes</p>
      <div class="legend__row" role="group" aria-labelledby="legend-modes">
        <button type="button" class="legend__act" data-mode="ink" aria-pressed="false">ink, high contrast</button>
        <button type="button" class="legend__act" data-mode="lettering" aria-pressed="false">lettering, for dyslexic readers</button>
      </div>
      <p class="legend__now"></p>
    </div>`;
  sheet.addEventListener("click", (event) => {
    if (event.target === sheet) { close(); return; }
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("[data-legend-close]")) { close(); return; }
    const action = target?.closest<HTMLElement>("[data-legend]")?.dataset.legend;
    if (action === "search") { close(); void afterDialogs().then(() => document.dispatchEvent(new Event("palette:open"))); }
    if (action === "pen") { close(); void startMarkup(); }
  });
  sheet.addEventListener("cancel", (event) => { event.preventDefault(); close(); });
  const mac = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform);
  const mod = sheet.querySelector("[data-mod]");
  if (mod) mod.textContent = mac ? "⌘K" : "Ctrl K";
  document.body.append(sheet);
  return sheet;
}

function close(): void {
  if (!dialog?.open) return;
  const sheet = dialog;
  sheet.classList.add("is-closing");
  const done = (): void => { sheet.classList.remove("is-closing"); sheet.close(); };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) done();
  else setTimeout(done, 160);
}

export async function openLegend(): Promise<void> {
  await loadExtras();
  // opened from the palette: let it close first, so the two dialogs never stack
  await afterDialogs();
  dialog ??= build();
  if (dialog.open) return;
  dialog.querySelectorAll<HTMLButtonElement>("button[data-mode]").forEach((button) => {
    if (isReadingMode(button.dataset.mode)) button.setAttribute("aria-pressed", String(isModeOn(button.dataset.mode)));
  });
  const now = parisTime(new Date());
  const line = dialog.querySelector(".legend__now");
  if (line) line.textContent = `In Paris it is ${now.time}: Pierre is probably ${statusAt(now)}. A guess from the schedule, not a tracker.`;
  dialog.showModal();
  dialog.querySelector<HTMLElement>("[data-legend-close]")?.focus();
}

document.addEventListener("keydown", (event) => {
  const target = event.target;
  const typing = target instanceof HTMLElement && (/^(input|textarea|select)$/i.test(target.tagName) || target.isContentEditable);
  if (event.key === "?" && !typing && !event.metaKey && !event.ctrlKey && !document.querySelector("dialog[open]")) {
    event.preventDefault();
    void openLegend();
  }
});
