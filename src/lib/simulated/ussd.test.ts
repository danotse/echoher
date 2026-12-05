import { describe, expect, it } from "vitest";
import { services } from "@/content";
import { ussdReply, ussdServices, type UssdState } from "./ussd";

const home: UssdState = { screen: "home" };

describe("ussd menu", () => {
  it("walks learn → lesson → back", () => {
    const lessons = ussdReply(home, "1", 5).state;
    expect(lessons).toEqual({ screen: "lessons" });
    const lesson = ussdReply(lessons, "2", 5).state;
    expect(lesson).toEqual({ screen: "lesson", index: 1 });
    expect(ussdReply(lesson, "0", 5).state).toEqual({ screen: "lessons" });
    expect(ussdReply(lesson, "00", 5).state).toEqual(home);
  });

  it("finds help by area", () => {
    const areas = ussdReply(home, "2", 5).state;
    expect(ussdReply(areas, "2", 5).state).toEqual({ screen: "services", area: "addis" });
  });

  it("calls 7711 and ends the session", () => {
    const call = ussdReply(home, "3", 5).state;
    expect(ussdReply(call, "1", 5).state).toEqual({ screen: "ended", dial: true });
  });

  it("keeps the screen on an invalid reply", () => {
    expect(ussdReply(home, "9", 5)).toEqual({ state: home, invalid: true });
    expect(ussdReply({ screen: "lessons" }, "6", 5).invalid).toBe(true);
  });

  it("lists at most four services, nearest first", () => {
    const list = ussdServices(services, "adama");
    expect(list.length).toBeLessThanOrEqual(4);
    const km = list.map((s) => s.distanceKm.adama ?? 0);
    expect([...km].sort((a, b) => a - b)).toEqual(km);
  });
});
