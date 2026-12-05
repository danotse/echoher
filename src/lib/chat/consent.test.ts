import { describe, expect, it, vi } from "vitest";

// counselorView is pure; the database module is never touched in these tests.
vi.mock("@/db", () => ({ db: {} }));
vi.mock("@/lib/auth", () => ({ auth: {} }));

const { counselorView, sharedFieldsOf } = await import("./server");

const base = {
  id: "c1",
  survivorUserId: "u1",
  assignedCounselorId: null,
  riskLevel: "urgent" as const,
  abuseTypes: ["economic"],
  aiSummary: "She reports threats and that her salary is taken.",
  duressAlertAt: null,
  status: "waiting" as const,
  lastActivityAt: new Date("2026-12-05T09:00:00Z"),
  createdAt: new Date("2026-12-05T08:00:00Z"),
};

describe("what a counselor may see (safety rules 7–8)", () => {
  it("shows only her chosen facts, and the summary only if she chose it", () => {
    const row = {
      ...base,
      sharedFields: { facts: ["threats increasing"], summary: false, transcript: false, sharedAt: "2026-12-05T08:30:00.000Z" },
    };
    const view = counselorView(row, "her-7c1a");
    expect(view.handle).toBe("her-7c1a");
    expect(view.facts).toEqual(["threats increasing"]);
    expect(view.summary).toBeNull();
    expect(view.transcriptShared).toBe(false);
    expect(view.riskLevel).toBe("urgent");
    expect(JSON.stringify(view)).not.toContain("u1");
  });

  it("includes the summary when she shared it", () => {
    const row = {
      ...base,
      sharedFields: { facts: [], summary: true, transcript: true, sharedAt: "2026-12-05T08:30:00.000Z" },
    };
    expect(counselorView(row, "her-7c1a").summary).toBe(base.aiSummary);
  });

  it("treats missing or malformed choices as nothing shared", () => {
    for (const sharedFields of [{}, { situation: "workplace_school" }, null]) {
      const row = { ...base, sharedFields: sharedFields as Record<string, unknown> };
      expect(sharedFieldsOf(row)).toBeNull();
      const view = counselorView(row, "her-7c1a");
      expect(view.facts).toEqual([]);
      expect(view.summary).toBeNull();
      expect(view.transcriptShared).toBe(false);
    }
  });
});
