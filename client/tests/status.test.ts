import { describe, expect, test } from "bun:test";
import { nantesTime, statusAt } from "../src/lib/status";

const when = (day: number, hhmm: string): string => {
  const [h, m] = hhmm.split(":").map(Number);
  return statusAt({ day, minutes: h * 60 + m });
};

describe("statusAt", () => {
  test("follows the crontab on the strength page", () => {
    expect(when(1, "06:30")).toBe("lifting, lower body");
    expect(when(4, "07:44")).toBe("lifting, lower body");
    expect(when(2, "06:45")).toBe("lifting, upper body");
    expect(when(5, "07:00")).toBe("lifting, upper body");
    expect(when(3, "06:45")).toBe("off the desk");
    expect(when(6, "07:00")).toBe("on the long run");
    expect(when(0, "20:10")).toBe("deciding on a deload");
  });

  test("keeps office hours on weekdays only", () => {
    expect(when(3, "09:00")).toBe("at the desk");
    expect(when(3, "12:45")).toBe("at lunch");
    expect(when(3, "17:59")).toBe("at the desk");
    expect(when(3, "18:00")).toBe("off the desk");
    expect(when(6, "10:00")).toBe("off the desk");
  });

  test("sleeps from 23:00 to 06:30", () => {
    expect(when(3, "23:00")).toBe("asleep");
    expect(when(3, "06:29")).toBe("asleep");
    expect(when(1, "00:00")).toBe("asleep");
  });
});

describe("nantesTime", () => {
  test("reads the Paris clock, summer and winter", () => {
    // 2026-07-06 is a Monday: 04:30 UTC is 06:30 in Nantes (UTC+2)
    expect(nantesTime(new Date("2026-07-06T04:30:00Z"))).toEqual({ day: 1, minutes: 390, time: "06:30" });
    // 2026-12-11 is a Friday: 23:15 UTC is 00:15 on Saturday in Nantes (UTC+1)
    expect(nantesTime(new Date("2026-12-11T23:15:00Z"))).toEqual({ day: 6, minutes: 15, time: "00:15" });
  });
});
