import { describe, expect, it } from "vitest";
import type { OwnedServant } from "../api/catalog";
import { applyBond, bondAt, bondGain, playQuests, questsFor, type GainMember, type Player } from "./bondGain";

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

describe("bondAt", () => {
  const growth = [1000, 3000, 6000, 10000, 15000, 21000, 28000, 36000, 45000, 55000, 66000, 78000, 91000, 105000, 120000, 136000];
  const owned = (bond_level: number, bond_points_left: number): OwnedServant => ({ servant_id: 1, level: 1, ascension: 0, np_level: 1, bond_level, bond_points_left, grand: false });

  it("keeps the level while no more is left than before", () => {
    expect(bondAt(owned(5, 3000), growth, 1200, null)).toMatchObject({ bond_level: 5, bond_points_left: 1200, added: 1800, levels: 0 });
    expect(bondAt(owned(5, 3000), growth, 3000, null)).toMatchObject({ bond_level: 5, added: 0 });
    expect(bondAt(owned(5, 3000), growth, null, null)).toMatchObject({ bond_level: 5, bond_points_left: 3000, added: 0 });
  });

  it("goes up a level when more is left, or none, and past one too small for it", () => {
    expect(bondAt(owned(5, 300), growth, 6500, null)).toMatchObject({ bond_level: 6, added: 800, levels: 1 });
    expect(bondAt(owned(5, 300), growth, 0, null)).toMatchObject({ bond_level: 6, bond_points_left: 7000, added: 300 });
    expect(bondAt(owned(5, 300), growth, 7500, null)).toMatchObject({ bond_level: 7, bond_points_left: 7500, added: 7800, levels: 2 });
    expect(bondAt(owned(5, 300), growth, 99999, null)).toBeNull();
  });

  it("takes the level typed, a correction down too", () => {
    expect(bondAt(owned(5, 300), growth, 200, 7)).toMatchObject({ bond_level: 7, bond_points_left: 200, added: 15100 });
    expect(bondAt(owned(5, 300), growth, 500, 5)).toMatchObject({ bond_level: 5, bond_points_left: 500, added: -200 });
    expect(bondAt(owned(5, 300), growth, null, 6)).toMatchObject({ bond_level: 6, bond_points_left: 7000, added: 300 });
    expect(bondAt(owned(5, 300), growth, 7001, 6)).toBeNull();
    expect(bondAt(owned(5, 300), growth, null, 17)).toBeNull();
  });

  it("counts a Lantern as used once points have come off, and stops at the highest", () => {
    for (const left of [0, 11000]) {
      expect(bondAt(owned(10, left), growth, 0, null)).toMatchObject({ bond_level: 10, bond_points_left: left, added: 0 });
      expect(bondAt(owned(10, left), growth, 10500, null)).toMatchObject({ bond_level: 10, bond_points_left: 10500, added: 500 });
    }
    expect(bondAt(owned(15, 500), growth, 0, null)).toMatchObject({ bond_level: 16, bond_points_left: 0, added: 500 });
    expect(bondAt(owned(16, 0), growth, 100, null)).toMatchObject({ bond_level: 16, blocked: "max" });
  });
});

describe("playQuests and questsFor", () => {
  const growth = [1000, 3000, 6000, 10000, 15000, 21000, 28000, 36000, 45000, 55000, 66000, 78000, 91000, 105000, 120000, 136000];
  const player = (slot: number, bond_level: number, bond_points_left: number, over: Partial<GainMember> = {}): Player => ({
    gains: member(slot, { bondLevel: bond_level, ...over }),
    owned: { servant_id: 100 + slot, level: 1, ascension: 0, np_level: 1, bond_level, bond_points_left, grand: false },
    growth,
  });

  it("finds the quests from one servant's points left, and gives the others as many", () => {
    // 100 a quest: 120 in front, 100 in the back.
    const players = [player(0, 7, 8000), player(3, 8, 9000), player(4, 5, 500)];
    const typed = bondAt(players[0].owned, growth, 8000 - 12 * 120, null)!;
    expect(questsFor(100, players, null, false, 100, typed)).toEqual({ count: 12, off: 0 });
    expect(playQuests(100, players, null, false, 12)).toMatchObject([
      { bond_level: 7, bond_points_left: 6560, added: 1440 },
      { bond_level: 8, bond_points_left: 7800, added: 1200 },
      { bond_level: 6, bond_points_left: 6300, added: 1200, levels: 1 },
    ]);
    expect(playQuests(100, players, null, false, 0)).toMatchObject([{ added: 0 }, { added: 0 }, { added: 0 }]);
  });

  it("takes the nearest count, and says how far off it is beyond the rounding", () => {
    const players = [player(0, 7, 8000)];
    const from = (points: number) => questsFor(100, players, null, false, 100, bondAt(players[0].owned, growth, 8000 - points, null)!);
    expect(from(1200 + 15)).toEqual({ count: 10, off: 0 });
    expect(from(1200 + 50)).toEqual({ count: 10, off: 50 });
    expect(from(1200 + 90)).toEqual({ count: 11, off: -30 });
    expect(from(30)).toEqual({ count: 1, off: -90 });
  });

  it("counts a bond 15 reached on the way from the next quest on", () => {
    // 1000 a quest in the back; from the second on 25% more.
    const players = [player(3, 14, 1000), player(4, 8, 9000)];
    expect(playQuests(1000, players, null, false, 3)[1]).toMatchObject({ added: 1000 + 1250 + 1250 });
    expect(questsFor(1000, players, null, false, 104, bondAt(players[1].owned, growth, 5500, null)!)).toEqual({ count: 3, off: 0 });
  });

  it("leaves one waiting for a Lantern, but counts by it when it was used", () => {
    const players = [player(3, 10, 11000), player(4, 16, 0), player(5, 9, 150)];
    expect(playQuests(100, players, null, false, 5)).toMatchObject([
      { added: 0, blocked: "lantern" }, { added: 0, blocked: "max" }, { bond_level: 10, bond_points_left: 11000, added: 150 },
    ]);
    // 125 a quest, with the bond 16.
    expect(questsFor(100, players, null, false, 103, bondAt(players[0].owned, growth, 11000 - 500, null)!)).toEqual({ count: 4, off: 0 });
  });

  it("can't tell from one that stopped at a Lantern, gained nothing, or without the quest's bond", () => {
    const players = [player(3, 9, 150)];
    expect(questsFor(100, players, null, false, 103, bondAt(players[0].owned, growth, 0, null)!)).toBeNull();
    expect(questsFor(100, players, null, false, 103, bondAt(players[0].owned, growth, 150, null)!)).toBeNull();
    expect(questsFor(0, players, null, false, 103, bondAt(players[0].owned, growth, 50, null)!)).toBeNull();
  });
});
