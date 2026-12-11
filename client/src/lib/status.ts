// What Noé is probably doing at a given time in Nantes. It follows the crontab printed on
// /off-the-desk/strength (lifts at 06:30, the long run on Saturday at 07:00) and office hours.
// A guess drawn from a schedule, never a live signal.

/** Weekday (0 is Sunday) and minutes since midnight, read on the Nantes clock. */
export interface LocalTime {
  day: number;
  minutes: number;
  /** "06:45" */
  time: string;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const at = (hours: number, minutes = 0): number => hours * 60 + minutes;

export function nantesTime(date: Date): LocalTime {
  const parts = new Intl.DateTimeFormat("en-GB", {
    weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Paris",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? "";
  const hours = Number(part("hour"));
  const minutes = Number(part("minute"));
  return { day: DAYS.indexOf(part("weekday")), minutes: at(hours, minutes), time: `${part("hour")}:${part("minute")}` };
}

export function statusAt({ day, minutes }: Pick<LocalTime, "day" | "minutes">): string {
  const weekday = day >= 1 && day <= 5;
  if (minutes < at(6, 30) || minutes >= at(23)) return "asleep";
  if ((day === 1 || day === 4) && minutes < at(7, 45)) return "lifting, lower body";
  if ((day === 2 || day === 5) && minutes < at(7, 45)) return "lifting, upper body";
  if (day === 6 && minutes >= at(7) && minutes < at(9, 30)) return "on the long run";
  if (day === 0 && minutes >= at(20) && minutes < at(20, 30)) return "deciding on a deload";
  if (weekday && minutes >= at(12, 30) && minutes < at(13, 30)) return "at lunch";
  if (weekday && minutes >= at(9) && minutes < at(18)) return "at the desk";
  return "off the desk";
}
