// The Polo's odometer, read off the dial. Add a row to READINGS each time you read it, oldest
// first: the mileage chart draws them as a solid line, and the odometer and the "driven" tile
// of the driving chapter read the last one.

export interface Reading {
  /** YYYY-MM-DD */
  date: string;
  km: number;
}

/** The dial on the day I bought the car. The month is a guess: there is no paperwork. */
export const BOUGHT: Reading = { date: "2024-01-15", km: 175000 };

/** Real readings, from the first one on. Nothing was written down between BOUGHT and the first. */
export const READINGS: Reading[] = [
  { date: "2026-12-11", km: 200000 },
];

export const LATEST: Reading = READINGS.at(-1) ?? BOUGHT;
