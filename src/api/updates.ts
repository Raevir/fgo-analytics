// What the syncs changed in the game's data that I haven't looked over yet (fgo_sync_changes, written by
// scripts/sync-atlas.mjs; looked over: a row in fgo_sync_reviews).
import type { SupabaseClient } from "@supabase/supabase-js";
import { isMissingTable } from "./catalog";
import type { SkillValue } from "./skillValues";
import type { TextFields, TextKind } from "./textEdits";

/** One version: its texts as Atlas has them, its values (not a name's or a CE's), and where the servant has it. */
export interface Version extends Partial<TextFields> {
  effect_values?: SkillValue[] | null;
  /** "Skill 2", "Noble Phantasm", "Bond CE"; none for a servant's name. */
  place?: string;
}

export interface Update {
  id: number;
  kind: TextKind | "ce";
  source_id: number;
  /** Null: several servants share it. */
  servant_id: number | null;
  what: "new" | "changed";
  /** For a new one: the version it follows, if it's a rank-up. */
  before: Version | null;
  after: Version;
  found_at: string;
}

/** The most listed at once; more come as these are looked over. */
const MOST = 300;

/** Oldest first. None before the table exists. */
export async function loadUpdates(supabase: SupabaseClient): Promise<Update[]> {
  const { data, error } = await supabase
    .from("fgo_sync_changes")
    .select("id, kind, source_id, servant_id, what, before, after, found_at, fgo_sync_reviews(change_id)")
    .is("fgo_sync_reviews", null)
    .order("id")
    .limit(MOST);
  if (isMissingTable(error)) return [];
  if (error) throw new Error(error.message);
  return data as unknown as Update[];
}

export async function markReviewed(supabase: SupabaseClient, userId: string, ids: number[]): Promise<void> {
  const { error } = await supabase.from("fgo_sync_reviews").insert(ids.map(change_id => ({ user_id: userId, change_id })));
  if (error && error.code !== "23505") throw new Error(error.message); // 23505: looked over already (another tab)
}

export async function unmarkReviewed(supabase: SupabaseClient, ids: number[]): Promise<void> {
  const { error } = await supabase.from("fgo_sync_reviews").delete().in("change_id", ids);
  if (error) throw new Error(error.message);
}
