import { describe, expect, it } from "vitest";
import { bestParties, bestParty, PARTY_SIZE, supportCes, type Party, type PartyCe, type PartyServant } from "./party";

const servant = (id: number, cost: number, fits: number[], grand = false): PartyServant => ({ id, cost, fits: new Set(fits), grand });
/** A CE; with a bonus of 1 the score counts fits, as most cases below do. */
const ce = (id: number, cost: number, bonus = 1, supportBonus = bonus): PartyCe => ({ id, cost, bonus, supportBonus });

describe("bestParty", () => {
  const ces: PartyCe[] = [ce(1, 9), ce(2, 9), ce(3, 12)];

  it("counts a CE for everyone in the party it fits, and the support's duplicate again", () => {
    // Three servants that all fit CE 1: one CE, three fits; the support with CE 1 too, three more.
    const party = bestParty([servant(10, 16, [1]), servant(11, 16, [1]), servant(12, 16, [1])], [ce(1, 9)], 117);
    expect(party).toMatchObject({ own: 3, support: { ces: [{ id: 1, fits: 3, bonus: 3 }], bonus: 3 }, score: 6, ces: [1], cost: 57 });
    expect(party?.servants.sort()).toEqual([10, 11, 12]);
  });

  it("keeps within the cost; the support's CE is free", () => {
    // Both fit both CEs, but two 16s and two 9s cost 50: over 45, so one CE (2 fits, 41), and the
    // other on the support (2 more, no cost).
    const party = bestParty([servant(10, 16, [1, 2]), servant(11, 16, [1, 2])], ces.slice(0, 2), 45);
    expect(party).toMatchObject({ own: 2, score: 4, cost: 41 });
  });

  it("can get its bonus from the support alone when no CE fits the cost", () => {
    // Room for the servant, not its CE: the support's CE still counts.
    expect(bestParty([servant(10, 16, [1])], [ce(1, 9)], 20)).toMatchObject({ ces: [], own: 0, support: { ces: [{ id: 1, fits: 1, bonus: 1 }], bonus: 1 }, score: 1, cost: 16 });
  });

  it("takes the dearer of two equally good parties", () => {
    const candidates = [servant(10, 12, [1]), servant(11, 7, [1])];
    // Both together, CE 1 held and on the support: 4 for 24.
    expect(bestParty(candidates, [ce(1, 5)], 117)).toMatchObject({ score: 4, cost: 24 });
    // Room for one and its CE: either earns 2; the dearer one (17 of 17).
    expect(bestParty(candidates, [ce(1, 5)], 17)).toMatchObject({ servants: [10], score: 2, cost: 17 });
  });

  it("fills the party within the cost, even with servants no CE fits", () => {
    const candidates = [servant(10, 7, [1]), servant(11, 16, []), servant(12, 12, [])];
    expect(bestParty(candidates, [ce(1, 5)], 40)).toMatchObject({ servants: expect.arrayContaining([10, 11, 12]), score: 2, cost: 40 });
  });

  it("counts no support when told not to: the party's own CEs only", () => {
    const party = bestParty([servant(10, 16, [1]), servant(11, 7, [1])], [ce(1, 9)], 117, { support: false });
    expect(party).toMatchObject({ ces: [1], support: null, own: 2, score: 2, cost: 32 });
  });

  it("holds no CE that fits no one in the party, cost or not", () => {
    const party = bestParty([servant(10, 7, [1])], [ce(1, 5), ce(2, 12)], 117);
    expect(party).toMatchObject({ ces: [1], cost: 12 });
  });

  it("prefers a party sharing a CE, for the support's duplicate", () => {
    // CE 1 fits 10 and 11; CE 2 fits 12 only. Without the support, {10, 11, 12} with both CEs
    // (3 fits) and {10, 11} with CE 1 (2) differ; with it, sharing CE 1 adds 2 more either way.
    const party = bestParty([servant(10, 0, [1]), servant(11, 0, [1]), servant(12, 0, [2])], [ce(1, 9), ce(2, 9)], 18);
    expect(party).toMatchObject({ own: 3, support: { ces: [{ id: 1, fits: 2, bonus: 2 }], bonus: 2 }, score: 5 });
  });

  it("always has the pinned servants, and none with them over the cost", () => {
    const candidates = [servant(10, 16, []), servant(11, 16, [1]), servant(12, 16, [1])];
    const party = bestParty(candidates, [ce(1, 9)], 117, { pinned: [10] });
    expect(party?.servants).toContain(10);
    expect(party?.score).toBe(4);
    expect(bestParty(candidates, [ce(1, 9)], 10, { pinned: [10] })).toBeNull();
  });

  it("needs someone to hold each CE", () => {
    // One servant, two CEs it fits: one equipped, the other on the support.
    expect(bestParty([servant(10, 0, [1, 2])], ces.slice(0, 2), 117)).toMatchObject({ own: 1, score: 2, ces: [expect.any(Number)] });
  });

  it("counts bond percent: a weaker CE for everyone can beat a stronger one for a few", () => {
    // Trait CE 1 (+20%) fits two; Lunchtime (2, +10%) fits all five. Room for one CE: Lunchtime
    // gives 50, the trait CE 40.
    const five = [servant(10, 0, [1, 2]), servant(11, 0, [1, 2]), servant(12, 0, [2]), servant(13, 0, [2]), servant(14, 0, [2])];
    const party = bestParty(five, [ce(1, 12, 20, 20), ce(2, 12, 10, 10)], 12);
    expect(party).toMatchObject({ ces: [2], own: 50 });
  });

  it("takes Chaldea Teatime for the support: +15% for all there, +5% in the party", () => {
    // A trait CE (+20%) fits two of five; Teatime (3) fits all, 5 held, 15 on a support.
    const five = [servant(10, 0, [1, 3]), servant(11, 0, [1, 3]), servant(12, 0, [3]), servant(13, 0, [3]), servant(14, 0, [3])];
    const party = bestParty(five, [ce(1, 12, 20, 20), ce(3, 12, 5, 15)], 12);
    expect(party).toMatchObject({ ces: [1], own: 40, support: { ces: [{ id: 3, fits: 5, bonus: 75 }], bonus: 75 }, score: 115 });
  });

  it("in a Grand Battle, lets a Grand hold a second CE for free, and a Grand support two", () => {
    // One Grand (16) and three CEs it fits (12 each), limit 40: alone it holds one CE (28), so in a
    // Grand Battle two (16 + 12, the second free); the support carries the third and one more.
    const grand = servant(10, 16, [1, 2, 3], true);
    const ces3 = [ce(1, 12, 20), ce(2, 12, 20), ce(3, 12, 20)];
    expect(bestParty([grand], ces3, 40)).toMatchObject({ own: 20, cost: 28 });
    const party = bestParty([grand], ces3, 40, { grandBattle: true });
    expect(party).toMatchObject({ own: 40, cost: 28, score: 80 });
    expect(party?.support?.ces).toHaveLength(2);
  });

  it("doesn't give a servant that isn't Grand a second slot", () => {
    expect(bestParty([servant(10, 16, [1, 2])], [ce(1, 12, 20), ce(2, 12, 20)], 100, { grandBattle: true })).toMatchObject({ own: 20, ces: [expect.any(Number)] });
  });

  // Every party and support tried, for small random cases: the search must find the same score and cost.
  it("finds what trying every party finds", () => {
    let seed = 7;
    const random = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    const costs = [0, 3, 4, 7, 12, 16];
    for (let round = 0; round < 60; round++) {
      const ceList: PartyCe[] = Array.from({ length: 1 + random(4) }, (_, i) => ce(i + 1, [5, 9, 12][random(3)], [10, 20][random(2)], [5, 15, 20][random(3)]));
      const servants = Array.from({ length: 3 + random(6) }, (_, i) =>
        servant(100 + i, costs[random(costs.length)], ceList.filter(() => random(2) === 0).map(c => c.id), random(3) === 0));
      const limit = 20 + random(80);
      const pinned = random(3) === 0 ? [servants[0].id] : [];
      const grandBattle = round % 2 === 1;
      expect(score(bestParty(servants, ceList, limit, { pinned, grandBattle })), `round ${round}`)
        .toEqual(score(bruteForce(servants, ceList, limit, pinned, grandBattle)));
    }
  });
});

