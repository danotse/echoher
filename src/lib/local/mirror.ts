import { gregorianDayIn } from "@/lib/ethiopian-date";
import { vaultTags, type Rating, type VaultItem } from "./private-tools";

const DAY = 86_400_000;
const WEEK = 7 * DAY;
const calendarKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function mondayOf(date: Date): string {
  const { year, month, day } = gregorianDayIn(date);
  const start = new Date(Date.UTC(year, month - 1, day));
  return calendarKey(start.getTime() - ((start.getUTCDay() + 6) % 7) * DAY);
}

export function buildMirror(today: Date, ratings: Record<string, Rating>, items: VaultItem[]) {
  const current = mondayOf(today);
  const start = Date.parse(current);
  const weeks = Array.from({ length: 8 }, (_, index) => {
    const date = calendarKey(start - (7 - index) * WEEK);
    return { date, rating: ratings[date] };
  });
  const recentWeeks = weeks.slice(-3).map(({ date }) => date);
  const tagged = new Map(recentWeeks.map((date) => [date, new Set<VaultItem["tags"][number]>()]));
  for (const item of items) {
    if (item.kind !== "note" || item.tags.length === 0) continue;
    const bucket = tagged.get(mondayOf(new Date(item.createdAt)));
    if (bucket) for (const tag of item.tags) bucket.add(tag);
  }
  const mentions = vaultTags.map((tag) => ({
    tag,
    count: Array.from(tagged.values()).filter((week) => week.has(tag)).length,
  }));
  const mostOften = mentions.reduce((best, item) => item.count > best.count ? item : best);
  const recorded = weeks.flatMap(({ rating }) => rating ? [rating] : []);
  const latest = recorded.at(-1);
  const previous = recorded.at(-2);
  const change: "higher" | "lower" | "same" | "single" | "missing" = latest && previous
    ? latest > previous ? "higher" : latest < previous ? "lower" : "same"
    : latest ? "single" : "missing";
  return { current, weeks, mostOften, change };
}
