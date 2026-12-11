// Uses: hovering or focusing a part in the list lights it up in the exploded view, and the other way round.
(() => {
  const figure = document.querySelector("[data-explode]");
  const rows = [...document.querySelectorAll(".bom-list [data-part]")];
  if (!figure || !rows.length) return;
  const parts = [...figure.querySelectorAll(".iso-part")];

  function light(n) {
    figure.classList.toggle("has-hot", Boolean(n));
    parts.forEach((part) => part.classList.toggle("is-hot", part.dataset.part === n));
    rows.forEach((row) => row.classList.toggle("is-hot", row.dataset.part === n));
  }

  rows.forEach((row) => {
    row.tabIndex = 0;
    row.addEventListener("pointerenter", () => light(row.dataset.part));
    row.addEventListener("focus", () => light(row.dataset.part));
    row.addEventListener("pointerleave", () => light(null));
    row.addEventListener("blur", () => light(null));
  });
  parts.forEach((part) => {
    part.addEventListener("pointerenter", () => light(part.dataset.part));
    part.addEventListener("pointerleave", () => light(null));
  });
})();