const score = (p: Party | null) => (p ? [p.score, p.cost] : null);

function bruteForce(servants: PartyServant[], ces: PartyCe[], limit: number, pinned: number[], grandBattle = false): Party | null {
  const sets = <T,>(items: T[], max: number): T[][] =>
    items.reduce<T[][]>((all, item) => [...all, ...all.filter(s => s.length < max).map(s => [...s, item])], [[]]);
  let best: Party | null = null;
  for (const team of sets(servants, PARTY_SIZE)) {
    if (!pinned.every(id => team.some(s => s.id === id))) continue;
    // In a Grand Battle each Grand holds a second CE, free: the dearest ones go there.
    const grands = grandBattle ? team.filter(s => s.grand).length : 0;
    for (const set of sets(ces, team.length + grands)) {
      if (!set.every(c => team.some(s => s.fits.has(c.id)))) continue;
      const free = set.map(c => c.cost).sort((a, b) => b - a).slice(0, grands).reduce((n, c) => n + c, 0);
      const cost = team.reduce((n, s) => n + s.cost, 0) + set.reduce((n, c) => n + c.cost, 0) - free;
      if (cost > limit) continue;
      const own = team.reduce((n, s) => n + set.filter(c => s.fits.has(c.id)).reduce((b, c) => b + c.bonus, 0), 0);
      // The support's CEs: the one (or in a Grand Battle the two different ones) that add most.
      const adds = (c: PartyCe) => team.filter(s => s.fits.has(c.id)).length * c.supportBonus;
      const supportSets = sets(ces, grandBattle ? 2 : 1);
      const support = Math.max(0, ...supportSets.map(pair => pair.reduce((n, c) => n + adds(c), 0)));
      const total = own + support;
      if (!best || total > best.score || (total === best.score && cost > best.cost)) {
        best = { servants: team.map(s => s.id), ces: set.map(c => c.id), support: null, score: total, own, cost };
      }
    }
  }
  return best;
}

