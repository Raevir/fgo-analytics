import { describe, expect, it } from "vitest";
import type { OwnedServant } from "../api/catalog";
import { applyBond, bondGain, DEFAULT_BOND_RULES, formulaText, withDefaults, type GainMember } from "./bondGain";

const member = (slot: number, over: Partial<GainMember> = {}): GainMember => ({ slot, servantId: 100 + slot, support: false, bondLevel: 5, ce: 0, event: 0, ...over });

describe("bondGain", () => {
  it("multiplies the bond CEs' group by the front line's (GamePress's example)", () => {
    const party = [member(0, { ce: 25 })];
    expect(bondGain(1000, party[0], party, DEFAULT_BOND_RULES, false)?.points).toBe(1500);
  });

  it("gives a support in front +4% to the others, front and back, and the support nothing", () => {
    const party = [member(0, { support: true }), member(1), member(3)];
    expect(bondGain(1000, party[0], party, DEFAULT_BOND_RULES, false)).toBeNull();
    expect(bondGain(1000, party[1], party, DEFAULT_BOND_RULES, false)?.points).toBe(1240);
    expect(bondGain(1000, party[2], party, DEFAULT_BOND_RULES, false)?.points).toBe(1040);
  });

  it("counts each other bond 15 servant, not itself or the support", () => {
    const party = [member(3, { bondLevel: 15 }), member(4, { bondLevel: 15 }), member(5), member(2, { support: true, bondLevel: 15 })];
    expect(bondGain(1000, party[2], party, DEFAULT_BOND_RULES, false)?.terms.bond15).toBe(50);
    expect(bondGain(1000, party[0], party, DEFAULT_BOND_RULES, false)?.terms.bond15).toBe(25);
  });

  it("takes the groups, rates and rounding I set", () => {
    const rules = withDefaults({ bonuses: { ce: { rate: 0, group: 2 }, item: { rate: 100, group: 2 } }, rounding: "ceil" });
    expect(formulaText(rules)).toBe("base × (1 + Bond CEs + Front line + Support in front + Each bond 15 + Event + Item)");
    const party = [member(3, { ce: 15, event: 10 })];
    // 1 + 0.15 + 0.10 + 1.00
    expect(bondGain(999, party[0], party, rules, true)?.points).toBe(2248);
  });
});

describe("applyBond", () => {
  const growth = [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 13000, 14000, 15000, 16000];
  const owned = (bond_level: number, bond_points_left: number): OwnedServant => ({ servant_id: 1, level: 1, ascension: 0, np_level: 1, bond_level, bond_points_left, grand: false });

  it("takes points off what's to go, levelling up with the rest", () => {
    expect(applyBond(owned(5, 300), growth, 200)).toMatchObject({ bond_level: 5, bond_points_left: 100, added: 200, levels: 0 });
    expect(applyBond(owned(5, 300), growth, 1500)).toMatchObject({ bond_level: 7, bond_points_left: 800, levels: 2 });
  });

  it("stops at a level that needs a Lantern, and gives nothing while waiting for one", () => {
    expect(applyBond(owned(9, 100), growth, 5000)).toMatchObject({ bond_level: 10, bond_points_left: 1000, added: 100, blocked: null });
    expect(applyBond(owned(10, 1000), growth, 500)).toMatchObject({ bond_level: 10, added: 0, blocked: "lantern" });
    expect(applyBond(owned(10, 1000), growth, 500, true)).toMatchObject({ bond_level: 10, bond_points_left: 500, added: 500 });
    expect(applyBond(owned(16, 0), growth, 500)).toMatchObject({ blocked: "max" });
  });
});
