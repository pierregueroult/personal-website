// The activity grid on the cover, from the snapshot tools/activity.ts writes (`bun run activity`).
import ACTIVITY from "../data/activity.json";

/** Contributions per day, Monday first, 52 weeks; -1 for the days after the snapshot. */
const days: number[] = ACTIVITY.days;

/** One digit per day for the grid: 0 for none, 1 to 4 by quartile of the active days, - for days to come. */
export function activityLevels(): string {
  const active = days.filter((count) => count > 0).sort((a, b) => a - b);
  const cut = [0.25, 0.5, 0.75].map((q) => active[Math.floor(q * (active.length - 1))] ?? 0);
  return days.map((count) => (count < 0 ? "-" : count === 0 ? "0" : String(1 + cut.filter((limit) => count > limit).length))).join("");
}

export function activityStats(): { total: number; active: number; busiest: number; streak: number } {
  let streak = 0;
  let run = 0;
  for (const count of days) {
    run = count > 0 ? run + 1 : 0;
    streak = Math.max(streak, run);
  }
  return {
    total: days.reduce((sum, count) => sum + Math.max(count, 0), 0),
    active: days.filter((count) => count > 0).length,
    busiest: Math.max(0, ...days),
    streak,
  };
}
