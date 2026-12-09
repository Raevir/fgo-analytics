// The game data (rae-hub: supabase/migrations/*_fgo.sql), read through the hub's Supabase client.
import type { SupabaseClient } from "@supabase/supabase-js";

export const ART_BUCKET = "fgo-art";

/** A servant as the list shows it. */
export interface ServantSummary {
  id: number;
  collection_no: number;
  name_jp: string;
  name_en: string | null;
  class_name: string;
  rarity: number;
  face_path: string | null;
  na_released: boolean;
}

/** The address of a file in the public `fgo-art` bucket (kept on the device by the hub's service worker). */
export function artUrl(supabase: SupabaseClient, path: string): string {
  return supabase.storage.from(ART_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Postgres's "no such table": the FGO migration hasn't been applied to this project. */
export const isMissingTable = (error: { code?: string } | null) => error?.code === "42P01" || error?.code === "PGRST205";

export async function listServants(supabase: SupabaseClient): Promise<ServantSummary[]> {
  const { data, error } = await supabase
    .from("fgo_servants")
    .select("id, collection_no, name_jp, name_en, class_name, rarity, face_path, na_released")
    .order("collection_no");
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data;
}
