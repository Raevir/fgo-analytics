// Adding a quest's bond to a party (the Party tab): what each servant earns, and where that takes
// its bond:
//   base × (1 + front line 20% + support in front 4%) × (1 + bond CEs + event + 25% per bond 15)
// rounded down after each bracket, then × 2 with a teapot. There's no official formula; the grouping
// is AppMedia's (appmedia.jp/fategrandorder/561673: its table of party totals comes out of this) and
// gives a player's result in the game (x.com/rb2009a/status/2022834258591773023, in the tests). The
// rounding is one player's account (x.com/Looser90060474/status/1699048514393878939); whether the
// teapot doubles before or after it is a guess. Either way it's a point or two. The 25% is a skill
// each servant gets at bond 15 (Guidance of the Visionary Flames), for the whole party, itself too:
// Atlas has it aimed at `ptFull`, not `ptOtherFull`. Bond CEs that add points (not a percent) add
// them after both brackets, before the teapot: also a guess.
import type { OwnedServant } from "../api/catalog";
import { LOCKED_FROM, MAX_BOND, isCapped } from "../bond/check";
import { pointsForNext, totalPoints } from "../servants/bond";

export type BonusKey = "front" | "supportFront" | "ce" | "event" | "bond15";

/** In percent. */
const FRONT = 20;
const SUPPORT_IN_FRONT = 4;
const EACH_BOND_15 = 25;

/** The sum, as the window shows it. */
export const FORMULA = `(quest bond × (1 + front ${FRONT}% + support in front ${SUPPORT_IN_FRONT}%) × (1 + ${EACH_BOND_15}% per bond 15 + event + bond CEs) + bond CE points) × 2 with a teapot`;

/** One of the party's servants, as the sum needs it. */
export interface GainMember {
  /** 0-5, the front line 0-2. */
  slot: number;
  servantId: number;
  /** A friend's support: earns nothing, and its bond 15 bonus doesn't count. */
  support: boolean;
  bondLevel: number;
  /** What the party's bond CEs give it, in percent (each CE it fits, the support's at its support rate). */
  ce: number;
  /** What the party's bond CEs that add points give it (each CE it fits). */
  cePoints?: number;
  /** My event bonus for it, in percent. */
  event: number;
}

export interface Gain {
  points: number;
  /** Each bonus as it counted for this servant, in percent. */
  terms: Record<BonusKey, number>;
  /** The bond CEs' points that counted. */
  cePoints: number;
}

/** `points` with `percent` more, rounded down (a hair over, so 1000 × 1.15 isn't 1149). */
const more = (points: number, percent: number) => Math.floor(points * (100 + percent) / 100 + 1e-7);

/** What one of the party's servants earns from a quest's `base` bond; null for the support. */
export function bondGain(base: number, member: GainMember, party: GainMember[], teapot: boolean): Gain | null {
  if (member.support) return null;
  const bond15s = party.filter(p => !p.support && p.bondLevel >= 15).length;
  const terms: Record<BonusKey, number> = {
    front: member.slot < 3 ? FRONT : 0,
    supportFront: party.some(p => p.support && p.slot < 3) ? SUPPORT_IN_FRONT : 0,
    ce: member.ce,
    event: member.event,
    bond15: bond15s * EACH_BOND_15,
  };
  const placed = more(base, terms.front + terms.supportFront);
  const cePoints = member.cePoints ?? 0;
  return { points: (more(placed, terms.ce + terms.event + terms.bond15) + cePoints) * (teapot ? 2 : 1), terms, cePoints };
}

export interface BondResult {
  bond_level: number;
  bond_points_left: number;
  /** Points that counted. */
  added: number;
  /** Levels gained. */
  levels: number;
  /** Why none counted: at bond 16, or waiting for a Lantern of Chaldea (bond 10-15). */
  blocked: "max" | "lantern" | "no data" | null;
}

/**
 * A servant's bond after `points` more: level by level, each new one with all its points to go.
 * From bond 10 on, each level needs a Lantern of Chaldea before its points count: reaching one stops
 * there (what's left over is lost), and a servant waiting for one (isCapped) gains nothing unless
 * `lanternUsed` says it has been used.
 */
export function applyBond(o: OwnedServant, growth: number[], points: number, lanternUsed = false): BondResult {
  const unchanged = { bond_level: o.bond_level, bond_points_left: o.bond_points_left, added: 0, levels: 0 };
  if (o.bond_level >= MAX_BOND) return { ...unchanged, blocked: "max" };
  if (growth.length < MAX_BOND) return { ...unchanged, blocked: "no data" };
  const capped = isCapped(o, growth);
  if (capped && !lanternUsed) return { ...unchanged, blocked: "lantern" };
  let level = o.bond_level;
  // Waiting for a Lantern, all of the level's points are still to go (also when entered as 0).
  let left = capped ? pointsForNext(growth, level) ?? 0 : o.bond_points_left;
  let rest = points;
  while (rest > 0) {
    if (rest < left) { left -= rest; rest = 0; break; }
    rest -= left;
    level++;
    if (level >= MAX_BOND) { left = 0; break; }
    left = pointsForNext(growth, level) ?? 0;
    if (level >= LOCKED_FROM) break;
  }
  return { bond_level: level, bond_points_left: left, added: points - rest, levels: level - o.bond_level, blocked: null };
}

