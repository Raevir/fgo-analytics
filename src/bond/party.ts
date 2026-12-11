// The bond CE party: up to five of my servants, up to one of my bond CEs on each, and the bond CE to
// look for on a support, that earn the most bond within the party's cost. A bond CE counts for every
// servant in the party it fits, wherever it's equipped; the support's CE counts the same way, may be
// one the party already has (a duplicate there counts again), and costs nothing (it's a friend's).
// So the score is the bond percent each CE gives each servant it fits, added up: the party's own,
// plus the support's (whose CE may give a different percent there: Chaldea Teatime). A tie goes to
// the cheaper party; then to the one with fewer CEs.
//
// In a Grand Battle, my Grand Servants hold a second CE in a slot that costs nothing (so a party
// with g of them holds g more CEs, and its g dearest CEs are free), and a Grand support carries two
// different CEs.
//
// The search: every set of CEs the party could hold, and with it every choice for the support; for
// each, the servants by a small knapsack over (how many, how many Grands, total cost), after keeping
// only the servants that could matter, and only when the best of them could beat the best party so
// far. Servants I've pinned are always in; excluded ones are left out before this (the caller's list).

export const PARTY_SIZE = 5;

export interface PartyServant {
  id: number;
  cost: number;
  /** The CEs (ids) it fits. */
  fits: Set<number>;
  /** My Grand Servant (holds a second, free CE in a Grand Battle). */
  grand?: boolean;
}

export interface PartyCe {
  id: number;
  cost: number;
  /** Bond percent for each party member it fits, held in the party. */
  bonus: number;
  /** The same, held by the support instead. */
  supportBonus: number;
}

/** One of the support's CEs: how many of the party it fits, and the percent it adds. */
export interface SupportCe {
  id: number;
  fits: number;
  bonus: number;
}

export interface Party {
  servants: number[];
  ces: number[];
  /** The CEs to look for on a support (two on a Grand one) and the percent they add; null: none helps. */
  support: { ces: SupportCe[]; bonus: number } | null;
  /** Bond percent: the party's own CEs', and the support's. */
  score: number;
  /** The party's own part of the score. */
  own: number;
  /** The servants' and CEs' costs together (the support's CEs, and Grands' second ones, are free). */
  cost: number;
}

export interface PartyOptions {
  /** Servants always in it (ids among the candidates). */
  pinned?: number[];
  /** A Grand Battle: Grands hold a second, free CE; the support can be a Grand with two CEs. */
  grandBattle?: boolean;
}

/** The sets of `size` or fewer of `items`, the empty one included. */
function subsets<T>(items: T[], size: number): T[][] {
  const result: T[][] = [[]];
  const walk = (start: number, chosen: T[]) => {
    for (let i = start; i < items.length; i++) {
      const next = [...chosen, items[i]];
      result.push(next);
      if (next.length < size) walk(i + 1, next);
    }
  };
  walk(0, []);
  return result;
}

/** Better: a higher score, then a lower cost, then fewer CEs. */
function better(a: Party, b: Party | null): boolean {
  if (!b) return true;
  if (a.score !== b.score) return a.score > b.score;
  if (a.cost !== b.cost) return a.cost < b.cost;
  return a.ces.length < b.ces.length;
}

/**
 * The best party, or null when even the pinned servants don't fit the cost (or more than five are
 * pinned).
 * @param candidates  my servants that may be in it (pinned ones included)
 */
