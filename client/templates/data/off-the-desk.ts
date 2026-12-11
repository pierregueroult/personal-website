// Shapes of off-the-desk.json, as the chart scripts read it. Types only.
// Rows are plain number arrays because that is how TypeScript infers JSON arrays;
// the comments give the meaning of each column.

export interface Lift {
  label: string;
  best: number;
  /** one value per month, January first, in kg */
  series: number[];
}

export interface StrengthData {
  months: string[];
  bodyweight: number;
  lifts: Record<string, Lift>;
}

/** [tank number, day of the year, km on the tank, L/100 km, odometer] */
export type FillRow = number[];

export interface DrivingData {
  odoStart: number;
  odoNow: number;
  fills: FillRow[];
}

/** [km, unused here, elapsed minutes, pace in min/km, heart rate in bpm], one row every 200 m */
export type RacePoint = number[];

/** [week number, km, runs] */
export type WeekRow = number[];

export interface RunningData {
  race: {
    name: string;
    date: string;
    /** finish time in minutes */
    time: number;
    points: RacePoint[];
    /** km marks of the water stations */
    water: number[];
  };
  weeks: WeekRow[];
}
