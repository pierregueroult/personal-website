// The exploration chapter's photos, from the originals in client/photos/ (not in the repo) to the
// published copies in public/photos/: <id>.jpg, 1600 px on the long side with a small copyright
// line, and <id>-s.jpg, the 640 px contact print. Every copy loses the original's metadata (the
// exact GPS position, the camera serial) and gets the copyright, the credit, the usage terms and
// an identifier in XMP, plus a JPEG comment. What the page shows goes to src/data/exploration.json,
// with the position rounded to two decimals, about a kilometre.
// Needs ImageMagick 7 (`magick`). Run `bun run photos`, then commit public/photos and the JSON.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { SHOTS, type PublishedShot, type Shot, type ShotExif } from "../src/data/exploration";

const SITE = "https://pierre.engineering";
const AUTHOR = "Pierre Guéroult";
const ORIGINALS = fileURLToPath(new URL("../photos/", import.meta.url));
const PUBLIC = fileURLToPath(new URL("../public/photos/", import.meta.url));
const OUT = new URL("../src/data/exploration.json", import.meta.url);
// the copyright line on the large copy; PHOTOS_FONT points at another TrueType font off macOS
const FONT = process.env.PHOTOS_FONT ?? "/System/Library/Fonts/Menlo.ttc";

const magick = (args: string[]): string => execFileSync("magick", args, { encoding: "utf8" });

/** "35/1" or "2736/100" or "8" as a number. */
function rational(value: string): number {
  const [n, d] = value.split("/").map(Number);
  return d ? n / d : n;
}

/** "49/1, 42/1, 2736/100" and its reference ("N", "W") as signed degrees. */
function degrees(dms: string, ref: string): number {
  const [d = 0, m = 0, s = 0] = dms.split(",").map((part) => rational(part.trim()));
  const value = d + m / 60 + s / 3600;
  return ref === "S" || ref === "W" ? -value : value;
}

/** The fields of the original's EXIF that the page shows; what is missing stays undefined. */
function readExif(file: string): Partial<ShotExif> {
  // every EXIF tag as "exif:Name=value", one per line: a missing tag is just not listed
  const tags = new Map(magick(["identify", "-format", "%[EXIF:*]", `${file}[0]`]).split("\n").flatMap((line) => {
    const match = /^exif:([A-Za-z]+)=(.*)$/.exec(line.trim());
    return match ? [[match[1], match[2].trim()] as const] : [];
  }));
  const tag = (name: string): string => tags.get(name) ?? "";
  const [date, make, model, lens, focal, fnumber, exposure] = ["DateTimeOriginal", "Make", "Model", "LensModel", "FocalLength", "FNumber", "ExposureTime"].map(tag);
  const iso = tag("PhotographicSensitivity") || tag("ISOSpeedRatings");
  const [lat, latRef, lon, lonRef] = ["GPSLatitude", "GPSLatitudeRef", "GPSLongitude", "GPSLongitudeRef"].map(tag);
  const exif: Partial<ShotExif> = {};
  if (date) exif.taken = date.replace(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}).*$/, "$1-$2-$3T$4");
  if (model) exif.camera = model.startsWith(make) ? model : `${make} ${model}`.trim();
  if (lens) exif.lens = lens;
  if (focal) exif.focal = Math.round(rational(focal) * 10) / 10;
  if (fnumber) exif.aperture = Math.round(rational(fnumber) * 10) / 10;
  if (exposure) {
    const seconds = rational(exposure);
    exif.shutter = seconds >= 1 ? `${seconds}` : `1/${Math.round(1 / seconds)}`;
  }
  if (iso) exif.iso = Number(iso);
  if (lat && lon) {
    exif.lat = degrees(lat, latRef);
    exif.lon = degrees(lon, lonRef);
  }
  return exif;
}

