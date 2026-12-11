// Chapter 01's opening figure: the Polo in axonometric, its dimensions and three notes in pen.
// The car itself is served as /cars/polo-iso.svg (the page stays light); the notes and the
// dimensions are an inline overlay. In the browser both are redrawn as the car turns.
import { buildCar, camera, renderCar, inkFilter, type CarModel, type View } from "./car-model";
import { POLO } from "./cars";

export const HERO = { width: 1000, height: 560, yaw: 140, pitch: 30, scale: 0.17, cx: 500, cy: 340 };

export const NOTES = [
  { text: "2006, bought in 2024 at 175,000 km", at: "roof", dx: 150, dy: -40 },
  { text: "1.4 petrol, 80 hp", at: "hood", dx: 250, dy: -70 },
  { text: "no service book came with it", at: "door", dx: -230, dy: 130 },
] as const;

let model: CarModel | null = null;
export function polo(): CarModel { return (model ??= buildCar(POLO)); }

export function heroView(yaw: number, spin = 0): View {
  return { yaw, pitch: HERO.pitch, scale: HERO.scale, cx: HERO.cx, cy: HERO.cy, spin };
}

/** The car alone, as the inside of an SVG of HERO's size. */
export function heroCar(yaw: number, spin = 0): string {
  return `<defs>${inkFilter("hero")}</defs>${renderCar(polo(), heroView(yaw, spin), "hero")}`;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Dimension lines on the ground along the sides turned to the camera, the height at a corner,
 * and the notes, kept inside the frame. `charWidth` is the notes' mean glyph width, in user units.
 */
export function heroOverlay(yaw: number, charWidth = 10): string {
  const m = polo();
  const cam = camera(m, heroView(yaw));
  const L = m.spec.length;
  const half = 825;
  const side = cam.facing([0, 1, 0]) ? 1 : -1;
  const end = cam.facing([-1, 0, 0]) ? 0 : L;
  const out: string[] = [];
  const dim = (a: [number, number, number], b: [number, number, number], label: string, push: [number, number, number]) => {
    const pa = cam.project([a[0] + push[0], a[1] + push[1], a[2] + push[2]]);
    const pb = cam.project([b[0] + push[0], b[1] + push[1], b[2] + push[2]]);
    const ta = cam.project(a); const tb = cam.project(b);
    const mx = (pa[0] + pb[0]) / 2; const my = (pa[1] + pb[1]) / 2;
    let angle = (Math.atan2(pb[1] - pa[1], pb[0] - pa[0]) * 180) / Math.PI;
    if (angle > 90) angle -= 180;
    if (angle < -90) angle += 180;
    const vertical = Math.abs(angle) > 80;
    out.push(`<path class="car-dim" d="M${r1(ta[0])} ${r1(ta[1])}L${r1(pa[0])} ${r1(pa[1])}M${r1(tb[0])} ${r1(tb[1])}L${r1(pb[0])} ${r1(pb[1])}M${r1(pa[0])} ${r1(pa[1])}L${r1(pb[0])} ${r1(pb[1])}"/>`);
    out.push(vertical
      ? `<text class="car-dim__t car-dim__t--v" x="${r1(mx < HERO.width / 2 ? mx - 10 : mx + 10)}" y="${r1(my + 4)}"${mx < HERO.width / 2 ? ' text-anchor="end"' : ""}>${label}</text>`
      : `<text class="car-dim__t" transform="translate(${r1(mx)} ${r1(my)}) rotate(${r1(angle)})" y="-7">${label}</text>`);
  };
  const out1 = 260;
  dim([0, side * half, 0], [L, side * half, 0], "3,916", [0, side * out1, 0]);
  dim([end, -half, 0], [end, half, 0], "1,650", [end ? out1 : -out1, 0, 0]);
  // the height stands at whichever corner sits furthest out to the side on screen, clear of the car
  const middle = cam.project([L / 2, 0, 0])[0];
  const corners = [0, L].flatMap((x) => [1, -1].map((y): [number, number, number] => [x + (x ? out1 : -out1), y * half, 0]));
  const corner = corners.reduce((best, c) => (Math.abs(cam.project(c)[0] - middle) > Math.abs(cam.project(best)[0] - middle) ? c : best));
  dim(corner, [corner[0], corner[1], 1467], "1,467", [0, 0, 0]);

  const anchors = {
    roof: [2350, 0, 1467],
    hood: [450, 0, 860],
    door: m.skin(1750, 640, side),
  } as const;
  for (const note of NOTES) {
    const [ax, ay] = cam.project(anchors[note.at] as [number, number, number]);
    const left = note.dx < 0;
    const width = note.text.length * charWidth;
    const tx = left ? Math.max(width + 8, ax + note.dx) : Math.min(HERO.width - width - 8, ax + note.dx);
    const ty = Math.min(HERO.height - 12, Math.max(24, ay + note.dy));
    const ex = tx + (left ? 6 : -6);
    out.push(`<path class="car-leader" d="M${r1(ax)} ${r1(ay)}C${r1(ax)} ${r1((ay + ty) / 2)} ${r1((ax + ex) / 2)} ${r1(ty)} ${r1(ex)} ${r1(ty)}"/>`);
    out.push(`<circle class="car-leader__dot" cx="${r1(ax)}" cy="${r1(ay)}" r="3.5"/>`);
    out.push(`<text class="car-note" x="${r1(tx)}" y="${r1(ty + 6)}"${left ? ' text-anchor="end"' : ""}>${note.text}</text>`);
  }
  return out.join("");
}
