import { describe, expect, it } from "vitest";
import { amountText, type SkillValue } from "../api/skillValues";
import { partyBuffs, type BuffMember } from "./synergy";

const row = (target: string, label: string, more: Partial<SkillValue> = {}): SkillValue => ({ target, label, value: 200, unit: "permille", turns: 3, times: null, chance: null, only: [], against: [], unknown: false, from: [], ...more });
const member = (slot: number, rows: SkillValue[] = [], traits: string[] = []): BuffMember => ({ slot, traits, gives: rows.map(r => ({ giver: slot, source: `Skill of ${slot}`, row: r })) });

describe("partyBuffs", () => {
  it("lists a buff once, added up over its givers, the giver's own included", () => {
    const [atk, ...rest] = partyBuffs([member(0, [row("party", "ATK Up")]), member(1, [row("party", "ATK Up", { value: 300, turns: 1 })]), member(2)]);
    expect(rest).toEqual([]);
    expect(atk).toMatchObject({ scope: "everyone", receivers: [0, 1, 2], turns: [1, 3] });
    expect(atk.given.map(g => g.giver)).toEqual([0, 1]);
    expect(amountText(atk.total!)).toBe("50%");
  });

  it("keeps the amount when one of them is a range", () => {
    const [atk] = partyBuffs([member(0, [row("party", "ATK Up")]), member(1, [row("party", "ATK Up", { value: 200, max: 400, scales: "oc" })])]);
    expect(amountText(atk.total!)).toBe("40%~60%");
  });

  it("says who gets one that isn't for everyone: by trait, or without the giver", () => {
    const buffs = partyBuffs([
      member(0, [row("party", "Buster Up", { only: ["Knights Of The Round"] }), row("other allies", "Arts Up")]),
      member(1, [], ["Knights of the Round"]),
      member(2),
    ]);
    expect(buffs.map(b => [b.label, b.scope, b.receivers])).toEqual([["Buster Up", "some", [1]], ["Arts Up", "some", [1, 2]]]);
    expect(partyBuffs([member(0, [row("party", "Buster Up", { only: ["Dragon"] })])])).toEqual([]);
  });

  it("keeps one-ally buffs and ones by chance apart, and doesn't add up Guts", () => {
    const buffs = partyBuffs([
      member(0, [row("one ally", "ATK Up"), row("party", "ATK Up", { chance: 60 }), row("party", "Guts", { unit: "raw", value: 1000 })]),
      member(1, [row("party", "ATK Up"), row("party", "Guts", { unit: "raw", value: 2000 })]),
    ]);
    expect(buffs.filter(b => b.label === "ATK Up")).toHaveLength(3);
    expect(buffs.find(b => b.label === "Guts")).toMatchObject({ total: null, defensive: true });
  });

  it("puts one-ally buffs together whether or not the giver may pick itself", () => {
    const buffs = partyBuffs([member(0, [row("one ally", "NP")]), member(1, [row("one other ally", "NP")])]);
    expect(buffs).toHaveLength(1);
    expect(buffs[0].receivers).toEqual([0, 1]);
  });

  it("tells the same servant in two slots apart (mine, and a friend's)", () => {
    const [arts] = partyBuffs([member(0, [row("other allies", "Arts Up")]), member(1, [row("other allies", "Arts Up")])]);
    expect(arts.receivers).toEqual([1]);
  });

  it("sorts what counts towards damage from what keeps the party alive", () => {
    const defensive = (label: string) => partyBuffs([member(0, [row("party", label)])])[0].defensive;
    expect(["Invincible", "DEF Up", "Restore HP Each Turn", "Debuff Immune", "Critical Resistance Up"].map(defensive)).not.toContain(false);
    expect(["Ignore Invincible", "Ignore DEF", "NP", "Cooldowns", "Critical Hit Rate Up"].map(defensive)).not.toContain(true);
  });
});
