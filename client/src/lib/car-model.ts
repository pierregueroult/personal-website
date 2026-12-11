// A small flat-shaded 3D engine for the driving chapter. A car is lofted from a few curves
// (side silhouette, beltline, plan width), painted by zone, dressed with decals projected onto
// its skin and with a few extra parts, then drawn as SVG polygons. It runs at build time for the
// static drawing and in the browser to turn the car. No DOM here.

export type Pt2 = readonly [number, number];
type Vec3 = readonly [number, number, number];

export type Paint =
  | "body" | "glass" | "trim" | "dark" | "lamp" | "tail" | "amber" | "plate" | "chrome" | "carbon"
  | "tyre" | "rim" | "rimDark" | "line" | "lineLight";

/** A decal is drawn on the skin: side (u = x, v = z), front and rear (u = y, v = z) or top (u = x, v = y). */
export interface DecalSpec {
  on: "side" | "front" | "rear" | "top";
  pts: Pt2[];
  paint: Paint;
  /** An open polyline instead of a filled shape. */
  open?: boolean;
  /** Also draw it on the other side, y mirrored. Default true. */
  mirror?: boolean;
}

/** A box lofted along one axis: each section is a rectangle in the two other axes. */
export interface PartSpec {
  axis: "x" | "y" | "z";
  sections: { at: number; rect: readonly [number, number, number, number] }[];
  paint: Paint;
  mirror?: boolean;
}

export interface WheelSpec { x: number; r: number; width: number; arch: number }

export interface CarSpec {
  length: number;
  /** Centerline top: bumper, hood, windscreen, roof, rear glass, tail. Points (x, z), x from the nose. */
  top: Pt2[];
  bottom: Pt2[];
  /** Glass base along the cabin, hood and deck edges elsewhere. */
  belt: Pt2[];
  /** Half width in plan. */
  width: Pt2[];
  /** Roof half width as a share of the body's. */
  tumble: number;
  /** Side window opening in (x, z). */
  dlo: Pt2[];
  /** Zones painted another colour: x range, section segments from kmin to kmax (0 underside, 5 side glass, 7-8 roof). */
  zones: { x0: number; x1: number; kmin: number; kmax: number; paint: Paint }[];
  wheels: WheelSpec[];
  wheelStyle: "hubcap" | "turbine" | "spokes" | "alloy";
  decals: DecalSpec[];
  parts: PartSpec[];
  /** Extra stations where a zone or a pillar starts, so edges fall in the right place. */
  keys: number[];
  /** The paint, [shadow, light]. */
  colour: readonly [string, string];
}

/** The shaded tone ramps: [shadow, light]. Each car brings its own body ramp. */
export const RAMPS: Record<Paint, readonly [string, string]> = {
  body: ["#2b4f5c", "#e4f2f6"],
  glass: ["#08190f", "#4f7a70"],
  trim: ["#0b1a14", "#34493f"],
  dark: ["#06110c", "#16281f"],
  lamp: ["#56716b", "#eef6f2"],
  tail: ["#4a1714", "#d9705f"],
  amber: ["#5a3510", "#f0a54e"],
  plate: ["#b9c7bf", "#f1f6ef"],
  chrome: ["#6d847b", "#eef4f0"],
  carbon: ["#0c1511", "#3d4a44"],
  tyre: ["#070f0b", "#22322b"],
  rim: ["#5a706a", "#d3e1da"],
  rimDark: ["#0d1814", "#41504a"],
  line: ["#1d3a44", "#1d3a44"],
  lineLight: ["#c9dde4", "#c9dde4"],
};

// ---------- curves ----------

/** Monotone cubic interpolation (Fritsch-Carlson) through points sorted by x: no overshoot. */
export function curve(points: Pt2[]): (x: number) => number {
  const n = points.length;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const d: number[] = [];
  for (let i = 0; i < n - 1; i += 1) d.push((ys[i + 1]! - ys[i]!) / (xs[i + 1]! - xs[i]!));
  const m: number[] = [d[0]!];
  for (let i = 1; i < n - 1; i += 1) m.push(d[i - 1]! * d[i]! <= 0 ? 0 : (d[i - 1]! + d[i]!) / 2);
  m.push(d[n - 2]!);
  for (let i = 0; i < n - 1; i += 1) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i]! / d[i]!;
    const b = m[i + 1]! / d[i]!;
    const h = a * a + b * b;
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]!; m[i + 1] = t * b * d[i]!; }
  }
  return (x: number) => {
    if (x <= xs[0]!) return ys[0]!;
    if (x >= xs[n - 1]!) return ys[n - 1]!;
    let i = 0;
    while (x > xs[i + 1]!) i += 1;
    const h = xs[i + 1]! - xs[i]!;
    const t = (x - xs[i]!) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i]! + (t3 - 2 * t2 + t) * h * m[i]!
      + (-2 * t3 + 3 * t2) * ys[i + 1]! + (t3 - t2) * h * m[i + 1]!;
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => { const c = clamp01(t); return c * c * (3 - 2 * c); };

