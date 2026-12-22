// What servants are effective against (rae-hub: supabase/migrations/*_fgo_effects.sql, filled by
// the sync from Atlas's structured data): read into the browser once, when the "Effective against"
// filter is first used. ~1,100 rows, in pages of 1,000.
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadTranslations, translated, type Machine } from "../i18n/translations";
import type { Trait } from "./traits";

export type EffectSource = "np" | "skill" | "passive" | "append" | "bond_ce";
/** Dealing more (np_special ... enemy_resist_down), then protecting (def_up ... removal_resist). */
export type EffectKind =
  | "np_special" | "damage_up" | "atk_up" | "crit_up" | "death_up" | "enemy_resist_down"
  | "def_up" | "immune" | "resist_up" | "removal_resist";

export interface Effect {
  servant_id: number;
  source: EffectSource;
  source_id: number;
  kind: EffectKind;
  trait_id: number;
  for_allies: boolean;
}

/** Trait id → servant id → the kinds of effect it has against that trait. */
export type EffectIndex = Map<number, Map<number, Set<EffectKind>>>;

export interface EffectData {
  /** The traits effects aim at, with how many servants have one against each. */
  targets: Trait[];
  byTrait: EffectIndex;
}

/** Kinds of effect that deal more against a trait, and that protect from it (in this order). */
export const DEAL_KINDS: EffectKind[] = ["np_special", "damage_up", "atk_up", "crit_up", "death_up", "enemy_resist_down"];
export const PROTECT_KINDS: EffectKind[] = ["def_up", "immune", "resist_up", "removal_resist"];

const PAGE = 1000;

function fail(error: { message: string; code?: string }): never {
  throw Object.assign(new Error(error.message), { code: error.code });
}

async function loadEffectData(supabase: SupabaseClient): Promise<EffectData> {
  const head = await supabase.from("fgo_servant_effects").select("servant_id", { count: "exact", head: true });
  if (head.error) fail(head.error);
  const pages = Math.ceil((head.count ?? 0) / PAGE) || 1;
  const [names, ...rows] = await Promise.all([
    supabase.from("fgo_traits").select("id, name_en").range(0, PAGE - 1),
    ...Array.from({ length: pages }, (_, i) => supabase
      .from("fgo_servant_effects")
      .select("servant_id, trait_id, kind")
      .order("servant_id")
      .order("trait_id")
      .order("source")
      .order("source_id")
      .order("kind")
      .range(i * PAGE, (i + 1) * PAGE - 1)),
  ]);
  if (names.error) fail(names.error);

  const byTrait: EffectIndex = new Map();
  for (const page of rows) {
    if (page.error) fail(page.error);
    for (const { servant_id, trait_id, kind } of page.data as { servant_id: number; trait_id: number; kind: EffectKind }[]) {
      let servants = byTrait.get(trait_id);
      if (!servants) byTrait.set(trait_id, (servants = new Map()));
      let kinds = servants.get(servant_id);
      if (!kinds) servants.set(servant_id, (kinds = new Set()));
      kinds.add(kind);
    }
  }
  const targets = (names.data as { id: number; name_en: string }[])
    .filter(t => byTrait.has(t.id))
    .map(t => ({ id: t.id, name: t.name_en, count: byTrait.get(t.id)!.size }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { targets, byTrait };
}

let cached: Promise<EffectData> | null = null;

/** The effect data, read once per page load (again after a failure). */
export function getEffectData(supabase: SupabaseClient): Promise<EffectData> {
  cached ??= loadEffectData(supabase).catch(error => {
    cached = null;
    throw error;
  });
  return cached;
}

/** One servant's effects, with the trait names: for its sheet. */
export async function loadServantEffects(supabase: SupabaseClient, servantId: number): Promise<(Effect & { trait: string })[]> {
  const { data, error } = await supabase
    .from("fgo_servant_effects")
    .select("servant_id, source, source_id, kind, trait_id, for_allies, fgo_traits(name_en)")
    .eq("servant_id", servantId);
  if (error) fail(error);
  return (data as unknown as (Effect & { fgo_traits: { name_en: string } | null })[])
    .map(({ fgo_traits, ...e }) => ({ ...e, trait: fgo_traits?.name_en ?? `Trait ${e.trait_id}` }));
}

/** A servant's bond CE (the bond 10 reward). */
export interface BondCeInfo {
  id: number;
  collection_no: number;
  name_jp: string;
  name_en: string | null;
  detail_jp: string | null;
  detail_en: string | null;
  face_path: string | null;
  face_thumbhash: string | null;
  portrait_path: string | null;
  portrait_thumbhash: string | null;
  /** Its English fields that are machine translations (i18n/translations.ts). */
  machine?: Machine;
}

/** A servant's bond CE, with the machine English where Atlas has none (i18n/translations.ts). */
export async function loadServantBondCe(supabase: SupabaseClient, servantId: number): Promise<BondCeInfo | null> {
  const [{ data, error }, translations] = await Promise.all([
    supabase
      .from("fgo_servants")
      .select("fgo_ces(id, collection_no, name_jp, name_en, detail_jp, detail_en, face_path, face_thumbhash, portrait_path, portrait_thumbhash)")
      .eq("id", servantId)
      .maybeSingle(),
    loadTranslations(),
  ]);
  if (error) fail(error);
  const ce = (data as unknown as { fgo_ces: BondCeInfo | null } | null)?.fgo_ces ?? null;
  return ce && translated(ce, translations.ces[ce.id], translations);
}
