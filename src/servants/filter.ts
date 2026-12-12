// What the servant list shows: search, filters and sort, all in the browser (the whole catalog is
// ~500 rows, loaded once).
import type { OwnedServant, ServantSummary } from "../api/catalog";
import { classInfo, classKey } from "./classes";
import { totalPoints } from "./bond";
import type { EffectIndex, EffectKind } from "../api/effects";

export type OwnedFilter = "all" | "owned" | "missing";
export type SortKey = "number" | "rarity" | "class" | "name" | "level" | "np" | "bond";
export type Lang = "en" | "jp";

export interface ListOptions {
  search: string;
  /** Class keys (classKey); empty: every class. */
  classes: string[];
  /** Rarities 0-5; empty: every rarity. */
  rarities: number[];
  owned: OwnedFilter;
  /** Trait ids; empty: no trait filter. */
  traits: number[];
  /** Whether a servant needs all the chosen traits, or any one of them. */
  traitMode: "all" | "any";
  /** Enemy trait ids: servants with an effect against any of them (special attack, damage up...). */
  effective: number[];
  /** Which kinds of effect count (special attack, immune...); empty: every kind. */
  effectiveKinds: EffectKind[];
  sort: SortKey;
  descending: boolean;
}

export const DEFAULT_OPTIONS: ListOptions = {
  search: "",
  classes: [],
  rarities: [],
  owned: "all",
  traits: [],
  traitMode: "all",
  effective: [],
  effectiveKinds: [],
  sort: "number",
  descending: false,
};

/** Whether anything narrows the list (search excluded: it's shown in its own field). */
export const isFiltered = (o: ListOptions) =>
  o.classes.length > 0 || o.rarities.length > 0 || o.owned !== "all" || o.traits.length > 0 || o.effective.length > 0;

/** How many filters are on, for the phone's Filters button. */
export const filterCount = (o: ListOptions) =>
  o.classes.length + o.rarities.length + (o.owned !== "all" ? 1 : 0) + o.traits.length + o.effective.length;

/** Whether a servant has an effect of one of these kinds (any kind, when none) against any of these traits. */
export function isEffective(index: EffectIndex, servantId: number, traits: number[], kinds: EffectKind[]): boolean {
  return traits.some(t => {
    const has = index.get(t)?.get(servantId);
    return !!has && (kinds.length === 0 || kinds.some(k => has.has(k)));
  });
}

/** Whether a servant's traits match the chosen ones. */
export function matchesTraits(has: Set<number> | undefined, chosen: number[], mode: "all" | "any"): boolean {
  if (chosen.length === 0) return true;
  if (!has) return false;
  return mode === "all" ? chosen.every(t => has.has(t)) : chosen.some(t => has.has(t));
}

/** For matching names: lower case, no accents, full-width letters as normal ones ("Ａ" → "a"). */
export function normalize(text: string): string {
  return text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Whether a servant matches the search: every word in its English or Japanese name, or its number
 * ("2", "#2").
 */
export function matchesSearch(servant: ServantSummary, search: string): boolean {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  if (words.length === 1 && /^#?\d+$/.test(words[0])) {
    return servant.collection_no === Number(words[0].replace("#", ""));
  }
  const names = normalize(`${servant.name_en ?? ""} ${servant.name_jp}`);
  return words.every(word => names.includes(word));
}

/** The name in the chosen language; English falls back to Japanese where there's none yet. */
export const displayName = (s: { name_en: string | null; name_jp: string }, lang: Lang = "en") =>
  lang === "jp" ? s.name_jp : (s.name_en ?? s.name_jp);

export function listServants(
  servants: ServantSummary[],
  owned: Map<number, OwnedServant>,
  o: ListOptions,
  /** Each servant's trait ids; null while not loaded (the trait filter then waits). */
  servantTraits: Map<number, Set<number>> | null = null,
  lang: Lang = "en",
  /** Enemy trait id → servants effective against it, and how; null while not loaded (that filter then waits). */
  effectiveBy: EffectIndex | null = null,
): ServantSummary[] {
  const traitFilter = o.traits.length > 0 && servantTraits !== null;
  const shown = servants.filter(s =>
    matchesSearch(s, o.search)
    && (o.classes.length === 0 || o.classes.includes(classKey(s.class_name)))
    && (o.rarities.length === 0 || o.rarities.includes(s.rarity))
    && (o.owned === "all" || (o.owned === "owned") === owned.has(s.id))
    && (!traitFilter || matchesTraits(servantTraits.get(s.id), o.traits, o.traitMode))
    && (o.effective.length === 0 || effectiveBy === null || isEffective(effectiveBy, s.id, o.effective, o.effectiveKinds)));

  const byNumber = (a: ServantSummary, b: ServantSummary) => a.collection_no - b.collection_no;
  const bondRank = (s: ServantSummary) => owned.get(s.id)?.bond_level ?? -1;
  const bondPoints = (s: ServantSummary) => {
    const o = owned.get(s.id);
    return o ? totalPoints(s.bond_growth, o.bond_level, o.bond_points_left) ?? 0 : 0;
  };
  const compare: Record<SortKey, (a: ServantSummary, b: ServantSummary) => number> = {
    number: byNumber,
    rarity: (a, b) => a.rarity - b.rarity,
    class: (a, b) => classInfo(a.class_name).order - classInfo(b.class_name).order,
    name: (a, b) => displayName(a, lang).localeCompare(displayName(b, lang), lang === "jp" ? "ja" : "en"),
    // Servants I don't own sort below level 1.
    level: (a, b) => (owned.get(a.id)?.level ?? 0) - (owned.get(b.id)?.level ?? 0),
    np: (a, b) => (owned.get(a.id)?.np_level ?? 0) - (owned.get(b.id)?.np_level ?? 0),
    // Below bond 0; within a level, the one with more points toward the next first.
    bond: (a, b) => bondRank(a) - bondRank(b) || bondPoints(a) - bondPoints(b),
  };
  const sign = o.descending ? -1 : 1;
  // Ties by number, always ascending, so the order is stable and predictable.
  return shown.sort((a, b) => sign * compare[o.sort](a, b) || byNumber(a, b));
}
