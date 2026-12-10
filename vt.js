// Runs in <head>, before the first render. When the page arrives through a view transition,
// mark it so motion.js does not hide and reveal the title a second time while it morphs.
addEventListener("pagereveal", (event) => {
  if (event.viewTransition) document.documentElement.classList.add("vt-arrived");
});
