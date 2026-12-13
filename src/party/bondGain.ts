// Adding a quest's bond to a party (the Party tab): what each servant earns, and where that takes
// its bond. How the bonuses combine is mine to set on the page, not fixed here: each has a rate and
// a group; the bonuses in a group add up, and the groups multiply:
//   base × (1 + bond CEs) × (1 + front line + support in front + bond 15s + event) × (1 + item)
// with the defaults below (from the GamePress bond guide, to check against the game's results).
import type { OwnedServant } from "../api/catalog";
import { LOCKED_FROM, MAX_BOND, isCapped } from "../bond/check";
import { pointsForNext } from "../servants/bond";

export type BonusKey = "ce" | "front" | "supportFront" | "bond15" | "event" | "item";

export interface BonusRule {
  /** In percent. Unused for bond CEs and events: theirs come from the CEs and from me per servant. */
  rate: number;
  /** Bonuses in the same group add up; the groups multiply. */
  group: number;
}

export interface BondRules {
  bonuses: Record<BonusKey, BonusRule>;
  rounding: "floor" | "round" | "ceil";
}

export const BONUS_KEYS: BonusKey[] = ["ce", "front", "supportFront", "bond15", "event", "item"];

export const BONUS_LABEL: Record<BonusKey, string> = {
  ce: "Bond CEs",
  front: "Front line",
  supportFront: "Support in front",
  bond15: "Each bond 15",
  event: "Event",
  item: "Item",
};

export const DEFAULT_BOND_RULES: BondRules = {
  bonuses: {
    ce: { rate: 0, group: 1 },
    front: { rate: 20, group: 2 },
    supportFront: { rate: 4, group: 2 },
    bond15: { rate: 25, group: 2 },
    event: { rate: 0, group: 2 },
    item: { rate: 100, group: 3 },
  },
  rounding: "floor",
};

/** Saved rules (fgo_bond_settings.bond_rules) over the defaults, whatever of them was saved. */
export function withDefaults(saved: unknown): BondRules {
  const s = (saved ?? {}) as Partial<BondRules>;
  const bonuses = { ...DEFAULT_BOND_RULES.bonuses };
  for (const key of BONUS_KEYS) {
    const rule = s.bonuses?.[key];
    if (rule && Number.isFinite(rule.rate) && Number.isFinite(rule.group)) bonuses[key] = { rate: rule.rate, group: rule.group };
  }
  const rounding = s.rounding === "round" || s.rounding === "ceil" ? s.rounding : "floor";
  return { bonuses, rounding };
}

/** The formula as the rules make it: "base × (1 + Bond CEs) × (1 + Front line + …) × (1 + Item)". */
export function formulaText(rules: BondRules): string {
  const groups = new Map<number, string[]>();
  for (const key of BONUS_KEYS) {
    const g = rules.bonuses[key].group;
    groups.set(g, [...(groups.get(g) ?? []), BONUS_LABEL[key]]);
  }
  const parts = [...groups].sort(([a], [b]) => a - b).map(([, names]) => `(1 + ${names.join(" + ")})`);
  return `base × ${parts.join(" × ")}`;
}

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
  /** My event bonus for it, in percent. */
  event: number;
}

export interface Gain {
  points: number;
  /** Each bonus as it counted for this servant, in percent. */
  terms: Record<BonusKey, number>;
  /** Each group's sum, in percent, by group number. */
  groups: [number, number][];
  multiplier: number;
}

/** What one of the party's servants earns from a quest's `base` bond; null for the support. */
export function bondGain(base: number, member: GainMember, party: GainMember[], rules: BondRules, item: boolean): Gain | null {
  if (member.support) return null;
  const b = rules.bonuses;
  const supportInFront = party.some(p => p.support && p.slot < 3);
  const bond15s = party.filter(p => !p.support && p.servantId !== member.servantId && p.bondLevel >= 15).length;
  const terms: Record<BonusKey, number> = {
    ce: member.ce,
    front: member.slot < 3 ? b.front.rate : 0,
    supportFront: supportInFront ? b.supportFront.rate : 0,
    bond15: bond15s * b.bond15.rate,
    event: member.event,
    item: item ? b.item.rate : 0,
  };
  const sums = new Map<number, number>();
  for (const key of BONUS_KEYS) sums.set(b[key].group, (sums.get(b[key].group) ?? 0) + terms[key]);
  const groups = [...sums].sort(([x], [y]) => x - y);
  const multiplier = groups.reduce((m, [, percent]) => m * (1 + percent / 100), 1);
  // A hair over, so 1000 × 1.5 isn't 1499.9999 rounded down.
  const raw = base * multiplier + 1e-7;
  const points = rules.rounding === "ceil" ? Math.ceil(raw - 2e-7) : rules.rounding === "round" ? Math.round(raw) : Math.floor(raw);
  return { points, terms, groups, multiplier };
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
  if (isCapped(o, growth) && !lanternUsed) return { ...unchanged, blocked: "lantern" };
  let level = o.bond_level;
  let left = o.bond_points_left;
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
