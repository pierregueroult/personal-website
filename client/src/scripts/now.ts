import "./site";
// Now: how long ago the page was updated, and the local time in Nantes.
(() => {
  const since = document.querySelector<HTMLElement>("[data-since]");
  if (since) {
    const stamp = since.dataset.since ?? "";
    const updated = new Date(`${stamp}T12:00:00Z`);
    const days = Math.max(0, Math.round((Date.now() - updated.getTime()) / 86_400_000));
    const ago = days === 0 ? "today" : days === 1 ? "yesterday" : days < 60 ? `${days} days ago` : `${Math.round(days / 30)} months ago`;
    since.textContent = `updated ${ago}`;
    since.title = stamp;
  }

  const clock = document.querySelector<HTMLElement>("[data-now-clock]");
  if (clock) {
    const format = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", weekday: "long", timeZone: "Europe/Paris" });
    const tick = () => { clock.textContent = format.format(new Date()).replace(" ", ", "); };
    tick();
    setInterval(tick, 30_000);
  }
})();
