// The cars of the driving chapter as images: the Polo in axonometric for the opening figure, its front and plan views,
// and the three side elevations of the fleet roadmap.
import type { APIRoute, GetStaticPaths } from "astro";
import { elevationSvg, FLEET, type FleetId } from "../../lib/car-fleet";
import { HERO, heroCar } from "../../lib/car-hero";
import { SHEET, sheetCars } from "../../lib/car-sheet";

export const getStaticPaths = (() => [
  { params: { car: "polo-iso" } },
  { params: { car: "polo-views" } },
  ...Object.keys(FLEET).map((car) => ({ params: { car } })),
]) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => {
  const body = params.car === "polo-iso"
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${HERO.width} ${HERO.height}" width="${HERO.width}" height="${HERO.height}"><style>.car-shadow{fill:#0c2a1e;opacity:.55}</style>${heroCar(HERO.yaw)}</svg>`
    : params.car === "polo-views"
      ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SHEET.width} ${SHEET.height}" width="${SHEET.width}" height="${SHEET.height}"><style>.car-shadow{display:none}</style>${sheetCars()}</svg>`
      : elevationSvg(params.car as FleetId);
  return new Response(body, { headers: { "Content-Type": "image/svg+xml" } });
};