const xml = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The rights packet every published copy carries (IPTC Core and PLUS fields, in XMP). */
function xmpPacket(shot: Shot, exif: ShotExif, documentId: string): string {
  const year = exif.taken.slice(0, 4);
  const rights = `© ${year} ${AUTHOR}. All rights reserved.`;
  const terms = "All rights reserved. No reuse, copy or training use without written permission.";
  return `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" xmlns:Iptc4xmpCore="http://iptc.org/std/Iptc4xmpCore/1.0/xmlns/" xmlns:plus="http://ns.useplus.org/ldf/xmp/1.0/" xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/">
<dc:creator><rdf:Seq><rdf:li>${xml(AUTHOR)}</rdf:li></rdf:Seq></dc:creator>
<dc:rights><rdf:Alt><rdf:li xml:lang="x-default">${xml(rights)}</rdf:li></rdf:Alt></dc:rights>
<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xml(`${shot.title}, ${shot.place}`)}</rdf:li></rdf:Alt></dc:title>
<dc:identifier>${SITE}/photos/${shot.id}.jpg</dc:identifier>
<xmpRights:Marked>True</xmpRights:Marked>
<xmpRights:WebStatement>${SITE}/off-the-desk/exploration#shot-${shot.id}</xmpRights:WebStatement>
<xmpRights:UsageTerms><rdf:Alt><rdf:li xml:lang="x-default">${xml(terms)}</rdf:li></rdf:Alt></xmpRights:UsageTerms>
<photoshop:Credit>${xml(`${AUTHOR}, pierre.engineering`)}</photoshop:Credit>
<photoshop:DateCreated>${exif.taken}</photoshop:DateCreated>
<Iptc4xmpCore:CreatorContactInfo rdf:parseType="Resource"><Iptc4xmpCore:CiUrlWork>${SITE}/contact</Iptc4xmpCore:CiUrlWork></Iptc4xmpCore:CreatorContactInfo>
<plus:Licensor><rdf:Seq><rdf:li rdf:parseType="Resource"><plus:LicensorURL>${SITE}/contact</plus:LicensorURL></rdf:li></rdf:Seq></plus:Licensor>
<plus:DataMining>http://ns.useplus.org/ldf/vocab/DMI-PROHIBITED</plus:DataMining>
<xmpMM:DocumentID>pierre.engineering:${shot.id}:${documentId}</xmpMM:DocumentID>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
}

const REQUIRED: (keyof ShotExif)[] = ["taken", "lat", "lon"];

function publish(shot: Shot, work: string): PublishedShot {
  const original = join(ORIGINALS, shot.file);
  if (!existsSync(FONT)) throw new Error(`photos: no font at ${FONT}; set PHOTOS_FONT`);
  if (!existsSync(original)) throw new Error(`photos: ${shot.file} is not in client/photos/`);
  const exif = { ...readExif(original), ...shot.exif } as ShotExif;
  const missing = REQUIRED.filter((key) => exif[key] === undefined || exif[key] === "");
  if (missing.length) throw new Error(`photos: ${shot.file} has no ${missing.join(", ")}; add it to its entry's exif`);
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(exif.taken)) throw new Error(`photos: ${shot.file}: taken "${exif.taken}" is not YYYY-MM-DD[THH:MM]`);

  const documentId = createHash("sha256").update(readFileSync(original)).digest("hex").slice(0, 16);
  const packet = join(work, `${shot.id}.xmp`);
  writeFileSync(packet, xmpPacket(shot, exif, documentId));
  const comment = `© ${exif.taken.slice(0, 4)} ${AUTHOR}. All rights reserved. ${SITE}/photos/${shot.id}.jpg`;
  const common = ["-auto-orient", "-strip", "-colorspace", "sRGB", "-interlace", "JPEG", "-sampling-factor", "4:2:0"];
  const large = join(PUBLIC, `${shot.id}.jpg`);
  magick([original, ...common, "-resize", "1600x1600>", "-quality", "82",
    "-font", FONT, "-gravity", "SouthWest", "-fill", "#ffffffb3", "-pointsize", "18", "-annotate", "+20+16", `© ${AUTHOR}, pierre.engineering`,
    "-profile", packet, "-set", "comment", comment, large]);
  magick([original, ...common, "-resize", "640x640>", "-quality", "74", "-profile", packet, "-set", "comment", comment, join(PUBLIC, `${shot.id}-s.jpg`)]);

  const [width, height] = magick(["identify", "-format", "%w %h", large]).split(" ").map(Number);
  const bytes = readFileSync(large);
  const round = (n: number): number => Math.round(n * 100) / 100;
  return {
    id: shot.id, title: shot.title, place: shot.place, ...(shot.note ? { note: shot.note } : {}), sample: shot.sample ?? false,
    taken: exif.taken, camera: exif.camera, lens: exif.lens, focal: exif.focal, aperture: exif.aperture, shutter: exif.shutter, iso: exif.iso,
    lat: round(exif.lat), lon: round(exif.lon),
    width, height, bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

const ids = new Set<string>();
for (const shot of SHOTS) {
  if (!/^[a-z0-9-]+$/.test(shot.id) || ids.has(shot.id)) throw new Error(`photos: "${shot.id}" must be unique, in a-z, 0-9 and -`);
  ids.add(shot.id);
}
const work = mkdtempSync(join(tmpdir(), "photos-"));
try {
  const published = SHOTS.map((shot) => publish(shot, work));
  // copies of photos taken off the roll go too
  for (const file of readdirSync(PUBLIC)) {
    if (!ids.has(file.replace(/(-s)?\.jpg$/, ""))) unlinkSync(join(PUBLIC, file));
  }
  writeFileSync(OUT, `${JSON.stringify(published, null, 2)}\n`);
  console.log(`photos: ${published.length} published`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