// ---------- the model ----------

interface Face { pts: Vec3[]; n: Vec3; paint: Paint; side: number; k: number; s: number }
interface Decal { pts: Vec3[]; n: Vec3; paint: Paint; open: boolean }
interface Part { faces: { pts: Vec3[]; n: Vec3 }[]; paint: Paint; c: Vec3 }
interface Wheel { x: number; y: number; r: number; width: number; side: number; arch: Vec3[] }

export interface CarModel {
  spec: CarSpec;
  faces: Face[];
  decals: Decal[];
  parts: Part[];
  wheels: Wheel[];
  footprint: Vec3[];
  /** A point of the skin seen from the side, for notes and dimensions. */
  skin: (x: number, z: number, side?: number) => Vec3;
  topAt: (x: number) => number;
  halfWidthAt: (x: number) => number;
}

function sub(a: Vec3, b: Vec3): Vec3 { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a: Vec3, b: Vec3): Vec3 { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot(a: Vec3, b: Vec3): number { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function norm(a: Vec3): Vec3 { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function centroid(pts: readonly Vec3[]): Vec3 {
  let x = 0; let y = 0; let z = 0;
  for (const p of pts) { x += p[0]; y += p[1]; z += p[2]; }
  return [x / pts.length, y / pts.length, z / pts.length];
}
function newell(pts: readonly Vec3[]): Vec3 {
  let nx = 0; let ny = 0; let nz = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i]!; const b = pts[(i + 1) % pts.length]!;
    nx += (a[1] - b[1]) * (a[2] + b[2]);
    ny += (a[2] - b[2]) * (a[0] + b[0]);
    nz += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return norm([nx, ny, nz]);
}
/** The face normal, turned to point away from `inside`. */
function outward(pts: Vec3[], inside: Vec3): { pts: Vec3[]; n: Vec3 } {
  const n = newell(pts);
  if (dot(n, sub(centroid(pts), inside)) < 0) {
    const rev = [...pts].reverse();
    return { pts: rev, n: [-n[0], -n[1], -n[2]] };
  }
  return { pts, n };
}

function inPolygon(x: number, z: number, poly: Pt2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, zi] = poly[i]!; const [xj, zj] = poly[j]!;
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function buildCar(spec: CarSpec): CarModel {
  const L = spec.length;
  const topAt = curve(spec.top);
  const botAt = curve(spec.bottom);
  const beltAt = curve(spec.belt);
  const halfWidthAt = curve(spec.width);
  const ghFull = Math.max(...spec.top.map(([x, z]) => z - beltAt(x)));

  /** Half section at x: points from the bottom center (0) round the right side to the top center (9). */
  const section = (x: number): Pt2[] => {
    const zb = botAt(x);
    const zt = topAt(x);
    const zl = Math.min(beltAt(x), zt - 12);
    const hw = halfWidthAt(x);
    const gh = zt - zl;
    const f = smooth(gh / (ghFull * 0.75));
    const rf = 1 - (1 - spec.tumble) * f;
    const lo = zl - zb;
    return [
      [0, zb + 8],
      [hw * 0.8, zb],
      [hw * 0.965, zb + lo * 0.16],
      [hw, zb + lo * 0.48],
      [hw * 0.99, zb + lo * 0.82],
      [hw * 0.965, zl],
      [hw * lerp(0.93, rf, f), zl + gh * lerp(0.5, 0.86, f)],
      [hw * lerp(0.8, rf * 0.93, f), zl + gh * lerp(0.82, 0.965, f)],
      [hw * lerp(0.42, rf * 0.56, f), zl + gh * 0.995],
      [0, zt],
    ];
  };

  /** Half width of the skin at height z, or -1 above or below the body. */
  const widthAtZ = (x: number, z: number): number => {
    const s = section(x);
    if (z < s[1]![1] || z > s[9]![1]) return -1;
    for (let i = 1; i < 9; i += 1) {
      const a = s[i]!; const b = s[i + 1]!;
      if (z <= b[1]) return lerp(a[0], b[0], (z - a[1]) / (b[1] - a[1] || 1));
    }
    return 0;
  };
  const inside = (x: number, y: number, z: number) => x >= 0 && x <= L && Math.abs(y) <= widthAtZ(x, z);
  const skin = (x: number, z: number, side = 1): Vec3 => {
    const zz = Math.min(Math.max(z, botAt(x) + 1), topAt(x) - 1);
    return [x, side * Math.max(0, widthAtZ(x, zz)), z];
  };

  /** First point of the skin hit along a ray, or null. */
  const cast = (from: Vec3, dir: Vec3, reach: number): Vec3 | null => {
    const step = 6;
    let prev = 0;
    for (let t = 0; t <= reach; t += step) {
      const p: Vec3 = [from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t];
      if (inside(p[0], p[1], p[2])) {
        let lo = prev; let hi = t;
        for (let i = 0; i < 10; i += 1) {
          const mid = (lo + hi) / 2;
          if (inside(from[0] + dir[0] * mid, from[1] + dir[1] * mid, from[2] + dir[2] * mid)) hi = mid; else lo = mid;
        }
        return [from[0] + dir[0] * hi, from[1] + dir[1] * hi, from[2] + dir[2] * hi];
      }
      prev = t;
    }
    return null;
  };

  const place = (on: DecalSpec["on"], u: number, v: number, side: number): Vec3 | null => {
    if (on === "side") return skin(u, v, side);
    if (on === "front") return cast([-5, u * side, v], [1, 0, 0], L / 2);
    if (on === "rear") return cast([L + 5, u * side, v], [-1, 0, 0], L / 2);
    return cast([u, v * side, 2000], [0, 0, -1], 2000);
  };
  const hint = (on: DecalSpec["on"], side: number): Vec3 =>
    on === "side" ? [0, side, 0] : on === "front" ? [-1, 0, 0] : on === "rear" ? [1, 0, 0] : [0, 0, 1];

  // stations: an even spread, the keys, and the ends
  const xs = new Set<number>([0, L, ...spec.keys]);
  for (let i = 1; i < 44; i += 1) xs.add(Math.round((L * i) / 44));
  for (const w of spec.wheels) { xs.add(w.x - w.arch); xs.add(w.x + w.arch); }
  const stations = [...xs].filter((x) => x >= 0 && x <= L).sort((a, b) => a - b);
  const rings = stations.map((x) => section(x));

  const faces: Face[] = [];
  const paintOf = (x: number, z: number, k: number): Paint => {
    for (const zone of spec.zones) if (x >= zone.x0 && x <= zone.x1 && k >= zone.kmin && k <= zone.kmax) return zone.paint;
    if (k === 5 && inPolygon(x, z, spec.dlo)) return "glass";
    return "body";
  };
  for (let s = 0; s < stations.length - 1; s += 1) {
    const x0 = stations[s]!; const x1 = stations[s + 1]!;
    const a = rings[s]!; const b = rings[s + 1]!;
    for (let k = 0; k < 9; k += 1) {
      for (const side of [1, -1]) {
        const quad: Vec3[] = [
          [x0, a[k]![0] * side, a[k]![1]], [x1, b[k]![0] * side, b[k]![1]],
          [x1, b[k + 1]![0] * side, b[k + 1]![1]], [x0, a[k + 1]![0] * side, a[k + 1]![1]],
        ];
        const mid = (x0 + x1) / 2;
        const axis: Vec3 = [mid, 0, (botAt(mid) + topAt(mid)) / 2];
        const o = outward(quad, axis);
        const c = centroid(quad);
        faces.push({ ...o, paint: paintOf(c[0], c[2], k), side, k, s });
      }
    }
  }
  for (const [i, sign] of [[0, -1], [stations.length - 1, 1]] as const) {
    const ring = rings[i]!; const x = stations[i]!;
    const pts: Vec3[] = [...ring.map(([w, z]): Vec3 => [x, w, z]), ...ring.slice(1, -1).reverse().map(([w, z]): Vec3 => [x, -w, z])];
    const o = outward(pts, [x - sign * 100, 0, (botAt(x) + topAt(x)) / 2]);
    faces.push({ ...o, paint: "body", side: 0, k: -1, s: i });
  }

  // decals, subdivided so they bend with the skin
  const decals: Decal[] = [];
  const dense = (pts: Pt2[], open: boolean): Pt2[] => {
    const out: Pt2[] = [];
    const n = open ? pts.length - 1 : pts.length;
    for (let i = 0; i < n; i += 1) {
      const a = pts[i]!; const b = pts[(i + 1) % pts.length]!;
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 70));
      for (let j = 0; j < steps; j += 1) out.push([lerp(a[0], b[0], j / steps), lerp(a[1], b[1], j / steps)]);
    }
    if (open) out.push(pts[pts.length - 1]!);
    return out;
  };
  const addDecal = (d: DecalSpec) => {
    for (const side of d.mirror === false ? [1] : [1, -1]) {
      const placed = dense(d.pts, !!d.open).map(([u, v]) => place(d.on, u, v, side));
      if (placed.some((p) => p === null)) continue;
      const pts = placed as Vec3[];
      const cu = d.pts.reduce((a, p) => a + p[0], 0) / d.pts.length;
      const cv = d.pts.reduce((a, p) => a + p[1], 0) / d.pts.length;
      const p0 = place(d.on, cu, cv, side); const pu = place(d.on, cu + 20, cv, side); const pv = place(d.on, cu, cv + 20, side);
      let n: Vec3 = hint(d.on, side);
      if (p0 && pu && pv) {
        const c = norm(cross(sub(pu, p0), sub(pv, p0)));
        n = dot(c, n) < 0 ? [-c[0], -c[1], -c[2]] : c;
      }
      decals.push({ pts, n, paint: d.paint, open: !!d.open });
    }
  };

  // wheel arches first, under every other decal
  const wheels: Wheel[] = [];
  for (const w of spec.wheels) {
    for (const side of [1, -1]) {
      const arc: Pt2[] = [];
      for (let i = 0; i <= 24; i += 1) {
        const a = Math.PI * (i / 24);
        arc.push([w.x + w.arch * Math.cos(a), w.r + w.arch * 0.94 * Math.sin(a)]);
      }
      const archPts = arc.map(([x, z]) => skin(x, z, side));
      decals.push({ pts: [...archPts, skin(w.x - w.arch, botAt(w.x - w.arch), side), skin(w.x + w.arch, botAt(w.x + w.arch), side)].reverse(), n: [0, side, 0], paint: "dark", open: false });
      const y = side * (halfWidthAt(w.x) - 45);
      const opening: Vec3[] = [...archPts, [w.x - w.arch, y, -20], [w.x + w.arch, y, -20]];
      wheels.push({ x: w.x, y, r: w.r, width: w.width, side, arch: opening.reverse() });
    }
  }
  for (const d of spec.decals) addDecal(d);

  const parts: Part[] = [];
  for (const p of spec.parts) {
    for (const side of p.mirror === false ? [1] : [1, -1]) {
      const at = (a: number, u: number, v: number): Vec3 =>
        p.axis === "x" ? [a, u * side, v] : p.axis === "y" ? [u, a * side, v] : [u, v * side, a];
      const rings3 = p.sections.map(({ at: a, rect: [u0, u1, v0, v1] }) => [at(a, u0, v0), at(a, u1, v0), at(a, u1, v1), at(a, u0, v1)]);
      const all = rings3.flat();
      const c = centroid(all);
      const fs: { pts: Vec3[]; n: Vec3 }[] = [];
      for (let i = 0; i < rings3.length - 1; i += 1) {
        for (let j = 0; j < 4; j += 1) {
          const q = [rings3[i]![j]!, rings3[i]![(j + 1) % 4]!, rings3[i + 1]![(j + 1) % 4]!, rings3[i + 1]![j]!];
          fs.push(outward(q, c));
        }
      }
      fs.push(outward([...rings3[0]!], c), outward([...rings3[rings3.length - 1]!], c));
      parts.push({ faces: fs, paint: p.paint, c });
    }
  }

  const footprint: Vec3[] = [];
  for (const x of stations) { const hw = halfWidthAt(x) * 1.03; footprint.push([x, hw, 0], [x, -hw, 0]); }

  return { spec, faces, decals, parts, wheels, footprint, skin, topAt, halfWidthAt };
}