/**
 * A servant's bond from what the game shows after playing: `left`, the points to its next level
 * (null: not typed), and `level` where I typed it too. Without a level it's worked out: the same one
 * while no more is left than before, otherwise the first one after it that has that many to go (0
 * left: the next one is reached). A level that needed a Lantern is passed: the game's own numbers say
 * it was used. Null: no level has that many points. With a level typed, `added` may be negative (a
 * correction).
 */
export function bondAt(o: OwnedServant, growth: number[], left: number | null, level: number | null): BondResult | null {
  const unchanged = { bond_level: o.bond_level, bond_points_left: o.bond_points_left, added: 0, levels: 0, blocked: null };
  if (o.bond_level >= MAX_BOND) return { ...unchanged, blocked: "max" };
  if (growth.length < MAX_BOND) return { ...unchanged, blocked: "no data" };
  if (left === null && (level === null || level === o.bond_level)) return unchanged;
  const nextFor = (l: number) => (l >= MAX_BOND ? 0 : pointsForNext(growth, l) ?? 0);
  const capped = isCapped(o, growth);
  // Waiting for a Lantern, all of the level's points are still to go (also when entered as 0).
  const before = capped ? nextFor(o.bond_level) : o.bond_points_left;
  let at = level;
  let to = left;
  if (at === null) {
    if (left === 0 && capped) return unchanged;
    at = o.bond_level;
    if (left === 0) { at++; to = null; } else if (left! > before) {
      do at++; while (at < MAX_BOND && left! > nextFor(at));
      if (at >= MAX_BOND) return null;
    }
  }
  if (at > MAX_BOND) return null;
  // A new level starts with all its points to go; the highest has none.
  to = at === MAX_BOND ? 0 : to ?? nextFor(at);
  if (to > nextFor(at)) return null;
  const total = (l: number, n: number) => totalPoints(growth, l, l >= LOCKED_FROM && n === 0 ? nextFor(l) : n) ?? 0;
  return { bond_level: at, bond_points_left: to, added: total(at, to) - total(o.bond_level, before), levels: at - o.bond_level, blocked: null };
}

/** The most quests a session is taken to have. */
export const MAX_QUESTS = 999;
/** How far (points a quest) a servant's bond may be from the sum's: its rounding is partly a guess. */
const SLACK = 2;

/** One of my servants in the party, for several quests in a row. */
export interface Player { gains: GainMember; owned: OwnedServant; growth: number[] }

/**
 * The same quest over and over: after each, every servant's bond and the points it was given in all
 * (counted or not). Quest by quest, as a servant reaching bond 15 on the way gives more from then on.
 * `unlocked`: the one whose Lantern was used, if it was waiting for one.
 */
function* questByQuest(base: number, players: Player[], support: GainMember | null, teapot: boolean, unlocked?: number) {
  let now = players.map(p => p.owned);
  let given = players.map(() => 0);
  for (let n = 1; n <= MAX_QUESTS; n++) {
    const members = players.map((p, i) => ({ ...p.gains, bondLevel: now[i].bond_level }));
    const party = support ? [...members, support] : members;
    const points = members.map(m => bondGain(base, m, party, teapot)?.points ?? 0);
    given = given.map((g, i) => g + points[i]);
    now = players.map((p, i) => {
      const { bond_level, bond_points_left } = applyBond(now[i], p.growth, points[i], n === 1 && p.gains.servantId === unlocked);
      return { ...now[i], bond_level, bond_points_left };
    });
    yield { n, now, given };
  }
}

/** Each servant's bond after `count` of the same quest. */
export function playQuests(base: number, players: Player[], support: GainMember | null, teapot: boolean, count: number): BondResult[] {
  let end = players.map(p => p.owned);
  if (count > 0) for (const { n, now } of questByQuest(base, players, support, teapot)) {
    end = now;
    if (n >= count) break;
  }
  return players.map((p, i) => {
    const still = applyBond(p.owned, p.growth, 0);
    if (still.blocked) return still;
    return bondAt(p.owned, p.growth, end[i].bond_points_left, end[i].bond_level) ?? still;
  });
}

/**
 * How many of the quest one servant's bond (`after`, from bondAt) comes from, and how far off its
 * points are from that many (0 when within the sum's rounding). Null when it can't be told: nothing
 * gained, or it stopped at a level that needs a Lantern (or the highest), where the rest is lost.
 */
export function questsFor(base: number, players: Player[], support: GainMember | null, teapot: boolean, servantId: number, after: BondResult): { count: number; off: number } | null {
  const at = players.findIndex(p => p.gains.servantId === servantId);
  if (at < 0 || base <= 0 || after.added <= 0 || after.bond_level >= MAX_BOND) return null;
  const { owned, growth } = players[at];
  if (after.levels > 0 && isCapped({ ...owned, bond_level: after.bond_level, bond_points_left: after.bond_points_left }, growth)) return null;
  let before = 0;
  for (const { n, given } of questByQuest(base, players, support, teapot, servantId)) {
    const points = given[at];
    if (points >= after.added) {
      // The nearer of this many and one fewer; at least one.
      const fewer = n > 1 && after.added - before < points - after.added;
      const count = fewer ? n - 1 : n;
      const off = after.added - (fewer ? before : points);
      return { count, off: Math.abs(off) <= SLACK * (teapot ? 2 : 1) * count ? 0 : off };
    }
    before = points;
  }
  return null;
}
