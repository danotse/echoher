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
import amRights from "./am/rights.json";
import omRights from "./om/rights.json";
import enRights from "./en/rights.json";
import amElders from "./am/elders.json";
import omElders from "./om/elders.json";
import enElders from "./en/elders.json";
import amHelp from "./am/help.json";
import omHelp from "./om/help.json";
import enHelp from "./en/help.json";
import amHelper from "./am/helper.json";
import omHelper from "./om/helper.json";
import enHelper from "./en/helper.json";
import { z } from "zod";
import { confidentialitySchema, crisisTextSchema, guideSchema, helpContentSchema, helperCheckSchema, journeyIds, journeySchema, lessonSchema, scenarioSchema, serviceSchema, situationIds, type Journey, type Lesson, type Scenario, type Service, type Situation } from "./schema";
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
export const services: Service[] = validateList(serviceSchema, rawServices, "service");
export const rightsGuides = { am: guideSchema.parse(amRights), om: guideSchema.parse(omRights), en: guideSchema.parse(enRights) };
export const eldersGuides = { am: guideSchema.parse(amElders), om: guideSchema.parse(omElders), en: guideSchema.parse(enElders) };
export const helpContent = { am: helpContentSchema.parse(amHelp), om: helpContentSchema.parse(omHelp), en: helpContentSchema.parse(enHelp) };
export const helperCheck = { am: helperCheckSchema.parse(amHelper), om: helperCheckSchema.parse(omHelper), en: helperCheckSchema.parse(enHelper) };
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
  if (helperCheck[locale].questions.map(({ id }) => id).join() !== helperCheck.am.questions.map(({ id }) => id).join()) {
    throw new Error(`Helper questions out of step for ${locale}`);
  }
  for (const id of journeyIds) {
    if (journeys[locale].find((journey) => journey.id === id)?.steps.length !== 5) {
      throw new Error(`Expected five milestones for ${locale}:${id}`);
    }
  }
  for (const { serviceId } of helpContent[locale].featured) {
    if (!services.some((item) => item.id === serviceId)) throw new Error(`Missing featured service: ${serviceId}`);
  }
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
    if (!journeys[locale].some((item) => item.id !== "find-support" && item.situations.includes(situation)) ||
        !services.some((item) => item.situations.includes(situation))) {
      throw new Error(`Missing help content for ${locale}:${situation}`);
    }
  }
}
export const listServices = (situation?: string): Service[] => services.filter((service) => !situation || service.situations.includes(situation as Service["situations"][number]));
/** IDs accepted as curated AI suggestions; includes lesson, journey, and scenario IDs. */
export const contentIdIndex = new Set([...lessons.en, ...journeys.en, ...scenarios.en].map(({ id }) => id));
export const contentIds = [...contentIdIndex];
