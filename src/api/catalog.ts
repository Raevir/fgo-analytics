// The game data and my progress (rae-hub: supabase/migrations/*_fgo.sql), read through the hub's
// Supabase client.
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadTranslations, translated, type Machine } from "../i18n/translations";

export const ART_BUCKET = "fgo-art";

/** A servant as the list shows it. */
export interface ServantSummary {
  id: number;
  collection_no: number;
  name_jp: string;
  name_en: string | null;
  /** Its English name is a machine translation (i18n/translations.ts). */
  machine?: Machine;
  class_name: string;
  rarity: number;
  /** Its cost in a party (0 until synced with costs). */
  cost: number;
  face_path: string | null;
  face_thumbhash: string | null;
  /** The full portrait, for the list's hover card on desktop. */
  portrait_path: string | null;
  portrait_thumbhash: string | null;
  na_released: boolean;
  /** Total bond points for each level from 1 (servant.ts, bond.ts). */
  bond_growth: number[];
}

/** How far I've raised a servant I own. */
export interface OwnedServant {
  servant_id: number;
  level: number;
  ascension: number;
  np_level: number;
  bond_level: number;
  /** Points still needed for the next bond level, as the game shows them ("Next"). */
  bond_points_left: number;
  /** My Grand Servant of its class (src/servants/grand.ts has the rules). */
  grand: boolean;
}

/** The address of a file in the public `fgo-art` bucket (kept on the device by the hub's service worker). */
export function artUrl(supabase: SupabaseClient, path: string): string {
  return supabase.storage.from(ART_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Postgres's "no such table": the FGO migration hasn't been applied to this project. */
export const isMissingTable = (error: { code?: string } | null) => error?.code === "42P01" || error?.code === "PGRST205";

/** Supabase answers at most 1,000 rows a request (its `max_rows`); bigger tables are read in pages. */
const PAGE = 1000;

type Page<T> = (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string; code?: string } | null }>;

async function readAll<T>(page: Page<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw Object.assign(new Error(error.message), { code: error.code });
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

/** Every servant, in the game's order; a machine English name where Atlas has none (i18n/translations.ts). */
export async function listServants(supabase: SupabaseClient): Promise<ServantSummary[]> {
  const [servants, translations] = await Promise.all([
    readAll<ServantSummary>((from, to) => supabase
      .from("fgo_servants")
      .select("id, collection_no, name_jp, name_en, class_name, rarity, cost, face_path, face_thumbhash, portrait_path, portrait_thumbhash, na_released, bond_growth")
      .order("collection_no")
      .range(from, to)),
    loadTranslations(),
  ]);
  return servants.map(s => translated(s, translations.servants[s.id], translations));
}

/** The servants I own (row-level security returns only mine). */
export function listOwned(supabase: SupabaseClient): Promise<OwnedServant[]> {
  return readAll((from, to) => supabase
    .from("fgo_owned_servants")
    .select("servant_id, level, ascension, np_level, bond_level, bond_points_left, grand")
    .order("servant_id")
    .range(from, to));
}
