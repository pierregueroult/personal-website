// Snapshot of the activity grid on the cover: contributions per day over the last 52 weeks, from
// GitHub (the contribution calendar, private contributions counted) plus the pushes to the
// work GitLab, one per push as GitLab's own calendar counts them. Only the daily totals are
// written: no repository, project or message.
// Run on a machine where `gh` and `glab` are logged in: `bun run activity`, then commit the JSON.
// The GitLab instance comes from GITLAB_HOST, kept out of the repo in client/.env (bun loads it).
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const GITLAB_HOST = process.env.GITLAB_HOST ?? "";
if (!GITLAB_HOST) throw new Error("Set GITLAB_HOST, the work GitLab instance, in client/.env");
const WEEKS = 52;
const OUT = new URL("../src/data/activity.json", import.meta.url);

const DAY = 86_400_000;
const iso = (date: Date): string => date.toISOString().slice(0, 10);

/** Monday of the first week shown, and the Sunday that ends the current week, in UTC days. */
function window(today: Date): { start: Date; end: Date } {
  const midnight = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const sinceMonday = (midnight.getUTCDay() + 6) % 7;
  const end = new Date(midnight.getTime() + (6 - sinceMonday) * DAY);
  const start = new Date(end.getTime() - (WEEKS * 7 - 1) * DAY);
  return { start, end };
}

function run(command: string, args: string[], env: Record<string, string> = {}): string {
  return execFileSync(command, args, { encoding: "utf8", env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 });
}

interface CalendarDay { date: string; contributionCount: number }

function github(start: Date, end: Date): Map<string, number> {
  const query = `query($from: DateTime!, $to: DateTime!) { viewer { contributionsCollection(from: $from, to: $to) {
    contributionCalendar { weeks { contributionDays { date contributionCount } } } } } }`;
  const out = run("gh", ["api", "graphql", "-f", `query=${query}`, "-f", `from=${start.toISOString()}`, "-f", `to=${new Date(end.getTime() + DAY - 1).toISOString()}`]);
  const weeks: { contributionDays: CalendarDay[] }[] = JSON.parse(out).data.viewer.contributionsCollection.contributionCalendar.weeks;
  return new Map(weeks.flatMap((week) => week.contributionDays.map((day): [string, number] => [day.date, day.contributionCount])));
}

interface PushEvent { created_at: string }

function gitlab(start: Date): Map<string, number> {
  const env = { GITLAB_HOST };
  const user: { id: number } = JSON.parse(run("glab", ["api", "user"], env));
  const days = new Map<string, number>();
  const after = iso(new Date(start.getTime() - DAY));
  for (let page = 1; ; page += 1) {
    const events: PushEvent[] = JSON.parse(run("glab", ["api", `users/${user.id}/events?action=pushed&after=${after}&per_page=100&page=${page}`], env));
    for (const event of events) {
      const date = event.created_at.slice(0, 10);
      days.set(date, (days.get(date) ?? 0) + 1);
    }
    if (events.length < 100) return days;
  }
}

const today = new Date();
const { start, end } = window(today);
const sources = [github(start, end), gitlab(start)];
const days: number[] = [];
for (let time = start.getTime(); time <= end.getTime(); time += DAY) {
  const date = iso(new Date(time));
  days.push(date > iso(today) ? -1 : sources.reduce((sum, source) => sum + (source.get(date) ?? 0), 0));
}
writeFileSync(OUT, `${JSON.stringify({ updated: iso(today), start: iso(start), days })}\n`);
console.info(`activity: ${days.filter((n) => n > 0).length} active days since ${iso(start)}, written to src/data/activity.json`);
