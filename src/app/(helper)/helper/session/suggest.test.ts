import { describe, expect, it } from "vitest";
import { helperCheck } from "@/content";
import { suggest } from "./suggest";

const questions = helperCheck.en.questions;

describe("helper suggestion", () => {
  it("is none when every answer is no", () => {
    const answers = Object.fromEntries(questions.map(({ id }) => [id, "no" as const]));
    expect(suggest(questions, answers)).toEqual({ level: "none", signs: [] });
  });

  it("lists yes and sometimes answers as support", () => {
    expect(suggest(questions, { money: "yes", watch: "sometimes", body: "no" })).toEqual({
      level: "support",
      signs: ["money", "watch"],
    });
  });

  it("is now when the urgent question is not no", () => {
    expect(suggest(questions, { tonight: "sometimes" }).level).toBe("now");
    expect(suggest(questions, { tonight: "no", body: "yes" }).level).toBe("support");
  });
});
