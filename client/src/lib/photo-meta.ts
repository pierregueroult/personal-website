// How the exploration chapter writes a photo's metadata, the same on the contact sheet (at build
// time) and in the side panel (in the browser).
import roll from "../data/exploration.json";
import type { PublishedShot } from "../data/exploration";

export type Photo = PublishedShot;
export const ROLL: Photo[] = roll;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "05", the frame's place on the roll, oldest first. */
export const frameNumber = (index: number): string => String(index + 1).padStart(2, "0");

/** "4 October 2025", from the local time the camera wrote. */
export function takenDay(taken: string): string {
  const [year, month, day] = taken.slice(0, 10).split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** "4 October 2025, 17:55", or the day alone when the hour was lost */
export const takenAt = (taken: string): string => (taken.length > 10 ? `${takenDay(taken)}, ${taken.slice(11, 16)}` : takenDay(taken));

/** What a copy stripped of its EXIF no longer says. */
export const UNKNOWN = "not recorded";

/** "49.93° N, 1.08° E": already rounded to two decimals, about a kilometre. */
export const position = (photo: Photo): string =>
  `${Math.abs(photo.lat).toFixed(2)}° ${photo.lat < 0 ? "S" : "N"}, ${Math.abs(photo.lon).toFixed(2)}° ${photo.lon < 0 ? "W" : "E"}`;

/** "50 mm, f/4, 1/640 s, ISO 200", with only the parts that are known */
export function exposure(photo: Photo): string {
  const parts = [
    photo.focal === undefined ? "" : `${photo.focal} mm`,
    photo.aperture === undefined ? "" : `f/${photo.aperture}`,
    photo.shutter === undefined ? "" : `${photo.shutter} s`,
    photo.iso === undefined ? "" : `ISO ${photo.iso}`,
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : UNKNOWN;
}

/** "1600 × 1067 px, 48 KB" */
export const imageSize = (photo: Photo): string =>
  `${photo.width} × ${photo.height} px, ${Math.round(photo.bytes / 1024)} KB`;

export const rights = (photo: Photo): string => `© ${photo.taken.slice(0, 4)} Pierre Guéroult, all rights reserved`;

/** The place's first part, "Dieppe" for "Dieppe, Seine-Maritime". */
export const town = (photo: Photo): string => photo.place.split(",")[0];
