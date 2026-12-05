import { describe, expect, it } from "vitest";
import {
  ethiopianDayOf,
  isEthiopianLeapYear,
  isValidEthiopianDate,
  toEthiopian,
  toGregorian,
} from "./ethiopian-date";

const anchors: Array<[[number, number, number], [number, number, number]]> = [
  // [gregorian y-m-d], [ethiopian y-m-d]
  [[2026, 12, 5], [2019, 3, 26]], // hackathon day
  [[2026, 9, 11], [2019, 1, 1]], // Enkutatash
  [[2027, 1, 7], [2019, 4, 29]], // Genna
  [[2027, 9, 11], [2019, 13, 6]], // Pagume 6 in an Ethiopian leap year
  [[2027, 9, 12], [2020, 1, 1]],
  [[2023, 9, 11], [2015, 13, 6]],
  [[2023, 9, 12], [2016, 1, 1]],
  [[2024, 9, 11], [2017, 1, 1]],
  [[2000, 1, 1], [1992, 4, 22]],
  [[1974, 9, 11], [1967, 1, 1]],
];

describe("ethiopian-date", () => {
  it.each(anchors)("gregorian %j ↔ ethiopian %j", ([gy, gm, gd], [ey, em, ed]) => {
    expect(toEthiopian({ year: gy, month: gm, day: gd })).toEqual({ year: ey, month: em, day: ed });
    expect(toGregorian({ year: ey, month: em, day: ed })).toEqual({ year: gy, month: gm, day: gd });
  });

  it("round-trips every day from 1900 to 2100", () => {
    const start = Date.UTC(1900, 0, 1);
    const end = Date.UTC(2100, 11, 31);
    for (let t = start; t <= end; t += 86_400_000) {
      const d = new Date(t);
      const g = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
      const e = toEthiopian(g);
      expect(isValidEthiopianDate(e)).toBe(true);
      expect(toGregorian(e)).toEqual(g);
    }
  });

  it("knows leap years and Pagume length", () => {
    expect(isEthiopianLeapYear(2019)).toBe(true);
    expect(isEthiopianLeapYear(2018)).toBe(false);
    expect(isValidEthiopianDate({ year: 2019, month: 13, day: 6 })).toBe(true);
    expect(isValidEthiopianDate({ year: 2018, month: 13, day: 6 })).toBe(false);
    expect(() => toGregorian({ year: 2018, month: 13, day: 6 })).toThrow(RangeError);
  });

  it("uses the Addis Ababa calendar day", () => {
    // 22:30 UTC on Dec 4 is already Dec 5 in Addis Ababa (UTC+3).
    expect(ethiopianDayOf(new Date(Date.UTC(2026, 11, 4, 22, 30)))).toEqual({
      year: 2019,
      month: 3,
      day: 26,
    });
  });
});
