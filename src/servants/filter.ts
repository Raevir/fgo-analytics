// What the servant list shows: search, filters and sort, all in the browser (the whole catalog is
// ~500 rows, loaded once).
import type { OwnedServant, ServantSummary } from "../api/catalog";
import { classInfo, classKey } from "./classes";

export type OwnedFilter = "all" | "owned" | "missing";
export type SortKey = "number" | "rarity" | "class" | "name" | "level";

export interface ListOptions {
  search: string;
  /** Class keys (classKey); empty: every class. */
  classes: string[];
  /** Rarities 0-5; empty: every rarity. */
  rarities: number[];
  owned: OwnedFilter;
  sort: SortKey;
  descending: boolean;
}

export const DEFAULT_OPTIONS: ListOptions = {
  search: "",
  classes: [],
  rarities: [],
  owned: "all",
  sort: "number",
  descending: false,
};

/** Whether anything narrows the list (search excluded: it's shown in its own field). */
export const isFiltered = (o: ListOptions) => o.classes.length > 0 || o.rarities.length > 0 || o.owned !== "all";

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

export const displayName = (s: ServantSummary) => s.name_en ?? s.name_jp;

export function listServants(
  servants: ServantSummary[],
  owned: Map<number, OwnedServant>,
  o: ListOptions,
): ServantSummary[] {
  const shown = servants.filter(s =>
    matchesSearch(s, o.search)
    && (o.classes.length === 0 || o.classes.includes(classKey(s.class_name)))
    && (o.rarities.length === 0 || o.rarities.includes(s.rarity))
    && (o.owned === "all" || (o.owned === "owned") === owned.has(s.id)));

  const byNumber = (a: ServantSummary, b: ServantSummary) => a.collection_no - b.collection_no;
  const compare: Record<SortKey, (a: ServantSummary, b: ServantSummary) => number> = {
    number: byNumber,
    rarity: (a, b) => a.rarity - b.rarity,
    class: (a, b) => classInfo(a.class_name).order - classInfo(b.class_name).order,
    name: (a, b) => displayName(a).localeCompare(displayName(b)),
    // Servants I don't own sort below level 1.
    level: (a, b) => (owned.get(a.id)?.level ?? 0) - (owned.get(b.id)?.level ?? 0),
  };
  const sign = o.descending ? -1 : 1;
  // Ties by number, always ascending, so the order is stable and predictable.
  return shown.sort((a, b) => sign * compare[o.sort](a, b) || byNumber(a, b));
}
