// The two orthographic views beside chapter 01's opening figure: the Polo from the front, and
// in plan below it, in first-angle projection (the European convention: the plan sits under the
// front view, nose down). Projection lines tie the two widths together. The cars are served as
// /cars/polo-views.svg; the dimensions and labels are an inline overlay, set in the page's fonts.
import { inkFilter, renderCar } from "./car-model";
import { polo } from "./car-hero";

const S = 0.06;
const WIDTH = 1650;
const HEIGHT = 1467;
const LENGTH = 3916;

export const SHEET = { width: 200, height: 430 };
const CX = 76;
const FRONT_GROUND = 114;
const PLAN_TOP = 168;
const PLAN_MID = PLAN_TOP + (LENGTH * S) / 2;
const halfW = (WIDTH * S) / 2;
const r1 = (n: number): number => Math.round(n * 10) / 10;

/** The two views, as the inside of an SVG of SHEET's size. */
export function sheetCars(): string {
  const m = polo();
  const front = renderCar(m, { yaw: 90, pitch: 0, scale: S, cx: CX, cy: FRONT_GROUND }, "front");
  const plan = renderCar(m, { yaw: 90, pitch: 90, scale: S, cx: CX, cy: PLAN_MID }, "plan");
  return `<defs>${inkFilter("front")}${inkFilter("plan")}</defs>${front}${plan}`;
}

/** Projection lines, dimensions and view labels. */
export function sheetOverlay(): string {
  const left = r1(CX - halfW);
  const right = r1(CX + halfW);
  const roof = r1(FRONT_GROUND - HEIGHT * S);
  const planBottom = r1(PLAN_TOP + LENGTH * S);
  const dimX = r1(right + 22);
  const out: string[] = [
    // projection lines, from the front view's sides down to the plan's
    `<path class="sheet-proj" d="M${left} ${FRONT_GROUND + 6}V${PLAN_TOP - 6}M${right} ${FRONT_GROUND + 6}V${PLAN_TOP - 6}"/>`,
    // width, under the front view
    `<path class="car-dim" d="M${left} ${FRONT_GROUND + 22}H${right}M${left} ${FRONT_GROUND + 17}v10M${right} ${FRONT_GROUND + 17}v10"/>`,
    `<text class="car-dim__t sheet-t" x="${CX}" y="${FRONT_GROUND + 38}" text-anchor="middle">1,650</text>`,
    // height, beside the front view
    `<path class="car-dim" d="M${dimX} ${roof}V${FRONT_GROUND}M${dimX - 5} ${roof}h10M${dimX - 5} ${FRONT_GROUND}h10"/>`,
    `<text class="car-dim__t sheet-t sheet-t--side" x="${dimX + 9}" y="${r1((roof + FRONT_GROUND) / 2 + 4)}">1,467</text>`,
    // length, beside the plan
    `<path class="car-dim" d="M${dimX} ${PLAN_TOP}V${planBottom}M${dimX - 5} ${PLAN_TOP}h10M${dimX - 5} ${planBottom}h10"/>`,
    `<text class="car-dim__t sheet-t sheet-t--side" x="${dimX + 9}" y="${r1(PLAN_MID + 4)}">3,916</text>`,
    // view labels
    `<text class="sheet-label" x="${left}" y="${r1(roof - 14)}">front</text>`,
    `<text class="sheet-label" x="${left}" y="${r1(planBottom + 20)}">plan, nose down</text>`,
  ];
  return out.join("");
}
