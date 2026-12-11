import { drawMark, reducedMotion } from "./app";

// Motion layer, on top of app.js. GSAP and the animations are fetched only when the visitor
// accepts motion; without them every element is already in its final state.
if (!reducedMotion) {
  import("./motion-run").then(({ startMotion }) => startMotion(), () => {
    // the hero's marks wait for the intro (app.ts revealMarks): draw them without it, once
    // app.ts has placed them
    document.fonts.ready.then(() => document.querySelectorAll(".hero .draw").forEach(drawMark));
  });
}
