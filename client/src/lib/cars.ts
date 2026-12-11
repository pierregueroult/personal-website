// The three cars of the driving chapter, in millimetres: x from the front bumper, z from the
// ground, y across (positive on the right). Outlines come from the makers' dimensions and from
// photographs; details are placed by eye.
import type { CarSpec, DecalSpec, PartSpec } from "./car-model";

const mirror = (x0: number, x1: number, z0: number, z1: number, y0: number, reach: number): PartSpec => ({
  axis: "y",
  paint: "body",
  sections: [
    { at: y0, rect: [x0 + 40, x1 - 10, z0 + 15, z1 - 25] },
    { at: y0 + reach * 0.55, rect: [x0, x1, z0, z1] },
    { at: y0 + reach, rect: [x0 + 25, x1 - 5, z0 + 10, z1 - 10] },
  ],
});

const circle = (cu: number, cv: number, r: number, n = 18, squash = 1): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return [cu + r * Math.cos(a), cv + r * squash * Math.sin(a)];
  });

const line = (on: DecalSpec["on"], pts: [number, number][], paint: DecalSpec["paint"] = "line", mirrored = true): DecalSpec =>
  ({ on, pts, paint, open: true, mirror: mirrored });

/** Volkswagen Polo IV (9N3), five doors, 2006, in metallic blue on alloys: 3,916 x 1,650 x 1,467, wheelbase 2,465. */
export const POLO: CarSpec = {
  length: 3916,
  colour: ["#0f2f57", "#8cc2f2"],
  top: [
    [0, 560], [35, 690], [110, 790], [300, 840], [600, 880], [900, 915], [1060, 945],
    [1420, 1200], [1790, 1432], [2000, 1458], [2350, 1467], [2900, 1450], [3300, 1418],
    [3470, 1392], [3560, 1330], [3680, 1180], [3790, 1030], [3860, 995], [3916, 960],
  ],
  bottom: [[0, 330], [70, 245], [300, 225], [3600, 235], [3860, 290], [3916, 340]],
  belt: [
    [0, 540], [35, 660], [110, 760], [600, 850], [1060, 930], [2300, 975], [3300, 1015],
    [3520, 1020], [3770, 1000], [3916, 945],
  ],
  width: [[0, 680], [60, 755], [200, 800], [500, 822], [2000, 825], [3400, 820], [3800, 790], [3916, 735]],
  tumble: 0.8,
  dlo: [[1090, 930], [1770, 1405], [2850, 1405], [3130, 1380], [3300, 1270], [3330, 1000]],
  zones: [
    { x0: 1060, x1: 1795, kmin: 7, kmax: 8, paint: "glass" },
    { x0: 3480, x1: 3790, kmin: 7, kmax: 8, paint: "glass" },
    { x0: 2245, x1: 2330, kmin: 5, kmax: 5, paint: "trim" },
    { x0: 3005, x1: 3040, kmin: 5, kmax: 5, paint: "trim" },
  ],
  keys: [1060, 1795, 2245, 2330, 3005, 3040, 3480, 3790],
  wheels: [{ x: 740, r: 290, width: 185, arch: 345 }, { x: 3205, r: 290, width: 185, arch: 345 }],
  wheelStyle: "alloy",
  decals: [
    // front: the 2005 facelift's V grille, big lamps with twin lenses, the bumper strip
    { on: "front", pts: [[-330, 795], [330, 795], [300, 640], [0, 600], [-300, 640]], paint: "trim", mirror: false },
    line("front", [[-310, 755], [310, 755]], "chrome", false),
    line("front", [[-295, 710], [295, 710]], "chrome", false),
    line("front", [[-250, 665], [250, 665]], "chrome", false),
    { on: "front", pts: circle(0, 718, 62), paint: "chrome", mirror: false },
    { on: "front", pts: [[355, 800], [600, 800], [770, 770], [800, 700], [690, 640], [430, 635], [345, 700]], paint: "lamp" },
    { on: "front", pts: circle(470, 718, 58), paint: "chrome" },
    { on: "front", pts: circle(640, 712, 46), paint: "chrome" },
    { on: "front", pts: [[300, 610], [790, 615], [790, 570], [300, 568]], paint: "trim" },
    { on: "front", pts: [[-260, 590], [260, 590], [260, 480], [-260, 480]], paint: "plate", mirror: false },
    { on: "front", pts: [[-430, 455], [430, 455], [400, 345], [-400, 345]], paint: "trim", mirror: false },
    { on: "front", pts: [[520, 470], [730, 485], [710, 400], [540, 385]], paint: "trim" },
    { on: "front", pts: circle(625, 435, 38), paint: "lamp" },
    // side: doors, handles, the rubbing strip, the fuel flap on the right
    line("side", [[1170, 935], [1165, 650], [1180, 300]]),
    line("side", [[2250, 975], [2262, 650], [2270, 290]]),
    line("side", [[3175, 1030], [3170, 760], [3070, 610]]),
    { on: "side", pts: [[2130, 905], [2240, 905], [2240, 935], [2130, 935]], paint: "trim" },
    { on: "side", pts: [[3020, 925], [3125, 925], [3125, 955], [3020, 955]], paint: "trim" },
    { on: "side", pts: [[1240, 545], [3060, 585], [3060, 625], [1240, 585]], paint: "trim" },
    { on: "side", pts: circle(3470, 925, 68), paint: "line", mirror: false, open: true },
    // rear: tall lamps in the pillars, the badge, the plate
    { on: "rear", pts: [[540, 1010], [790, 990], [805, 790], [610, 800]], paint: "tail" },
    { on: "rear", pts: circle(0, 905, 58), paint: "chrome", mirror: false },
    { on: "rear", pts: [[-260, 820], [260, 820], [260, 715], [-260, 715]], paint: "plate", mirror: false },
    { on: "rear", pts: [[-700, 470], [700, 470], [700, 440], [-700, 440]], paint: "trim", mirror: false },
    // top: the wipers
    line("top", [[1110, -110], [1225, 520]], "trim", false),
    line("top", [[1105, -660], [1215, -60]], "trim", false),
  ],
  parts: [
    mirror(1300, 1440, 955, 1075, 760, 190),
    { axis: "z", paint: "trim", mirror: false, sections: [{ at: 1445, rect: [2060, 2075, -6, 6] }, { at: 1690, rect: [2200, 2210, -3, 3] }] },
  ],
};

