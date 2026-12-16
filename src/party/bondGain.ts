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
import { pointsForNext } from "../servants/bond";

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