// ---------- drawing ----------

export interface View {
  /** Turn round the vertical axis, in degrees: 0 shows the left side, nose on the left. */
  yaw: number;
  /** Camera height, in degrees: 0 is a true elevation. */
  pitch: number;
  /** Pixels per millimetre. */
  scale: number;
  /** Screen point under the middle of the car, on the ground. */
  cx: number;
  cy: number;
  /** Shift along the car's own axis, in mm (the drive-in). */
  roll?: number;
  /** Wheel turn, in radians. */
  spin?: number;
  /** Fewer tones and no wheel details, for small drawings. */
  lean?: boolean;
}

export interface Camera {
  project: (p: Vec3) => [number, number];
  depth: (p: Vec3) => number;
  rotate: (n: Vec3) => Vec3;
  facing: (n: Vec3) => boolean;
}

export function camera(model: CarModel, v: View): Camera {
  const t = (v.yaw * Math.PI) / 180;
  const p = (v.pitch * Math.PI) / 180;
  const ct = Math.cos(t); const st = Math.sin(t); const cp = Math.cos(p); const sp = Math.sin(p);
  const mid = model.spec.length / 2 - (v.roll ?? 0);
  const rotate = (n: Vec3): Vec3 => [n[0] * ct - n[1] * st, n[0] * st + n[1] * ct, n[2]];
  return {
    rotate,
    project: ([x, y, z]) => {
      const [x1, y1] = rotate([x - mid, y, z]);
      return [v.cx + v.scale * x1, v.cy - v.scale * (z * cp + y1 * sp)];
    },
    depth: ([x, y, z]) => { const [, y1] = rotate([x - mid, y, z]); return y1 * cp - z * sp; },
    facing: (n) => { const r = rotate(n); return r[1] * cp - r[2] * sp < -1e-4; },
  };
}

