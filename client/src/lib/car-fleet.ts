// The fleet roadmap's side elevations: one SVG per car, all on the same canvas and the same
// scale, so that stacked at one width they compare. Served as /cars/<id>.svg.
import { buildCar, inkFilter, renderCar } from "./car-model";
import { A110R, A610, POLO } from "./cars";

export const FLEET = { polo: POLO, a610: A610, a110r: A110R } as const;
export type FleetId = keyof typeof FLEET;

const SCALE = 0.17;
const NOSE = 30;
const GROUND = 268;
export const ELEVATION = { width: 820, height: 282 };

/** A full SVG document: a ruled ground line, the car in elevation, a dashed line at its roof. */
export function elevationSvg(id: FleetId): string {
  const spec = FLEET[id];
  const model = buildCar(spec);
  const roof = GROUND - SCALE * Math.max(...spec.top.map(([, z]) => z));
  const ticks: string[] = [];
  for (let mm = 0; mm <= 4500; mm += 500) {
    const x = NOSE + mm * SCALE;
    ticks.push(`M${x.toFixed(1)} ${GROUND}v${mm % 1000 ? 4 : 8}`);
  }
  const car = renderCar(model, { yaw: 0, pitch: 0, scale: SCALE, cx: NOSE + (spec.length / 2) * SCALE, cy: GROUND }, id);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ELEVATION.width} ${ELEVATION.height}" width="${ELEVATION.width}" height="${ELEVATION.height}">`
    + `<style>.car-shadow{display:none}</style><defs>${inkFilter(id)}</defs>`
    + `<path d="M0 ${roof.toFixed(1)}H${ELEVATION.width}" stroke="#a3c4b0" stroke-opacity=".45" stroke-dasharray="4 5"/>`
    + `<path d="M0 ${GROUND}H${ELEVATION.width}${ticks.join("")}" stroke="#b9d8c4" stroke-opacity=".7" fill="none"/>`
    + `${car}</svg>`;
}
