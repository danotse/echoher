import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { openReport, sealReport } from "./seal";

beforeAll(() => {
  process.env.REPORT_ENCRYPTION_KEY = randomBytes(32).toString("base64");
});

describe("report sealing", () => {
  it("round-trips and hides the contents", () => {
    const sealed = sealReport("r1", { wants: ["legal"], region: "oromia" });
    expect(sealed).not.toContain("oromia");
    expect(openReport("r1", sealed)).toEqual({ wants: ["legal"], region: "oromia" });
  });

  it("refuses a payload moved to another report or tampered with", () => {
    const sealed = sealReport("r1", { a: 1 });
    expect(() => openReport("r2", sealed)).toThrow();
    const parts = sealed.split(".");
    parts[3] = Buffer.from("x").toString("base64url");
    expect(() => openReport("r1", parts.join("."))).toThrow();
  });
});
