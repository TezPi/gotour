import { describe, expect, it } from "vitest";
import { ActionSchema, RoomConfigSchema } from "./index.js";

describe("Game duration settings", () => {
  it("defaults to 120 minutes and accepts exact durations or explicit unlimited duration", () => {
    expect(RoomConfigSchema.parse({}).timeLimitMinutes).toBe(120);
    for (const timeLimitMinutes of [15, 20, 45, 60, 73, 120, 200, 240, null]) {
      expect(
        RoomConfigSchema.parse({ timeLimitMinutes }).timeLimitMinutes,
      ).toBe(timeLimitMinutes);
    }
    for (const timeLimitMinutes of [0, -1, 14, 20.5, "infinite"]) {
      expect(RoomConfigSchema.safeParse({ timeLimitMinutes }).success).toBe(
        false,
      );
    }
  });
});

describe("Escape card intents", () => {
  it("accepts an island escape intent without trusting client card or fee data", () => {
    expect(ActionSchema.parse({ type: "UseEscapeCard" })).toEqual({
      type: "UseEscapeCard",
    });
    expect(
      ActionSchema.safeParse({ type: "UseEscapeCard", fee: 0 }).success,
    ).toBe(false);
    expect(
      ActionSchema.safeParse({ type: "UseRentCard", card: "Escape" }).success,
    ).toBe(false);
    expect(RoomConfigSchema.safeParse({ escapeCard: true }).success).toBe(
      false,
    );
  });
});

describe("Bank cash loan intents", () => {
  it("accepts collateralized and unsecured TakeBankLoan plus RepayLoan and bankLoans config", () => {
    expect(ActionSchema.parse({ type: "TakeBankLoan", tile: 4 })).toEqual({
      type: "TakeBankLoan",
      tile: 4,
    });
    expect(ActionSchema.parse({ type: "TakeBankLoan", tile: null })).toEqual({
      type: "TakeBankLoan",
      tile: null,
    });
    expect(ActionSchema.parse({ type: "RepayLoan" })).toEqual({
      type: "RepayLoan",
    });
    expect(
      ActionSchema.safeParse({ type: "TakeBankLoan", tile: 4, amount: 100 })
        .success,
    ).toBe(false);
    expect(
      RoomConfigSchema.parse({ extraRules: ["bankLoans"] }).extraRules,
    ).toEqual(["bankLoans"]);
  });
});

describe("20 Profession intents", () => {
  it("accepts all 20 ChooseCareer ids and strict UseCareerSkill payloads", () => {
    expect(
      ActionSchema.parse({ type: "ChooseCareer", career: "hui_master" }),
    ).toEqual({ type: "ChooseCareer", career: "hui_master" });
    expect(
      ActionSchema.parse({ type: "ChooseCareer", career: "green_energy" }),
    ).toEqual({ type: "ChooseCareer", career: "green_energy" });
    expect(
      ActionSchema.parse({ type: "UseCareerSkill", tile: 3, delta: -1 }),
    ).toEqual({ type: "UseCareerSkill", tile: 3, delta: -1 });
    expect(ActionSchema.parse({ type: "UseCareerSkill", target: 1 })).toEqual({
      type: "UseCareerSkill",
      target: 1,
    });
    expect(
      ActionSchema.safeParse({ type: "UseCareerSkill", delta: 3 }).success,
    ).toBe(false);
    expect(
      ActionSchema.safeParse({ type: "UseCareerSkill", amount: 5000 }).success,
    ).toBe(false);
  });
});

describe("San Choi expansion intents", () => {
  it("accepts PlaygroundEstate, TakeHotLoan, DrawPlaygroundCard and the 8 new extraRules", () => {
    expect(
      ActionSchema.parse({
        type: "PlaygroundEstate",
        kind: "homestay",
        tile: 2,
      }),
    ).toEqual({ type: "PlaygroundEstate", kind: "homestay", tile: 2 });
    expect(
      ActionSchema.parse({ type: "PlaygroundEstate", kind: "zone", tile: 3 }),
    ).toEqual({ type: "PlaygroundEstate", kind: "zone", tile: 3 });
    expect(ActionSchema.parse({ type: "TakeHotLoan" })).toEqual({
      type: "TakeHotLoan",
    });
    expect(ActionSchema.parse({ type: "DrawPlaygroundCard" })).toEqual({
      type: "DrawPlaygroundCard",
    });
    expect(
      ActionSchema.safeParse({
        type: "PlaygroundEstate",
        kind: "invalid",
        tile: 2,
      }).success,
    ).toBe(false);
    expect(
      ActionSchema.safeParse({ type: "TakeHotLoan", amount: 100_000 }).success,
    ).toBe(false);
    const rules = [
      "cornerGoldLand",
      "homestay",
      "heritageZone",
      "compoundEstate",
      "foundationCollapse",
      "residentialZoning",
      "hotLoan",
      "playgroundEvents",
    ] as const;
    expect(
      RoomConfigSchema.parse({ extraRules: [...rules] }).extraRules,
    ).toEqual([...rules]);
    expect(
      RoomConfigSchema.parse({
        extraRules: ["playgroundEvents"],
        playgroundCards: ["depositFlip", "worldExpo"],
      }).playgroundCards,
    ).toEqual(["depositFlip", "worldExpo"]);
    expect(
      RoomConfigSchema.safeParse({
        playgroundCards: ["notACard"],
      }).success,
    ).toBe(false);
    expect(
      RoomConfigSchema.parse({
        extraRules: ["careers"],
        enabledCareers: ["banker", "ai_founder"],
      }).enabledCareers,
    ).toEqual(["banker", "ai_founder"]);
    expect(
      RoomConfigSchema.safeParse({
        enabledCareers: ["notACareer"],
      }).success,
    ).toBe(false);
  });
});