/** Alpine A610 Turbo, 1992: 4,415 x 1,760 x 1,185, wheelbase 2,340. A wedge with pop-up lamps. */
export const A610: CarSpec = {
  length: 4415,
  colour: ["#0e1d3e", "#7f9fe0"],
  top: [
    [0, 470], [60, 560], [300, 635], [800, 735], [1280, 818], [1330, 830], [2030, 1170],
    [2250, 1185], [2480, 1178], [2750, 1140], [3300, 1050], [3800, 975], [4080, 958],
    [4200, 975], [4290, 950], [4415, 895],
  ],
  bottom: [[0, 330], [100, 225], [300, 185], [4150, 220], [4415, 330]],
  belt: [
    [0, 450], [60, 540], [300, 612], [800, 712], [1330, 818], [2000, 880], [3050, 960],
    [3800, 960], [4080, 945], [4415, 880],
  ],
  width: [[0, 640], [100, 790], [400, 860], [1500, 880], [3500, 880], [4300, 860], [4415, 820]],
  tumble: 0.7,
  dlo: [[1360, 830], [2040, 1150], [2560, 1148], [3080, 1010], [3080, 960]],
  zones: [
    { x0: 1330, x1: 2045, kmin: 7, kmax: 8, paint: "glass" },
    { x0: 2680, x1: 3820, kmin: 6, kmax: 8, paint: "glass" },
    { x0: 2560, x1: 2600, kmin: 5, kmax: 5, paint: "trim" },
  ],
  keys: [1330, 2045, 2560, 2600, 2680, 3080, 3820],
  wheels: [{ x: 960, r: 300, width: 205, arch: 350 }, { x: 3300, r: 312, width: 245, arch: 360 }],
  wheelStyle: "turbine",
  decals: [
    // nose: the lamps hide under flaps on the bonnet; only indicators in the bumper
    { on: "top", pts: [[210, 330], [560, 330], [560, 760], [250, 760]], paint: "dark" },
    { on: "front", pts: [[420, 578], [650, 578], [650, 518], [430, 515]], paint: "lamp" },
    { on: "front", pts: [[650, 578], [810, 568], [805, 515], [650, 518]], paint: "amber" },
    { on: "front", pts: [[-290, 565], [290, 565], [290, 475], [-290, 475]], paint: "plate", mirror: false },
    { on: "front", pts: [[-680, 410], [680, 410], [640, 330], [-640, 330]], paint: "trim", mirror: false },
    { on: "top", pts: circle(70, 0, 32), paint: "chrome", mirror: false },
    // side: door, the intake behind it, the waist crease
    line("side", [[1500, 828], [1515, 520], [1540, 260]]),
    line("side", [[2700, 935], [2695, 600], [2690, 250]]),
    { on: "side", pts: [[2520, 860], [2640, 865], [2640, 890], [2520, 885]], paint: "trim" },
    { on: "side", pts: [[2730, 650], [2935, 670], [2935, 470], [2750, 455]], paint: "dark" },
    line("side", [[2745, 600], [2930, 615]], "trim"),
    line("side", [[2748, 545], [2930, 560]], "trim"),
    line("side", [[2752, 495], [2930, 505]], "trim"),
    line("side", [[1260, 600], [2700, 640]]),
    // tail: a full-width band of lamps round a black panel
    { on: "rear", pts: [[330, 835], [860, 822], [870, 700], [330, 700]], paint: "tail" },
    { on: "rear", pts: [[330, 835], [520, 832], [520, 700], [330, 700]], paint: "amber" },
    { on: "rear", pts: [[-330, 835], [330, 835], [330, 700], [-330, 700]], paint: "trim", mirror: false },
    { on: "rear", pts: [[-280, 645], [280, 645], [280, 545], [-280, 545]], paint: "plate", mirror: false },
    { on: "rear", pts: circle(470, 390, 42), paint: "chrome" },
    line("top", [[1360, -100], [1470, 560]], "trim", false),
    line("top", [[1355, -640], [1460, -40]], "trim", false),
  ],
  parts: [mirror(1430, 1560, 850, 945, 800, 150)],
};

