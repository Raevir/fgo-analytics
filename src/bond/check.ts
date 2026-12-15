// The bond CE check: which of my servants each bond CE fits, and which servants are worth farming.
import type { OwnedServant } from "../api/catalog";
import { pointsForNext } from "../servants/bond";
import type { BondCeDraft, ConditionGroup } from "../api/bondCes";

/** The highest bond level (since the game's latest update; the database's limit too). */
export const MAX_BOND = 16;
/** From this level on, the next one needs a Lantern of Chaldea to unlock before points count. */
export const LOCKED_FROM = 10;

/**
 * Whether a servant with these traits fits a CE: every group matches. No groups: fits no one,
 * unless the CE is for everyone (`forAll`: Chaldea Lunchtime, Teatime).
 */
export function fits(traits: Set<number> | undefined, conditions: ConditionGroup[], forAll = false): boolean {
  if (forAll) return true;
  if (!traits || conditions.length === 0) return false;
  return conditions.every(group => group.traits.length > 0 && (group.mode === "all"
    ? group.traits.every(t => traits.has(t))
    : group.traits.some(t => traits.has(t))));
}

/** At bond 16: nothing left to farm. */
export const isMaxBond = (o: OwnedServant) => o.bond_level >= MAX_BOND;

/**
 * Bond 10-15 waiting for a Lantern of Chaldea, so farming adds nothing: until it's used the game
 * counts no points, so all of the next level's are still to go (or none, entered as 0).
 * @param growth the servant's `bond_growth`
 */
export function isCapped(o: OwnedServant, growth: number[]): boolean {
  if (o.bond_level < LOCKED_FROM || o.bond_level >= MAX_BOND) return false;
  return o.bond_points_left === 0 || o.bond_points_left === pointsForNext(growth, o.bond_level);
}

/**
 * The seven bond CEs the old app had built in, matched to Atlas (numbers, icons, trait ids; each
 * checked against its effect text, e.g. 〔混沌かつ七騎士〕 for Those from Chaldea).
 */
const SEVEN_KNIGHTS = [100, 101, 102, 103, 104, 105, 106];
const face = (id: number) => `https://static.atlasacademy.io/JP/Faces/f_${id}.png`;
const portrait = (id: number) => {
  const ceId = id / 10;
  return `https://static.atlasacademy.io/JP/CharaGraph/${ceId}/${ceId}a.png`;
};
export const STARTER_CES: BondCeDraft[] = ([
  [1949, "From NFF with Love", "ＮＦＦから愛をこめて", 94074800, [{ mode: "any", traits: [2821] }]],
  [2020, "Chaldea Morning", "カルデア・モーニング", 94077400, [{ mode: "any", traits: [2654] }]],
  [2052, "Checking Reports", "レポートチェック", 94078500, [{ mode: "all", traits: [300, 303] }]],
  [2209, "Needle of Sincerity", "至誠の一針", 94083900, [{ mode: "any", traits: [2780] }]],
  [2233, "Blessed Bride", "幸せな花嫁へ", 94085900, [{ mode: "all", traits: [2, 300] }]],
  [2437, "Foreign God", "異星の神", 94088000, [{ mode: "any", traits: [203, 304] }]],
  [2509, "Those from Chaldea", "カルデアの者", 94089900, [{ mode: "all", traits: [301] }, { mode: "any", traits: SEVEN_KNIGHTS }]],
] as [number, string, string, number, ConditionGroup[]][]).map(([collection_no, name_en, name_jp, faceId, conditions], position) => ({
  // Their cost is looked up on Atlas when the list loads (BondPage).
  collection_no, name_en, name_jp,
  face_url: face(faceId), face_thumbhash: null,
  portrait_url: portrait(faceId), portrait_thumbhash: null, portrait_position: "center",
  conditions, position, cost: null, bonus: 20, bonus_type: "percent", support_bonus: null, for_all: false,
}));