const LIGHT: Vec3 = norm([-0.8, -0.3, 0.55]);

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toneCache = new Map<string, string>();
let bodyRamp: readonly [string, string] = RAMPS.body;
function tone(paint: Paint, t: number, steps: number): string {
  const q = Math.round(clamp01(t) * steps) / steps;
  const [a, b] = paint === "body" ? bodyRamp : RAMPS[paint];
  const key = `${a}${b}${q}`;
  const hit = toneCache.get(key);
  if (hit) return hit;
  const ca = hex(a); const cb = hex(b);
  const c = `#${ca.map((x, i) => Math.round(lerp(x, cb[i]!, q)).toString(16).padStart(2, "0")).join("")}`;
  toneCache.set(key, c);
  return c;
}
function shade(cam: Camera, n: Vec3, paint: Paint, steps: number): string {
  const r = cam.rotate(n);
  const lambert = Math.max(0, dot(r, LIGHT));
  const sky = paint === "glass" ? Math.max(0, r[2]) * 0.35 : 0;
  return tone(paint, 0.1 + 0.9 * lambert + sky, steps);
}

const r1 = (n: number) => Math.round(n * 10) / 10;
function path(points: [number, number][], close = true): string {
  let d = "";
  for (let i = 0; i < points.length; i += 1) d += `${i ? "L" : "M"}${r1(points[i]![0])} ${r1(points[i]![1])}`;
  return close ? `${d}Z` : d;
}