describe("bestParties", () => {
  it("lists the best party for each set of CEs, best first, the first being bestParty's", () => {
    const candidates = [servant(10, 16, [1, 2]), servant(11, 7, [1]), servant(12, 12, [2, 3])];
    const ces = [ce(1, 9, 10), ce(2, 12, 10), ce(3, 5, 5)];
    const list = bestParties(candidates, ces, 117, { support: false }, 10);
    expect(list[0]).toEqual(bestParty(candidates, ces, 117, { support: false }));
    const sets = list.map(p => [...p.ces].sort().join());
    expect(new Set(sets).size).toBe(sets.length);
    for (let i = 1; i < list.length; i++) {
      const [a, b] = [list[i - 1], list[i]];
      expect(a.score > b.score || (a.score === b.score && a.cost >= b.cost)).toBe(true);
    }
  });

  it("is empty when the pinned servants are over the cost", () => {
    expect(bestParties([servant(10, 16, [1])], [ce(1, 9)], 10, { pinned: [10] })).toEqual([]);
  });

  // The ten best sets' scores and costs, against every party tried.
  it("finds what trying every party finds", () => {
    let seed = 11;
    const random = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    const costs = [0, 3, 4, 7, 12, 16];
    for (let round = 0; round < 40; round++) {
      const ceList: PartyCe[] = Array.from({ length: 2 + random(4) }, (_, i) => ce(i + 1, [5, 9, 12][random(3)], [10, 20][random(2)], [5, 15, 20][random(3)]));
      const servants = Array.from({ length: 3 + random(5) }, (_, i) =>
        servant(100 + i, costs[random(costs.length)], ceList.filter(() => random(2) === 0).map(c => c.id), random(3) === 0));
      const limit = 20 + random(80);
      const options = { grandBattle: round % 2 === 1, support: round % 3 !== 0 };
      const found = bestParties(servants, ceList, limit, options, 5).map(p => [p.score, p.cost]);
      const expected = bruteForceTop(servants, ceList, limit, options.grandBattle, options.support, 5);
      expect(found, `round ${round}`).toEqual(expected);
    }
  });
});

/** Per set of CEs held, its best (score, cost) by trying every party; the `count` best, best first. */
function bruteForceTop(servants: PartyServant[], ces: PartyCe[], limit: number, grandBattle: boolean, withSupport: boolean, count: number): number[][] {
  const sets = <T,>(items: T[], max: number): T[][] =>
    items.reduce<T[][]>((all, item) => [...all, ...all.filter(s => s.length < max).map(s => [...s, item])], [[]]);
  const bySet = new Map<string, number[]>();
  for (const team of sets(servants, PARTY_SIZE)) {
    const grands = grandBattle ? team.filter(s => s.grand).length : 0;
    for (const set of sets(ces, team.length + grands)) {
      if (!set.every(c => team.some(s => s.fits.has(c.id)))) continue;
      const free = set.map(c => c.cost).sort((a, b) => b - a).slice(0, grands).reduce((n, c) => n + c, 0);
      const cost = team.reduce((n, s) => n + s.cost, 0) + set.reduce((n, c) => n + c.cost, 0) - free;
      if (cost > limit) continue;
      const own = team.reduce((n, s) => n + set.filter(c => s.fits.has(c.id)).reduce((b, c) => b + c.bonus, 0), 0);
      const adds = (c: PartyCe) => team.filter(s => s.fits.has(c.id)).length * c.supportBonus;
      const support = withSupport ? Math.max(0, ...sets(ces, grandBattle ? 2 : 1).map(pair => pair.reduce((n, c) => n + adds(c), 0))) : 0;
      const key = set.map(c => c.id).sort().join();
      const was = bySet.get(key);
      const score = own + support;
      if (!was || score > was[0] || (score === was[0] && cost > was[1])) bySet.set(key, [score, cost]);
    }
  }
  return [...bySet.values()].sort((a, b) => b[0] - a[0] || b[1] - a[1]).slice(0, count);
}

describe("supportCes", () => {
  it("ranks every CE, the party's own too, by how many of the party it'd fit", () => {
    const candidates = [servant(10, 16, [1, 2, 3]), servant(11, 16, [2, 3]), servant(12, 16, [3])];
    const party: Party = { servants: [10, 11, 12], ces: [1], support: null, score: 1, own: 1, cost: 57 };
    const ces = [ce(1, 9, 20), ce(2, 9, 20), ce(3, 9, 20), ce(4, 9, 20)];
    expect(supportCes(party, candidates, ces)).toEqual([{ id: 3, fits: 3, bonus: 60 }, { id: 2, fits: 2, bonus: 40 }, { id: 1, fits: 1, bonus: 20 }]);
  });
});
