// Grand Servants: which of my servants can be my Grand of their class. One per standard class
// (Saber to Berserker); the extra classes in two groups, up to two Grands per group and never two
// of one class: Extra I (Ruler, Avenger, Shielder, Moon Cancer) and Extra II (Beast, Pretender,
// Alter Ego, Foreigner).
import { classKey } from "./classes";

/** The extra classes' groups (classKey names) and how many Grands each may have. */
export const GRAND_GROUPS: { name: string; classes: string[]; max: number }[] = [
  { name: "Extra I", classes: ["ruler", "avenger", "shielder", "moonCancer"], max: 2 },
  { name: "Extra II", classes: ["beast", "pretender", "alterEgo", "foreigner"], max: 2 },
];

export interface GrandServant {
  servantId: number;
  /** Atlas's class name (any Beast's counts as Beast). */
  className: string;
}

export type GrandChange =
  /** It can be made Grand; these stop being Grand (the one of its class, if any). */
  | { ok: true; replaces: number[] }
  /** Its group already has as many Grands as it may, of other classes. */
  | { ok: false; group: string; grands: number[] };

/** What making `servant` my Grand of its class does, given my Grands now. */
export function grandChange(servant: GrandServant, grands: GrandServant[]): GrandChange {
  const key = classKey(servant.className);
  const others = grands.filter(g => g.servantId !== servant.servantId);
  // One per class, always: the Grand of its class now is replaced.
  const sameClass = others.filter(g => classKey(g.className) === key).map(g => g.servantId);
  const group = GRAND_GROUPS.find(g => g.classes.includes(key));
  if (group) {
    const inGroup = others.filter(g => group.classes.includes(classKey(g.className)) && !sameClass.includes(g.servantId));
    if (inGroup.length >= group.max) return { ok: false, group: group.name, grands: inGroup.map(g => g.servantId) };
  }
  return { ok: true, replaces: sameClass };
}
