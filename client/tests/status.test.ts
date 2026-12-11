import { describe, expect, test } from "bun:test";
import { parisTime, statusAt } from "../src/lib/status";

const when = (day: number, hhmm: string): string => {
  const [h, m] = hhmm.split(":").map(Number);
  return statusAt({ day, minutes: h * 60 + m });
};

describe("statusAt", () => {
  test("follows the weekday schedule, Monday to Friday", () => {
    expect(when(1, "05:44")).toBe("asleep");
    expect(when(1, "05:45")).toBe("getting ready for the day");
    expect(when(1, "06:15")).toBe("at the gym");
    expect(when(5, "07:44")).toBe("at the gym");
    expect(when(3, "07:45")).toBe("commuting");
    expect(when(3, "08:30")).toBe("getting a coffee before work");
    expect(when(3, "09:00")).toBe("working at Altelis");
    expect(when(3, "12:30")).toBe("at lunch");
    expect(when(3, "14:00")).toBe("working at Altelis");
    expect(when(3, "18:00")).toBe("commuting");
    expect(when(3, "19:00")).toBe("off the desk");
    expect(when(3, "22:00")).toBe("reading or watching videos");
    expect(when(3, "22:30")).toBe("asleep");
    expect(when(3, "23:59")).toBe("asleep");
  });

  test("keeps the weekend off the desk, with the same nights", () => {
    expect(when(6, "07:00")).toBe("off the desk");
    expect(when(0, "10:00")).toBe("off the desk");
    expect(when(0, "22:15")).toBe("reading or watching videos");
    expect(when(6, "03:00")).toBe("asleep");
  });
});

describe("parisTime", () => {
  test("reads the Paris clock, summer and winter", () => {
    // 2026-07-06 is a Monday: 04:30 UTC is 06:30 in Paris (UTC+2)
    expect(parisTime(new Date("2026-07-06T04:30:00Z"))).toEqual({ day: 1, minutes: 390, time: "06:30" });
    // 2026-12-11 is a Friday: 23:15 UTC is 00:15 on Saturday in Paris (UTC+1)
    expect(parisTime(new Date("2026-12-11T23:15:00Z"))).toEqual({ day: 6, minutes: 15, time: "00:15" });
  });
});
