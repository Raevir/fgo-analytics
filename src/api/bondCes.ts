// My bond CEs (rae-hub: supabase/migrations/*_fgo_bond_ces.sql), and looking a CE up on Atlas.
import { track } from "@reavir/ui";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Every group must match; a group needs all, or any one, of its traits. */
export interface ConditionGroup {
  mode: "all" | "any";
  traits: number[];
}

export interface BondCe {
  id: number;
  collection_no: number | null;
  name_en: string;
  name_jp: string | null;
  face_url: string | null;
  conditions: ConditionGroup[];
  position: number;
}

export type BondCeDraft = Omit<BondCe, "id">;

function fail(error: { message: string; code?: string }): never {
  throw Object.assign(new Error(error.message), { code: error.code });
}

const COLUMNS = "id, collection_no, name_en, name_jp, face_url, conditions, position";

export async function listBondCes(supabase: SupabaseClient): Promise<BondCe[]> {
  const { data, error } = await supabase.from("fgo_bond_ces").select(COLUMNS).order("position").order("id");
  if (error) fail(error);
  return data as BondCe[];
}

export async function createBondCes(supabase: SupabaseClient, drafts: BondCeDraft[]): Promise<BondCe[]> {
  const { data, error } = await supabase.from("fgo_bond_ces").insert(drafts).select(COLUMNS);
  if (error) fail(error);
  return data as BondCe[];
}

export async function updateBondCe(supabase: SupabaseClient, ce: BondCe): Promise<void> {
  const { id, ...fields } = ce;
  const { error } = await supabase.from("fgo_bond_ces").update(fields).eq("id", id);
  if (error) fail(error);
}

export async function deleteBondCe(supabase: SupabaseClient, id: number): Promise<void> {
  const { error } = await supabase.from("fgo_bond_ces").delete().eq("id", id);
  if (error) fail(error);
}

/** What Atlas Academy knows about a CE: name, icon, and who it's for when that's a simple list. */
export interface AtlasCe {
  collection_no: number;
  name_en: string;
  name_jp: string;
  face_url: string | null;
  /** From its bond-up effect's target traits (any of them); empty when Atlas doesn't list them. */
  conditions: ConditionGroup[];
  /** The effect as the game words it (Japanese). */
  detail: string | null;
}

interface AtlasFunction {
  funcType: string;
  functvals?: { id: number }[];
}

/** Looks a CE up by its number on Atlas Academy's API (it allows calls from any page). */
export async function lookUpCe(collectionNo: number): Promise<AtlasCe | null> {
  // Counted for the hub's loading line, like the Supabase requests.
  const response = await track(fetch(`https://api.atlasacademy.io/nice/JP/equip/${collectionNo}?lang=en`));
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Atlas Academy answered ${response.status}`);
  const ce = await response.json() as {
    collectionNo: number;
    name: string;
    originalName: string;
    extraAssets?: { faces?: { equip?: Record<string, string> } };
    skills?: { detail?: string; functions: AtlasFunction[] }[];
  };
  const faces = ce.extraAssets?.faces?.equip;
  const bondUp = ce.skills?.flatMap(s => s.functions).find(f => f.funcType === "servantFriendshipUp");
  const traits = [...new Set(bondUp?.functvals?.map(t => t.id) ?? [])];
  return {
    collection_no: ce.collectionNo,
    name_en: ce.name,
    name_jp: ce.originalName,
    face_url: faces ? (Object.values(faces)[0] ?? null) : null,
    conditions: traits.length > 0 ? [{ mode: "any", traits }] : [],
    detail: ce.skills?.[0]?.detail ?? null,
  };
}
