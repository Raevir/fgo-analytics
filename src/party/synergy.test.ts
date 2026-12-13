import { describe, expect, it } from "vitest";
import type { SkillValue } from "../api/skillValues";
import { buffsReceived, type GivenBuff } from "./synergy";

const row = (target: string, label: string, only: string[] = []): SkillValue => ({ target, label, value: 200, unit: "permille", turns: 3, times: null, chance: null, only, against: [], unknown: false, from: [] });
const given: GivenBuff[] = [
  { giver: 1, source: "Charisma", kind: "skill", row: row("party", "ATK Up") },
  { giver: 1, source: "Mana Transfer", kind: "skill", row: row("one ally", "NP Gain") },
  { giver: 1, source: "Round Table", kind: "skill", row: row("party", "Buster Up", ["Knights Of The Round"]) },
  { giver: 2, source: "Mash's", kind: "skill", row: row("other allies", "DEF Up") },
];

describe("buffsReceived", () => {
  it("takes the others' party buffs, one-ally ones as could-get, and trait-limited ones only with the trait", () => {
    const got = buffsReceived(3, ["Saber", "Knights of the Round"], given);
    expect(got.map(g => [g.row.label, g.chosen])).toEqual([["ATK Up", false], ["NP Gain", true], ["Buster Up", false], ["DEF Up", false]]);
    expect(buffsReceived(3, ["Archer"], given).map(g => g.row.label)).not.toContain("Buster Up");
  });

  it("leaves out a member's own", () => {
    expect(buffsReceived(1, [], given).map(g => g.giver)).toEqual([2]);
  });
});
