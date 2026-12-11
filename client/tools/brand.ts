// Renders the brand pieces with a headless Chrome: the LinkedIn banner (brand/linkedin-banner.png)
// and the email signature image (public/brand/signature.png, served by the site).
// The banner gets the exploded desk of /uses, read from the page, so both stay the same drawing.
// Run with `bun run brand`. Set CHROME to the browser binary if it is not in the default place.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const brand = (name: string): string => fileURLToPath(new URL(`../brand/${name}`, import.meta.url));

interface Piece { template: string; out: string; width: number; height: number; scale: number }

const PIECES: Piece[] = [
  { template: "linkedin-banner.html", out: brand("linkedin-banner.png"), width: 1584, height: 396, scale: 1 },
  { template: "signature-card.html", out: fileURLToPath(new URL("../public/brand/signature.png", import.meta.url)), width: 600, height: 150, scale: 2 },
];

function deskDrawing(): string {
  const page = readFileSync(new URL("../src/pages/uses.astro", import.meta.url), "utf8");
  const start = page.indexOf('<svg viewBox="0 0 820 720"');
  const end = page.indexOf("</svg>", start);
  if (start < 0 || end < 0) throw new Error("The exploded desk was not found in src/pages/uses.astro");
  return page.slice(start, end + "</svg>".length);
}

function render(piece: Piece, desk: string): void {
  // a sibling file, so the relative links to brand.css and the fonts still resolve
  const page = brand(`.render-${piece.template}`);
  writeFileSync(page, readFileSync(brand(piece.template), "utf8").replace("<!-- desk -->", desk));
  mkdirSync(fileURLToPath(new URL(".", `file://${piece.out}`)), { recursive: true });
  try {
    execFileSync(CHROME, [
      "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
      `--window-size=${piece.width},${piece.height}`, `--force-device-scale-factor=${piece.scale}`,
      "--virtual-time-budget=4000", `--screenshot=${piece.out}`, `file://${page}`,
    ], { stdio: "ignore" });
  } finally {
    rmSync(page, { force: true });
  }
  console.log(`brand: ${piece.template} -> ${piece.out}`);
}

const desk = deskDrawing();
for (const piece of PIECES) render(piece, desk);