export function bestParty(candidates: PartyServant[], ces: PartyCe[], costLimit: number, options: PartyOptions = {}): Party | null {
  const pinned = options.pinned ?? [];
  const grandBattle = options.grandBattle ?? false;
  const isGrand = (s: PartyServant) => grandBattle && !!s.grand;
  const must = candidates.filter(s => pinned.includes(s.id));
  if (must.length > PARTY_SIZE) return null;
  const mustCost = must.reduce((sum, s) => sum + s.cost, 0);
  if (mustCost > costLimit) return null;
  const mustGrands = must.filter(isGrand).length;
  const free = candidates.filter(s => !pinned.includes(s.id));
  const slots = PARTY_SIZE - must.length;
  // How many CEs a party can hold: one each, and a second on each Grand in a Grand Battle.
  const mostCes = grandBattle ? PARTY_SIZE * 2 : PARTY_SIZE;
  // The support: none, one CE (any of mine, a duplicate too), or in a Grand Battle two different ones.
  const supportChoices: PartyCe[][] = [[], ...ces.map(c => [c]), ...(grandBattle ? subsets(ces, 2).filter(p => p.length === 2) : [])];

  // Each CE a bit, each servant the CEs it fits as bits.
  const bit = new Map(ces.map((ce, i) => [ce.id, 1 << i]));
  const maskOf = (s: PartyServant) => [...s.fits].reduce((m, id) => m | (bit.get(id) ?? 0), 0);
  const freeMasks = free.map(s => ({ s, mask: maskOf(s), grand: isGrand(s) }));
  const mustMasks = must.map(maskOf);

  let best: Party | null = null;
  // Larger sets first: a strong party early lets the ceilings below skip most of the rest.
  for (const set of subsets(ces, mostCes).sort((a, b) => b.length - a.length)) {
    const ceCost = set.reduce((sum, c) => sum + c.cost, 0);
    // The free slots take the dearest CEs: with g Grands, the g dearest cost nothing.
    const dearest = set.map(c => c.cost).sort((a, b) => b - a);
    const discount = (grands: number) => dearest.slice(0, grands).reduce((n, c) => n + c, 0);
    // The most the servants may cost (with every CE free that could be).
    const budget = costLimit - mustCost - ceCost + discount(PARTY_SIZE);
    if (budget < 0) continue;
    const setBonus = set.reduce((n, ce) => n + ce.bonus, 0);
    const ownWorth = (mask: number) => set.reduce((n, ce) => n + (mask & bit.get(ce.id)! ? ce.bonus : 0), 0);

    for (const support of supportChoices) {
      const supportBonus = support.reduce((n, c) => n + c.supportBonus, 0);
      // At most every CE's bonus (the set's, and the support's) per servant: when even that can't
      // beat the best party found, nothing here can. (Equal can't win either when the pinned
      // servants and the CEs alone cost as much as it.)
      const most = PARTY_SIZE * (setBonus + supportBonus);
      if (best && (most < best.score || (most === best.score && mustCost + ceCost - discount(PARTY_SIZE) >= best.cost))) continue;
      const supportBits = support.map(c => ({ bit: bit.get(c.id)!, bonus: c.supportBonus }));
      // A servant's worth here: the bonuses of the party's CEs it fits, and the support's it fits.
      const worth = (mask: number) => ownWorth(mask) + supportBits.reduce((n, b) => n + (mask & b.bit ? b.bonus : 0), 0);
      const mustValue = mustMasks.reduce((n, m) => n + worth(m), 0);

      // Per cost (and Grand or not), only the `slots` best servants can ever be chosen.
      const groups = new Map<string, { s: PartyServant; v: number; grand: boolean }[]>();
      for (const { s, mask, grand } of freeMasks) {
        if (s.cost > budget) continue;
        const key = `${s.cost}/${grand}`;
        const list = groups.get(key) ?? [];
        list.push({ s, v: worth(mask), grand });
        groups.set(key, list);
      }
      const items = [...groups.values()].flatMap(list => list.sort((a, b) => b.v - a.v).slice(0, slots));

      // The most this could reach (the best servants, as if cost didn't matter).
      const ceiling = mustValue + items.map(i => i.v).sort((a, b) => b - a).slice(0, slots).reduce((n, v) => n + v, 0);
      if (best && (ceiling < best.score || (ceiling === best.score && mustCost + ceCost - discount(PARTY_SIZE) >= best.cost))) continue;

      // Knapsack: for each (how many chosen, how many Grands among them, total cost), the most value.
      type Cell = { v: number; picks: PartyServant[] };
      const grandsMax = grandBattle ? slots : 0;
      const table: (Cell | undefined)[][][] = Array.from({ length: slots + 1 }, () =>
        Array.from({ length: grandsMax + 1 }, () => new Array(budget + 1)));
      table[0][0][0] = { v: 0, picks: [] };
      for (const { s, v, grand } of items) {
        const dg = grand ? 1 : 0;
        for (let k = slots - 1; k >= 0; k--) {
          for (let g = grandsMax - dg; g >= 0; g--) {
            for (let c = budget - s.cost; c >= 0; c--) {
              const from = table[k][g][c];
              if (!from) continue;
              const to = table[k + 1][g + dg][c + s.cost];
              if (!to || from.v + v > to.v) table[k + 1][g + dg][c + s.cost] = { v: from.v + v, picks: [...from.picks, s] };
            }
          }
        }
      }
      for (let k = 0; k <= slots; k++) {
        for (let g = 0; g <= grandsMax; g++) {
          const grands = g + mustGrands;
          // Every CE needs a slot: one per servant, a second per Grand.
          if (set.length > must.length + k + grands) continue;
          // The free slots hold at most as many CEs as there are.
          const freeCost = discount(Math.min(grands, set.length));
          for (let c = 0; c <= budget; c++) {
            const cell = table[k][g][c];
            if (!cell) continue;
            const cost = mustCost + c + ceCost - freeCost;
            if (cost > costLimit) continue;
            const members = [...must, ...cell.picks];
            const supportCes: SupportCe[] = support
              .map(ce => {
                const fits = members.filter(s => s.fits.has(ce.id)).length;
                return { id: ce.id, fits, bonus: fits * ce.supportBonus };
              })
              .filter(c => c.bonus > 0);
            const supportPercent = supportCes.reduce((n, c) => n + c.bonus, 0);
            const party: Party = {
              servants: members.map(s => s.id),
              ces: set.map(ce => ce.id),
              support: supportPercent > 0 ? { ces: supportCes, bonus: supportPercent } : null,
              score: mustValue + cell.v,
              own: mustValue + cell.v - supportPercent,
              cost,
            };
            if (better(party, best)) best = party;
          }
        }
      }
    }
  }
  return best;
}

/**
 * For the support, other choices than the party's: each of my bond CEs (one the party has too: a
 * duplicate counts again) by the percent it'd add to the party, best first; none that add nothing.
 */
export function supportCes(party: Party, candidates: PartyServant[], ces: PartyCe[]): SupportCe[] {
  const members = candidates.filter(s => party.servants.includes(s.id));
  return ces
    .map(ce => {
      const fits = members.filter(s => s.fits.has(ce.id)).length;
      return { id: ce.id, fits, bonus: fits * ce.supportBonus };
    })
    .filter(c => c.bonus > 0)
    .sort((a, b) => b.bonus - a.bonus || b.fits - a.fits || a.id - b.id);
}
