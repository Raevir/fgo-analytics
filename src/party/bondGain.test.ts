import { describe, expect, it } from "vitest";
import type { OwnedServant } from "../api/catalog";
import { applyBond, bondGain, type GainMember } from "./bondGain";

const member = (slot: number, over: Partial<GainMember> = {}): GainMember => ({ slot, servantId: 100 + slot, support: false, bondLevel: 5, ce: 0, event: 0, ...over });

describe("bondGain", () => {
  it("multiplies the bond CEs by the front line (GamePress's example)", () => {
    const party = [member(0, { ce: 25 })];
    expect(bondGain(1000, party[0], party, false)?.points).toBe(1500);
  });

  it("adds bond CEs' points after the percents, and doubles them with a teapot", () => {
    const party = [member(0, { ce: 25, cePoints: 50 })];
    expect(bondGain(1000, party[0], party, false)?.points).toBe(1550);
    expect(bondGain(1000, party[0], party, true)?.points).toBe(3100);
  });

  it("gives what a player got in the game: 715, front, CEs 15%, event 50%, one bond 15", () => {
    const party = [member(0, { ce: 15, event: 50 }), member(1, { bondLevel: 15 })];
    expect(bondGain(715, party[0], party, false)?.points).toBe(1630);
  });

  it("gives AppMedia's party totals: base 500, three in front or two and a friend, CEs 0% or 25%", () => {
    const total = (party: GainMember[]) => party.reduce((n, m) => n + (m.support ? 0 : bondGain(500, m, party, false)!.points - 500), 0);
    for (const friend of [5, 2]) {
      const party = (ce: number) => [0, 1, 2, 3, 4, 5].map(slot => member(slot, { ce, support: slot === friend }));
      expect(total(party(0))).toBe(300);
      expect(total(party(25))).toBe(1000);
    }
  });

  it("gives a support in front +4% to the others, front and back, and the support nothing", () => {
    const party = [member(0, { support: true }), member(1), member(3)];
    expect(bondGain(1000, party[0], party, false)).toBeNull();
    expect(bondGain(1000, party[1], party, false)?.points).toBe(1240);
    expect(bondGain(1000, party[2], party, false)?.points).toBe(1040);
  });

  it("counts each bond 15 servant, itself too, but not the support", () => {
    const party = [member(3, { bondLevel: 15 }), member(4, { bondLevel: 16 }), member(5), member(2, { support: true, bondLevel: 15 })];
    expect(bondGain(1000, party[2], party, false)?.terms.bond15).toBe(50);
    expect(bondGain(1000, party[0], party, false)?.terms.bond15).toBe(50);
  });

  it("rounds down after each bracket, and doubles the result with a teapot", () => {
    const party = [member(0, { ce: 10 })];
    // 1002 × 1.2 = 1202.4, 1202 × 1.1 = 1322.2
    expect(bondGain(1002, party[0], party, false)?.points).toBe(1322);
    expect(bondGain(1002, party[0], party, true)?.points).toBe(2644);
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
    expect(applyBond(owned(10, 0), growth, 400, true)).toMatchObject({ bond_level: 10, bond_points_left: 600, added: 400 });
    expect(applyBond(owned(16, 0), growth, 500)).toMatchObject({ blocked: "max" });
  });
});
