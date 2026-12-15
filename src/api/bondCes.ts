// My bond CEs (rae-hub: supabase/migrations/*_fgo_bond_ces.sql), and looking a CE up on Atlas.
import { track } from "@reavir/ui";
import { thumbHashOf } from "@reavir/thumbhash";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Every group must match; a group needs all, or any one, of its traits. */
export interface ConditionGroup {
  mode: "all" | "any";
  traits: number[];
}

export type CeBonusType = "percent" | "points";
export type CePortraitPosition = "top" | "center" | "bottom";

export interface BondCe {
  id: number;
  collection_no: number | null;
  name_en: string;
  name_jp: string | null;
  face_url: string | null;
  face_thumbhash: string | null;
  portrait_url: string | null;
  portrait_thumbhash: string | null;
  portrait_position: CePortraitPosition;
  conditions: ConditionGroup[];
  position: number;
  /** Its cost in a party (12 for 5 stars, 9 for 4...); null until looked up on Atlas. */
  cost: number | null;
  /** Bond percent or fixed points for each party member it fits. */
  bonus: number;
  bonus_type: CeBonusType;
  /** The same bonus when a support holds it; null: the same as `bonus`. */
  support_bonus: number | null;
  /** For every servant, whatever its traits (Chaldea Lunchtime); its conditions are then unused. */
  for_all: boolean;
}

export type BondCeDraft = Omit<BondCe, "id">;

function fail(error: { message: string; code?: string }): never {
  throw Object.assign(new Error(error.message), { code: error.code });
}

const COLUMNS = "id, collection_no, name_en, name_jp, face_url, face_thumbhash, portrait_url, portrait_thumbhash, portrait_position, conditions, position, cost, bonus, bonus_type, support_bonus, for_all";

export async function listBondCes(supabase: SupabaseClient): Promise<BondCe[]> {
  const { data, error } = await supabase.from("fgo_bond_ces").select(COLUMNS).order("position").order("id");
  if (error) fail(error);
  const ces = data as BondCe[];
  await Promise.all(ces.map(async ce => {
    const face_thumbhash = ce.face_thumbhash || (ce.face_url ? await thumbHashForUrl(ce.face_url) : null);
    const portrait_thumbhash = ce.portrait_thumbhash || (ce.portrait_url ? await thumbHashForUrl(ce.portrait_url) : null);
    if (!face_thumbhash && !portrait_thumbhash) return;
    const { error } = await supabase.from("fgo_bond_ces").update({ face_thumbhash, portrait_thumbhash }).eq("id", ce.id);
    if (error) fail(error);
    ce.face_thumbhash = face_thumbhash;
    ce.portrait_thumbhash = portrait_thumbhash;
  }));
  return ces;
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
  face_thumbhash: string | null;
  portrait_url: string | null;
  portrait_thumbhash: string | null;
  portrait_position: CePortraitPosition;
  /** From its bond-up effect's target traits (any of them); empty when Atlas doesn't list them. */
  conditions: ConditionGroup[];
  /** The effect as the game words it (Japanese). */
  detail: string | null;
  cost: number;
  bonus: number;
  bonus_type: CeBonusType;
  support_bonus: number | null;
  for_all: boolean;
}

interface AtlasFunction {
  funcType: string;
  functvals?: { id: number }[];
  /** For the bond-up effect, `RateCount`: the bond percent in tenths (200 = 20%). */
  svals?: { RateCount?: number; AddCount?: number }[];
}

async function thumbHashForUrl(url: string): Promise<string | null> {
  try {
    const image = await track(fetch(url));
    if (!image.ok) return null;
    return await thumbHashOf(await image.blob());
  } catch (error) {
    console.warn(`Couldn't make a CE ThumbHash: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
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
    cost: number;
    extraAssets?: {
      faces?: { equip?: Record<string, string> };
      charaGraph?: { equip?: Record<string, string> };
    };
    skills?: { detail?: string; functions: AtlasFunction[] }[];
  };
  const faces = ce.extraAssets?.faces?.equip;
  const faceUrl = faces ? (Object.values(faces)[0] ?? null) : null;
  const portraits = ce.extraAssets?.charaGraph?.equip;
  const portraitUrl = portraits ? (Object.values(portraits)[0] ?? null) : null;
  const [face_thumbhash, portrait_thumbhash] = await Promise.all([
    faceUrl ? thumbHashForUrl(faceUrl) : null,
    portraitUrl ? thumbHashForUrl(portraitUrl) : null,
  ]);
  const bondUp = ce.skills?.flatMap(s => s.functions).find(f => f.funcType === "servantFriendshipUp");
  const traits = [...new Set(bondUp?.functvals?.map(t => t.id) ?? [])];
  // At max limit break (the last skill): the bond percent, and on a support, the percent its text
  // gives there ("サポート時は15%増やす"). A text naming no trait (〔…〕特性) is for everyone.
  const maxed = ce.skills?.at(-1);
  const values = maxed?.functions.find(f => f.funcType === "servantFriendshipUp")?.svals?.at(-1);
  const points = values?.AddCount;
  const bonus_type: CeBonusType = points !== undefined ? "points" : "percent";
  const bonus = points ?? (values?.RateCount ? values.RateCount / 10 : 20);
  const supportMatch = /サポート時は(\d+)%/.exec(maxed?.detail ?? "");
  const forAll = !!maxed?.detail && !/特性/.test(maxed.detail) && traits.length === 0;
  return {
    collection_no: ce.collectionNo,
    name_en: ce.name,
    name_jp: ce.originalName,
    face_url: faceUrl,
    face_thumbhash,
    portrait_url: portraitUrl,
    portrait_thumbhash,
    portrait_position: "center",
    conditions: traits.length > 0 ? [{ mode: "any", traits }] : [],
    detail: maxed?.detail ?? ce.skills?.[0]?.detail ?? null,
    cost: ce.cost,
    bonus,
    bonus_type,
    support_bonus: supportMatch ? Number(supportMatch[1]) : null,
    for_all: forAll,
  };
}

/** My settings for finding the bond CE party (fgo_bond_settings). */
export interface BondSettings {
  cost_limit: number;
  /** Servants always in the party (fgo_servants ids). */
  pinned: number[];
  /** Servants never in it. */
  excluded: number[];
  /** A Grand Battle: Grands hold a second, free CE; the support can be a Grand with two. */
  grand_battle: boolean;
}

export const DEFAULT_BOND_SETTINGS: BondSettings = { cost_limit: 117, pinned: [], excluded: [], grand_battle: false };

export async function loadBondSettings(supabase: SupabaseClient): Promise<BondSettings> {
  const { data, error } = await supabase.from("fgo_bond_settings").select("cost_limit, pinned, excluded, grand_battle").maybeSingle();
  if (error) fail(error);
  return (data as BondSettings | null) ?? DEFAULT_BOND_SETTINGS;
}

export async function saveBondSettings(supabase: SupabaseClient, userId: string, settings: BondSettings): Promise<void> {
  const { error } = await supabase
    .from("fgo_bond_settings")
    .upsert({ user_id: userId, ...settings, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) fail(error);
}
