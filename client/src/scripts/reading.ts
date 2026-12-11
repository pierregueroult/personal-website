// Two reading modes, kept in the cartouche like any other field of a title block:
// "ink" goes over the pencil drawing in ink (high contrast), "lettering" swaps the type
// for wider, steadier letters. SiteHead applies the stored choice before the first render.

export type ReadingMode = "ink" | "lettering";

const MODES: readonly ReadingMode[] = ["ink", "lettering"];

export const isReadingMode = (value: string | undefined): value is ReadingMode =>
  MODES.some((mode) => mode === value);

export function isModeOn(mode: ReadingMode): boolean {
  return document.documentElement.dataset[mode] === "on";
}

function syncButtons(): void {
  document.querySelectorAll<HTMLButtonElement>("button[data-mode]").forEach((button) => {
    if (isReadingMode(button.dataset.mode)) button.setAttribute("aria-pressed", String(isModeOn(button.dataset.mode)));
  });
}

export function setMode(mode: ReadingMode, on: boolean): void {
  try { localStorage.setItem(mode, on ? "on" : "off"); } catch { /* private mode: the choice lasts this page */ }
  const apply = (): void => {
    if (on) document.documentElement.dataset[mode] = "on";
    else delete document.documentElement.dataset[mode];
    syncButtons();
    // Lettering changes line breaks: let the scroll-triggered animations measure again.
    window.dispatchEvent(new Event("resize"));
  };
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!calm && typeof document.startViewTransition === "function") document.startViewTransition(apply);
  else apply();
}

export function toggleMode(mode: ReadingMode): void {
  setMode(mode, !isModeOn(mode));
}

document.addEventListener("click", (event) => {
  const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button[data-mode]") : null;
  if (button && isReadingMode(button.dataset.mode)) toggleMode(button.dataset.mode);
});
syncButtons();