/** Outline of the projected points: the drop shadow and the wheel treads. */
function hull(points: [number, number][]): [number, number][] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = []; const upper: [number, number][] = [];
  for (const p of pts) { while (lower.length >= 2 && turn(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop(); lower.push(p); }
  for (const p of pts.reverse()) { while (upper.length >= 2 && turn(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop(); upper.push(p); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function wheelSvg(cam: Camera, w: Wheel, v: View, steps: number, style: CarSpec["wheelStyle"]): string {
  const out: string[] = [];
  const spin = v.spin ?? 0;
  const ring = (y: number, rad: number, n = 30): Vec3[] => {
    const pts: Vec3[] = [];
    for (let i = 0; i < n; i += 1) { const a = (2 * Math.PI * i) / n; pts.push([w.x + rad * Math.cos(a), y, w.r + rad * Math.sin(a)]); }
    return pts;
  };
  const yOut = w.y; const yIn = w.y - w.side * w.width;
  const outerN: Vec3 = [0, w.side, 0];
  const tread = hull([...ring(yOut, w.r), ...ring(yIn, w.r)].map(cam.project));
  out.push(`<path fill="${tone("tyre", 0.25, steps)}" d="${path(tread)}"/>`);
  if (!cam.facing(outerN)) return out.join("");
  const face = (pts: Vec3[], paint: Paint, t?: number) =>
    `<path fill="${t === undefined ? shade(cam, outerN, paint, steps) : tone(paint, t, steps)}" d="${path(pts.map(cam.project))}"/>`;
  const at = (rad: number, a: number, dy = 0): Vec3 => [w.x + rad * Math.cos(a), yOut + w.side * dy, w.r + rad * Math.sin(a)];
  out.push(face(ring(yOut, w.r), "tyre", 0.45));
  const rim = w.r * 0.66;
  if (style === "alloy") {
    out.push(face(ring(yOut + w.side * 4, rim), "rimDark", 0.05));
    for (let i = 0; i < 5; i += 1) {
      for (const twin of [-0.17, 0.17]) {
        const a = spin + (2 * Math.PI * i) / 5 + twin;
        out.push(face([at(rim * 0.26, a - 0.16, 8), at(rim * 0.97, a - 0.11, 8), at(rim * 0.97, a + 0.11, 8), at(rim * 0.26, a + 0.16, 8)], "rim"));
      }
    }
    out.push(face(ring(yOut + w.side * 9, rim * 0.28, 14), "rim", 0.9));
  } else if (style === "spokes") {
    out.push(face(ring(yOut + w.side * 4, rim), "rimDark", 0.1));
    if (!v.lean) out.push(face(Array.from({ length: 10 }, (_, i) => at(rim * 0.78, 2.2 + (i / 9) * 1.3, 5)), "tail", 0.8));
    for (let i = 0; i < 7; i += 1) {
      const a = spin + (2 * Math.PI * i) / 7;
      out.push(face([at(rim * 0.2, a - 0.32, 8), at(rim * 0.96, a - 0.09, 8), at(rim * 0.96, a + 0.09, 8), at(rim * 0.2, a + 0.32, 8)], "rimDark", 0.9));
    }
    out.push(face(ring(yOut + w.side * 10, rim * 0.18, 12), "rimDark", 0.5));
  } else if (style === "turbine") {
    out.push(face(ring(yOut + w.side * 4, rim), "rim"));
    if (!v.lean) {
      for (let i = 0; i < 14; i += 1) {
        const a = spin + (2 * Math.PI * i) / 14;
        out.push(`<path fill="none" stroke="${tone("rim", 0.25, steps)}" stroke-width="${r1(Math.max(0.6, v.scale * 10))}" d="${path([at(rim * 0.36, a, 6), at(rim * 0.7, a + 0.14, 6), at(rim * 0.92, a + 0.2, 6)].map(cam.project), false)}"/>`);
      }
    }
    out.push(face(ring(yOut + w.side * 8, rim * 0.3, 14), "rim", 0.95));
  } else {
    out.push(face(ring(yOut + w.side * 4, rim * 1.02), "rim"));
    if (!v.lean) {
      for (let i = 0; i < 10; i += 1) {
        const a = spin + (2 * Math.PI * i) / 10;
        out.push(face([at(rim * 0.48, a - 0.07, 7), at(rim * 0.9, a - 0.1, 7), at(rim * 0.9, a + 0.1, 7), at(rim * 0.48, a + 0.07, 7)], "rim", 0.2));
      }
    }
    out.push(face(ring(yOut + w.side * 9, rim * 0.26, 14), "rim", 0.95));
  }
  return out.join("");
}

function partSvg(cam: Camera, part: Part, steps: number): string {
  return part.faces
    .filter((f) => cam.facing(f.n))
    .sort((a, b) => cam.depth(centroid(b.pts)) - cam.depth(centroid(a.pts)))
    .map((f) => { const c = shade(cam, f.n, part.paint, steps); return `<path fill="${c}" stroke="${c}" stroke-width=".5" d="${path(f.pts.map(cam.project))}"/>`; })
    .join("");
}

/** The car as SVG: drop shadow, far wheels and parts, body, decals, near wheels and parts. */
export function renderCar(model: CarModel, v: View, id: string): string {
  const cam = camera(model, v);
  const steps = v.lean ? 6 : 10;
  bodyRamp = model.spec.colour;
  const out: string[] = [];

  const shadow = hull(model.footprint.map((p) => cam.project(p)));
  out.push(`<path class="car-shadow" d="${path(shadow)}"/>`);

  // a wheel or a part sits behind the body when it hangs off the side turned away from the camera
  const behind = (c: Vec3) => Math.abs(c[1]) > 200 && !cam.facing([0, Math.sign(c[1]), 0]);
  const nearWheels = model.wheels.filter((w) => !behind([w.x, w.y, w.r]));
  for (const w of model.wheels) if (behind([w.x, w.y, w.r])) out.push(wheelSvg(cam, w, v, steps, model.spec.wheelStyle));
  for (const p of model.parts) if (behind(p.c)) out.push(partSvg(cam, p, steps));

  // body: visible faces only; the loft is convex enough that they never overlap. Neighbouring
  // quads of one strip with the same tone are merged into one polygon.
  const body: string[] = [];
  const visible = model.faces.filter((f) => cam.facing(f.n));
  const byStrip = new Map<string, { f: Face; c: string }[]>();
  for (const f of visible) {
    const c = shade(cam, f.n, f.paint, steps);
    if (f.k < 0) { body.push(`<path fill="${c}" stroke="${c}" stroke-width=".6" d="${path(f.pts.map(cam.project))}"/>`); continue; }
    const key = `${f.k}:${f.side}`;
    const list = byStrip.get(key) ?? [];
    list.push({ f, c });
    byStrip.set(key, list);
  }
  for (const list of byStrip.values()) {
    list.sort((a, b) => a.f.s - b.f.s);
    let run: { f: Face; c: string }[] = [];
    const flush = () => {
      if (!run.length) return;
      // a strip quad is [x0 lo, x1 lo, x1 hi, x0 hi] in some order: rebuild the run's outline
      const lo: Vec3[] = []; const hi: Vec3[] = [];
      for (const { f } of run) {
        const sorted = [...f.pts].sort((a, b) => a[0] - b[0] || a[2] - b[2]);
        const [a0, a1, b0, b1] = sorted as [Vec3, Vec3, Vec3, Vec3];
        if (!lo.length) { lo.push(a0); hi.push(a1); }
        lo.push(b0); hi.push(b1);
      }
      const c = run[0]!.c;
      body.push(`<path fill="${c}" stroke="${c}" stroke-width=".6" d="${path([...lo, ...hi.reverse()].map(cam.project))}"/>`);
      run = [];
    };
    for (const item of list) {
      const last = run[run.length - 1];
      if (last && (last.c !== item.c || last.f.s + 1 !== item.f.s)) flush();
      run.push(item);
    }
    flush();
  }
  out.push(`<g filter="url(#${id}-ink)">${body.join("")}`);

  for (const d of model.decals) {
    if (!cam.facing(d.n)) continue;
    const pts = d.pts.map(cam.project);
    if (d.open) {
      const c = tone(d.paint, 1, steps);
      out.push(`<path fill="none" stroke="${c}" stroke-width="${r1(Math.max(0.7, v.scale * 9))}" stroke-linecap="round" d="${path(pts, false)}"/>`);
    } else {
      out.push(`<path fill="${shade(cam, d.n, d.paint, steps)}" d="${path(pts)}"/>`);
    }
  }
  out.push("</g>");

  for (const p of model.parts) if (!behind(p.c)) out.push(partSvg(cam, p, steps));
  nearWheels.forEach((w, i) => {
    const clip = `${id}-arch${i}`;
    out.push(`<clipPath id="${clip}"><path d="${path(w.arch.map(cam.project))}"/></clipPath><g clip-path="url(#${clip})">${wheelSvg(cam, w, v, steps, model.spec.wheelStyle)}</g>`);
  });
  return out.join("");
}

/** The filter that inks the body's outline; once per SVG. */
export function inkFilter(id: string): string {
  return `<filter id="${id}-ink" x="-5%" y="-5%" width="110%" height="110%"><feMorphology in="SourceAlpha" operator="dilate" radius="1" result="d"/><feFlood flood-color="#08150f"/><feComposite in2="d" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
}
