import { describe, expect, it } from "vitest";
import { generateHandle } from "./handle";
import { generateDataKey, matchesDuress, open, seal, sealDuressMarker, unwrapDataKey, wrapDataKey } from "./keys";

describe("on-device keys", () => {
  it("unwraps the data key only with the right PIN", async () => {
    const dek = await generateDataKey();
    const record = await wrapDataKey(dek, "4821");
    expect(await unwrapDataKey(record, "0000")).toBeNull();
    const back = await unwrapDataKey(record, "4821");
    expect(back).not.toBeNull();
    const sealed = await seal(dek, { note: "hello" });
    expect(await open(back!, sealed)).toEqual({ note: "hello" });
  }, 20_000);

  it("recognises only the duress PIN", async () => {
    const record = await sealDuressMarker("1379");
    expect(await matchesDuress(record, "1379")).toBe(true);
    expect(await matchesDuress(record, "4821")).toBe(false);
  }, 20_000);

  it("never stores plaintext in sealed data", async () => {
    const dek = await generateDataKey();
    const sealed = await seal(dek, { contact: "sister" });
    expect(atob(sealed.data)).not.toContain("sister");
  });

  it("generates handles like her-7c1a", () => {
    for (let i = 0; i < 50; i++) expect(generateHandle()).toMatch(/^her-[0-9a-f]{4}$/);
  });
});
