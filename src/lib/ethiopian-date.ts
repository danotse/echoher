// Gregorian ↔ Ethiopian calendar conversion via Julian Day Numbers.
// Ethiopian year: 12 months of 30 days + Pagume (5 days, 6 in a leap year).
// Ethiopian leap year: year % 4 === 3 (the year before a Gregorian leap year).
// Month names live in messages/<locale>/common.json (calendar.months), not here.

export type EthiopianDate = { year: number; month: number; day: number };
export type GregorianDate = { year: number; month: number; day: number };

// Offset used by the standard JDN conversion formulas for the Amete Mihret era.
const ETHIOPIAN_EPOCH = 1723856;

export const ADDIS_TIME_ZONE = "Africa/Addis_Ababa";

export function isEthiopianLeapYear(year: number): boolean {
  return ((year % 4) + 4) % 4 === 3;
}

export function daysInEthiopianMonth(year: number, month: number): number {
  if (month < 13) return 30;
  return isEthiopianLeapYear(year) ? 6 : 5;
}

function gregorianToJdn({ year, month, day }: GregorianDate): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

function jdnToGregorian(jdn: number): GregorianDate {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  return {
    day: e - Math.floor((153 * m + 2) / 5) + 1,
    month: m + 3 - 12 * Math.floor(m / 10),
    year: 100 * b + d - 4800 + Math.floor(m / 10),
  };
}

function ethiopianToJdn({ year, month, day }: EthiopianDate): number {
  return ETHIOPIAN_EPOCH + 365 + 365 * (year - 1) + Math.floor(year / 4) + 30 * month + day - 31;
}

function jdnToEthiopian(jdn: number): EthiopianDate {
  const offset = jdn - ETHIOPIAN_EPOCH;
  const r = ((offset % 1461) + 1461) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  return {
    year: 4 * Math.floor(offset / 1461) + Math.floor(r / 365) - Math.floor(r / 1460),
    month: Math.floor(n / 30) + 1,
    day: (n % 30) + 1,
  };
}

export function isValidEthiopianDate({ year, month, day }: EthiopianDate): boolean {
  return (
    Number.isInteger(year) &&
    Number.isInteger(month) &&
    Number.isInteger(day) &&
    month >= 1 &&
    month <= 13 &&
    day >= 1 &&
    day <= daysInEthiopianMonth(year, month)
  );
}

export function toEthiopian(date: GregorianDate): EthiopianDate {
  return jdnToEthiopian(gregorianToJdn(date));
}

export function toGregorian(date: EthiopianDate): GregorianDate {
  if (!isValidEthiopianDate(date)) {
    throw new RangeError(`Invalid Ethiopian date ${date.year}-${date.month}-${date.day}`);
  }
  return jdnToGregorian(ethiopianToJdn(date));
}

/** The calendar day of `instant` in a time zone (Addis Ababa by default), as a Gregorian date. */
export function gregorianDayIn(instant: Date, timeZone: string = ADDIS_TIME_ZONE): GregorianDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

/** The Ethiopian calendar day of `instant` in Addis Ababa. */
export function ethiopianDayOf(instant: Date, timeZone: string = ADDIS_TIME_ZONE): EthiopianDate {
  return toEthiopian(gregorianDayIn(instant, timeZone));
}
