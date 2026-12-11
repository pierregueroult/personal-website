// What Pierre is probably doing at a given time in Paris, read from his usual week.
// A guess drawn from a schedule, never a live signal.

/** Weekday (0 is Sunday) and minutes since midnight, read on the Paris clock. */
export interface LocalTime {
  day: number;
  minutes: number;
  /** "06:45" */
  time: string;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const at = (hours: number, minutes = 0): number => hours * 60 + minutes;

export function parisTime(date: Date): LocalTime {
  const parts = new Intl.DateTimeFormat("en-GB", {
    weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Paris",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? "";
  const hours = Number(part("hour"));
  const minutes = Number(part("minute"));
  return { day: DAYS.indexOf(part("weekday")), minutes: at(hours, minutes), time: `${part("hour")}:${part("minute")}` };
}

/** One stretch of the day: it starts at `from` (minutes) and lasts until the next one. */
interface Slot {
  from: number;
  status: string;
}

/** Monday to Friday. */
const WEEKDAY: Slot[] = [
  { from: at(0), status: "asleep" },
  { from: at(5, 45), status: "getting ready for the day" },
  { from: at(6, 15), status: "at the gym" },
  { from: at(7, 45), status: "commuting" },
  { from: at(8, 30), status: "getting a coffee before work" },
  { from: at(9), status: "working at Altelis" },
  { from: at(12, 30), status: "at lunch" },
  { from: at(14), status: "working at Altelis" },
  { from: at(18), status: "commuting" },
  { from: at(19), status: "off the desk" },
  { from: at(22), status: "reading or watching videos" },
  { from: at(22, 30), status: "asleep" },
];

/** Saturday and Sunday keep the same nights. */
const WEEKEND: Slot[] = [
  { from: at(0), status: "asleep" },
  { from: at(5, 45), status: "off the desk" },
  { from: at(22), status: "reading or watching videos" },
  { from: at(22, 30), status: "asleep" },
];

export function statusAt({ day, minutes }: Pick<LocalTime, "day" | "minutes">): string {
  const slots = day >= 1 && day <= 5 ? WEEKDAY : WEEKEND;
  return slots.filter((slot) => slot.from <= minutes).at(-1)?.status ?? "asleep";
}