/** Alpine A110 R, 2023, in white: 4,255 x 1,798 x 1,238, wheelbase 2,419. Carbon roof, cover, wheels and wing. */
export const A110R: CarSpec = {
  length: 4255,
  colour: ["#4b5a60", "#f4f8f9"],
  top: [
    [0, 430], [40, 560], [150, 640], [400, 690], [800, 750], [1230, 830], [1270, 842],
    [1940, 1225], [2180, 1238], [2450, 1228], [2700, 1180], [3300, 1030], [3720, 945],
    [3960, 925], [4150, 912], [4255, 850],
  ],
  bottom: [[0, 250], [80, 165], [400, 150], [4000, 190], [4180, 240], [4255, 300]],
  belt: [
    [0, 410], [40, 540], [150, 618], [800, 728], [1270, 840], [2200, 880], [2700, 905],
    [3300, 925], [3960, 905], [4255, 835],
  ],
  width: [[0, 600], [100, 760], [400, 860], [900, 893], [2000, 885], [3200, 899], [4100, 860], [4255, 780]],
  tumble: 0.7,
  dlo: [[1330, 850], [1900, 1170], [2160, 1215], [2420, 1195], [2620, 1080], [2720, 915], [2550, 885]],
  zones: [
    { x0: 1270, x1: 1945, kmin: 7, kmax: 8, paint: "glass" },
    { x0: 1945, x1: 3730, kmin: 7, kmax: 8, paint: "carbon" },
  ],
  keys: [1270, 1945, 3730],
  wheels: [{ x: 862, r: 315, width: 215, arch: 360 }, { x: 3281, r: 318, width: 245, arch: 365 }],
  wheelStyle: "spokes",
  decals: [
    // face: round lamps with the X, a slim grille, a wide mouth, the carbon blade
    { on: "front", pts: circle(610, 520, 88, 18, 0.85), paint: "lamp" },
    line("front", [[555, 470], [665, 570]], "trim"),
    line("front", [[555, 570], [665, 470]], "trim"),
    { on: "front", pts: [[-170, 615], [170, 615], [140, 565], [-140, 565]], paint: "trim", mirror: false },
    { on: "front", pts: [[-520, 455], [520, 455], [560, 300], [-560, 300]], paint: "trim", mirror: false },
    { on: "front", pts: [[-250, 440], [250, 440], [250, 345], [-250, 345]], paint: "plate", mirror: false },
    { on: "front", pts: [[620, 445], [820, 470], [820, 330], [650, 305]], paint: "trim" },
    { on: "front", pts: [[-870, 255], [870, 255], [890, 190], [-890, 190]], paint: "carbon", mirror: false },
    { on: "top", pts: circle(120, 0, 30), paint: "chrome", mirror: false },
    // flank: door, flush handle, the scoop ahead of the rear wheel, carbon skirt
    line("side", [[1335, 845], [1335, 520], [1345, 230]]),
    line("side", [[2620, 900], [2622, 560], [2640, 230]]),
    { on: "side", pts: [[2380, 800], [2500, 802], [2500, 822], [2380, 820]], paint: "trim" },
    { on: "side", pts: [[2720, 830], [3020, 790], [3080, 690], [2860, 640], [2700, 730]], paint: "dark" },
    { on: "side", pts: [[1230, 245], [2900, 255], [2900, 180], [1230, 170]], paint: "carbon" },
    // tail: thin X lamps, a big diffuser, the centre exhaust
    { on: "rear", pts: [[260, 835], [850, 812], [858, 768], [260, 790]], paint: "tail" },
    { on: "rear", pts: [[-640, 345], [640, 345], [720, 215], [-720, 215]], paint: "carbon", mirror: false },
    { on: "rear", pts: [[-260, 655], [260, 655], [260, 555], [-260, 555]], paint: "plate", mirror: false },
    { on: "rear", pts: circle(0, 395, 55), paint: "dark", mirror: false },
    // top: louvres in the carbon cover, the wipers
    ...[3120, 3200, 3280, 3360, 3440].map((x) => line("top", [[x, -430], [x, 430]], "lineLight", false)),
    line("top", [[1300, -100], [1405, 540]], "trim", false),
  ],
  parts: [
    mirror(1430, 1570, 880, 965, 820, 160),
    // swan-neck wing: the plane, its end plates, two necks
    { axis: "y", paint: "carbon", mirror: false, sections: [{ at: -760, rect: [3700, 4060, 1095, 1125] }, { at: 760, rect: [3700, 4060, 1095, 1125] }] },
    { axis: "y", paint: "carbon", sections: [{ at: 745, rect: [3690, 4080, 1010, 1150] }, { at: 775, rect: [3690, 4080, 1010, 1150] }] },
    { axis: "z", paint: "carbon", sections: [{ at: 930, rect: [3900, 3990, 300, 330] }, { at: 1135, rect: [3780, 3860, 300, 330] }] },
  ],
};
