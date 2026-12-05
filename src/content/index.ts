import amLessons from "./am/lessons.json";
import omLessons from "./om/lessons.json";
import enLessons from "./en/lessons.json";
import amJourneys from "./am/journeys.json";
import omJourneys from "./om/journeys.json";
import enJourneys from "./en/journeys.json";
import amScenarios from "./am/scenarios.json";
import omScenarios from "./om/scenarios.json";
import enScenarios from "./en/scenarios.json";
import amCrisis from "./am/crisis.json";
import omCrisis from "./om/crisis.json";
import enCrisis from "./en/crisis.json";
import amConfidentiality from "./am/confidentiality.json";
import omConfidentiality from "./om/confidentiality.json";
import enConfidentiality from "./en/confidentiality.json";
import rawServices from "./directory.json";
import { z } from "zod";
import { confidentialitySchema, crisisTextSchema, journeySchema, lessonSchema, scenarioSchema, serviceSchema, situationIds, type Journey, type Lesson, type Scenario, type Service, type Situation } from "./schema";
import { locales, type Locale } from "@/i18n/config";

const validateList = <T>(schema: z.ZodType<T>, value: unknown, label: string): T[] => {
  const parsed = z.array(schema).parse(value);
  const ids = parsed.map((item) => (item as { id: string }).id);
  if (new Set(ids).size !== ids.length) throw new Error(`Duplicate ${label} content id`);
  return parsed;
};
const lessons = { am: validateList(lessonSchema, amLessons, "lesson"), om: validateList(lessonSchema, omLessons, "lesson"), en: validateList(lessonSchema, enLessons, "lesson") };
const journeys = { am: validateList(journeySchema, amJourneys, "journey"), om: validateList(journeySchema, omJourneys, "journey"), en: validateList(journeySchema, enJourneys, "journey") };
const scenarios = { am: validateList(scenarioSchema, amScenarios, "scenario"), om: validateList(scenarioSchema, omScenarios, "scenario"), en: validateList(scenarioSchema, enScenarios, "scenario") };
export const services: Service[] = serviceSchema.array().parse(rawServices);
export const crisisText = { am: crisisTextSchema.parse(amCrisis), om: crisisTextSchema.parse(omCrisis), en: crisisTextSchema.parse(enCrisis) };
export const confidentialityNotice = { am: confidentialitySchema.parse(amConfidentiality), om: confidentialitySchema.parse(omConfidentiality), en: confidentialitySchema.parse(enConfidentiality) };

function localized<T extends { id: string }>(sets: Record<string, T[]>, id: string, locale: "am" | "om" | "en"): T | undefined {
  return sets[locale].find((item) => item.id === id) ?? sets.am.find((item) => item.id === id) ?? sets.en.find((item) => item.id === id);
}
export const getLesson = (id: string, locale: "am" | "om" | "en" = "am"): Lesson | undefined => localized(lessons, id, locale);
export const getJourney = (id: string, locale: "am" | "om" | "en" = "am"): Journey | undefined => localized(journeys, id, locale);
export const getScenario = (id: string, locale: "am" | "om" | "en" = "am"): Scenario | undefined => localized(scenarios, id, locale);
export const listLessons = (locale: Locale = "am", situation: Situation | null = null) =>
  lessons[locale].filter((item) => !situation || item.situations.includes(situation));
export const listScenarios = (locale: Locale = "am", situation: Situation | null = null) =>
  scenarios[locale].filter((item) => !situation || item.situations.includes(situation));

for (const locale of locales) {
  for (const lesson of lessons[locale]) {
    const linked = lesson.scenarioIds.map((id) => scenarios[locale].find((item) => item.id === id));
    if (linked.some((item) => !item) || lesson.situations.some((situation) =>
      !linked.some((item) => item?.situations.includes(situation)))) {
      throw new Error(`Missing lesson questions for ${locale}:${lesson.id}`);
    }
  }
  for (const situation of situationIds) {
    if (!listLessons(locale, situation).length || !listScenarios(locale, situation).length) {
      throw new Error(`Missing learning content for ${locale}:${situation}`);
    }
  }
}
export const listServices = (situation?: string): Service[] => services.filter((service) => !situation || service.situations.includes(situation as Service["situations"][number]));
/** IDs accepted as curated AI suggestions; includes lesson, journey, and scenario IDs. */
export const contentIdIndex = new Set([...lessons.en, ...journeys.en, ...scenarios.en].map(({ id }) => id));
export const contentIds = [...contentIdIndex];
