// The exploration chapter's map, drawn at build time from Natural Earth (public domain): the coast
// with water lines, the borders, the rivers and a graticule, framed round the photos; and a locator
// of France. Both are images (/maps/exploration.svg, /maps/exploration-inset.svg); the page lays
// the pins and the lettering over them, in its own fonts. Strokes keep their width when the page
// zooms the map in, so the drawing stays a drawing.
import data from "../data/exploration-map.json";
import roll from "../data/exploration.json";

type Point = [number, number];
interface MapData {
  source: string;
  detail: Record<string, Point[][]>;
  inset: Point[][];
  rivers: { name: string; line: Point[] }[];
}
const MAP = data as unknown as MapData;

export const SOURCE = MAP.source;
export const MAP_SIZE = { width: 1600, height: 900 };
const PAD = 0.45;
const KM_PER_DEGREE = 111.2;

/** The frame: the photos' bounding box, padded, widened to the map's proportions. */
function frame(): { west: number; north: number; k: number; cos: number } {
  const lons = roll.map((shot) => shot.lon);
  const lats = roll.map((shot) => shot.lat);
  let [west, east] = [Math.min(...lons) - PAD, Math.max(...lons) + PAD];
  let [south, north] = [Math.min(...lats) - PAD, Math.max(...lats) + PAD];
  const cos = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const wide = (east - west) * cos;
  const tall = north - south;
  const ratio = MAP_SIZE.width / MAP_SIZE.height;
  if (wide / tall < ratio) {
    const grow = (tall * ratio) / cos - (east - west);
    [west, east] = [west - grow / 2, east + grow / 2];
  } else {
    const grow = wide / ratio - tall;
    [south, north] = [south - grow / 2, north + grow / 2];
  }
  return { west, north, k: MAP_SIZE.width / ((east - west) * cos), cos };
}
const F = frame();

/** Map units for a longitude and latitude: an equirectangular projection true at mid-latitude. */
export function project(lon: number, lat: number): Point {
  return [(lon - F.west) * F.cos * F.k, (F.north - lat) * F.k];
}

const n1 = (n: number): string => n.toFixed(1).replace(/\.0$/, "");
const path = (points: Point[], close: boolean): string =>
  points.map(([lon, lat], i) => {
    const [x, y] = project(lon, lat);
    return `${i ? "L" : "M"}${n1(x)} ${n1(y)}`;
  }).join("") + (close ? "Z" : "");

/** Map units per kilometre, along a parallel or a meridian. */
export const UNITS_PER_KM = F.k / KM_PER_DEGREE;

/** The graticule's lines every half degree, for the lettering in the page. */
export function graticule(): { lon: { value: number; x: number }[]; lat: { value: number; y: number }[] } {
  const lon: { value: number; x: number }[] = [];
  const lat: { value: number; y: number }[] = [];
  for (let value = Math.ceil(F.west * 2) / 2; project(value, 0)[0] < MAP_SIZE.width; value += 0.5) {
    lon.push({ value, x: project(value, F.north)[0] });
  }
  for (let value = Math.floor(F.north * 2) / 2; project(0, value)[1] < MAP_SIZE.height; value -= 0.5) {
    lat.push({ value, y: project(F.west, value)[1] });
  }
  return { lon, lat };
}

// the locator of France, its long side this many units
const INSET_SIZE = 150;
function locator(): { at: (lon: number, lat: number) => Point; width: number; height: number } {
  const points = MAP.inset.flat();
  const [west, east] = [Math.min(...points.map((p) => p[0])), Math.max(...points.map((p) => p[0]))];
  const [south, north] = [Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1]))];
  const cos = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const k = INSET_SIZE / Math.max((east - west) * cos, north - south);
  return { at: (lon, lat) => [6 + (lon - west) * cos * k, 6 + (north - lat) * k], width: (east - west) * cos * k + 12, height: (north - south) * k + 12 };
}

/** The locator's size, and where the whole main map sits on it. */
export function insetFrame(): { width: number; height: number; frame: { x: number; y: number; w: number; h: number } } {
  const { at, width, height } = locator();
  const nw = at(F.west, F.north);
  const se = at(F.west + MAP_SIZE.width / (F.k * F.cos), F.north - MAP_SIZE.height / F.k);
  return { width: Math.round(width), height: Math.round(height), frame: { x: nw[0], y: nw[1], w: se[0] - nw[0], h: se[1] - nw[1] } };
}

/** The locator of France, as a standalone SVG document for an <img>. */
export function insetSvg(): string {
  const { at } = locator();
  const { width, height } = insetFrame();
  const rings = MAP.inset.map((ring) => ring.map(([lon, lat], i) => {
    const [x, y] = at(lon, lat);
    return `${i ? "L" : "M"}${n1(x)} ${n1(y)}`;
  }).join("") + "Z").join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`
    + `<path d="${rings}" fill="none" stroke="#d6efdf" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
}

/** The base map, as a standalone SVG document for an <img>. */
export function mapSvg(): string {
  const { width, height } = MAP_SIZE;
  const france = (MAP.detail.FRA ?? []).map((ring) => path(ring, true)).join("");
  const abroad = Object.entries(MAP.detail).filter(([code]) => code !== "FRA").flatMap(([, rings]) => rings.map((ring) => path(ring, true))).join("");
  const coast = france + abroad;
  const rivers = MAP.rivers.map((river) => path(river.line, false)).join("");
  const { lon, lat } = graticule();
  const grid = lon.map((line) => `M${n1(line.x)} 0V${height}`).concat(lat.map((line) => `M0 ${n1(line.y)}H${width}`)).join("");
  // water lines: rings round the coast, each a wide stroke minus a narrower one, kept off the land.
  // Presentation attributes, not a <style>: the page puts this drawing inline, and a stylesheet
  // in it would reach every other drawing of the page.
  const line = 'fill="none" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"';
  // Strokes in a mask do not keep their width reliably with vector-effect, so these scale with the
  // map, and the camera sets their widths again at each zoom, from data-w, to keep them on screen
  // as wide as on the whole map.
  const ring = line.replace(' vector-effect="non-scaling-stroke"', "");
  const waterLines = [34, 20, 9].map((w) => `<path d="${coast}" ${ring} stroke="#fff" stroke-width="${w + 1.6}" data-w="${w + 1.6}"/><path d="${coast}" ${ring} stroke="#000" stroke-width="${w}" data-w="${w}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" preserveAspectRatio="none">`
    + `<defs><mask id="exploration-sea" maskUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}">`
    + `<rect width="${width}" height="${height}" fill="#000"/>${waterLines}<path d="${coast}" fill="#000" stroke="#000" stroke-width="1" vector-effect="non-scaling-stroke"/></mask></defs>`
    + `<path d="${grid}" ${line} stroke="#346b53" stroke-width="1" stroke-dasharray="2 6"/>`
    + `<rect width="${width}" height="${height}" fill="#a3c4b0" opacity=".5" mask="url(#exploration-sea)"/>`
    + `<path d="${abroad}" ${line.replace('fill="none" ', "")} fill="#f1f6ef" fill-opacity=".025" stroke="#a3c4b0" stroke-width="1.2" stroke-dasharray="6 4"/>`
    + `<path d="${france}" ${line.replace('fill="none" ', "")} fill="#f1f6ef" fill-opacity=".05" stroke="#d6efdf" stroke-width="1.6"/>`
    + `<path d="${rivers}" ${line} stroke="#a3c4b0" stroke-width="1.2" opacity=".8"/>`
    + `</svg>`;
}
