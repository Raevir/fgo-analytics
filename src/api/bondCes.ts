// My bond CEs (rae-hub: supabase/migrations/*_fgo_bond_ces.sql), and looking a CE up on Atlas.
import { track } from "@reavir/ui";
import { thumbHashOf } from "@reavir/thumbhash";
import type { SupabaseClient } from "@supabase/supabase-js";
import { findPortraitFocus } from "../bond/findFace";
import { ATLAS_API } from "./atlas";

/** Every group must match; a group needs all, or any one, of its traits. */
export interface ConditionGroup {
  mode: "all" | "any";
  traits: number[];
}

export type CeBonusType = "percent" | "points";

export interface BondCe {
  id: number;
  collection_no: number | null;
  name_en: string;
  name_jp: string | null;
  face_url: string | null;
  face_thumbhash: string | null;
  portrait_url: string | null;
  portrait_thumbhash: string | null;
  /**
   * The height the Party page's strip of the portrait is centred on, 0 (top) to 1 (bottom): where
   * the CE's icon is in it (findFace.ts), or set by hand; null until found (the middle).
   */
  portrait_focus: number | null;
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

const COLUMNS = "id, collection_no, name_en, name_jp, face_url, face_thumbhash, portrait_url, portrait_thumbhash, portrait_focus, conditions, position, cost, bonus, bonus_type, support_bonus, for_all";

export async function listBondCes(supabase: SupabaseClient): Promise<BondCe[]> {
  const { data, error } = await supabase.from("fgo_bond_ces").select(COLUMNS).order("position").order("id");
  if (error) fail(error);
  return data as BondCe[];
}

/** Atlas has more for it: its cost or its portrait (a CE saved before either was kept). */
const wantsAtlas = (ce: BondCe) => ce.collection_no !== null && (ce.cost === null || !ce.portrait_url);

/** Something missingCeFields may fill in. */
export function lacksFields(ce: BondCe): boolean {
  return wantsAtlas(ce)
    || (!!ce.face_url && !ce.face_thumbhash)
    || (!!ce.portrait_url && !ce.portrait_thumbhash)
    || (!!ce.face_url && !!ce.portrait_url && ce.portrait_focus === null);
}

/**
 * What a CE saved without them is missing and can be worked out now: its cost and portrait (from
 * Atlas), its images' ThumbHashes, where its portrait is cropped. Empty when there's nothing (more)
 * to fill in; what can't be worked out now (Atlas or an image unreachable) is left out, to try again.
 */
export async function missingCeFields(ce: BondCe): Promise<Partial<BondCeDraft>> {
  const patch: Partial<BondCeDraft> = {};
  const face_url = ce.face_url;
  let portrait_url = ce.portrait_url;
  const found = wantsAtlas(ce) ? await lookUpCe(ce.collection_no!) : null;
  if (found) {
    if (ce.cost === null) patch.cost = found.cost;
    if (!portrait_url && found.portrait_url) portrait_url = patch.portrait_url = found.portrait_url;
    // The lookup made the rest too, for Atlas's images: kept when they're this CE's.
    if (found.face_url === face_url && found.portrait_url === portrait_url) {
      if (!ce.face_thumbhash && found.face_thumbhash) patch.face_thumbhash = found.face_thumbhash;
      if (!ce.portrait_thumbhash && found.portrait_thumbhash) patch.portrait_thumbhash = found.portrait_thumbhash;
      if (ce.portrait_focus === null && found.portrait_focus !== null) patch.portrait_focus = found.portrait_focus;
    }
  }
  const [face_thumbhash, portrait_thumbhash, portrait_focus] = await Promise.all([
    face_url && !ce.face_thumbhash && !patch.face_thumbhash ? thumbHashForUrl(face_url) : null,
    portrait_url && !ce.portrait_thumbhash && !patch.portrait_thumbhash ? thumbHashForUrl(portrait_url) : null,
    face_url && portrait_url && ce.portrait_focus === null && patch.portrait_focus === undefined ? findPortraitFocus(face_url, portrait_url) : null,
  ]);
  if (face_thumbhash) patch.face_thumbhash = face_thumbhash;
  if (portrait_thumbhash) patch.portrait_thumbhash = portrait_thumbhash;
  if (portrait_focus !== null) patch.portrait_focus = portrait_focus;
  return patch;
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

/** Only these of its fields (what was filled in: missingCeFields), the rest as they are. */
export async function updateBondCeFields(supabase: SupabaseClient, id: number, fields: Partial<BondCeDraft>): Promise<void> {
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
  portrait_focus: number | null;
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
  const response = await track(fetch(`${ATLAS_API}/nice/JP/equip/${collectionNo}?lang=en`));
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
  const [face_thumbhash, portrait_thumbhash, portrait_focus] = await Promise.all([
    faceUrl ? thumbHashForUrl(faceUrl) : null,
    portraitUrl ? thumbHashForUrl(portraitUrl) : null,
    faceUrl && portraitUrl ? findPortraitFocus(faceUrl, portraitUrl) : null,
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
    portrait_focus,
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
  /**
   * A quest's bond: what a CE's points are worth in percent, to weigh them against percent CEs, and
   * what adding bond to a party by quests starts from (the same setting on both pages).
   */
  quest_bond: number;
  /** Servants always in the party (fgo_servants ids). */
  pinned: number[];
  /** Servants never in it. */
  excluded: number[];
  /** A Grand Battle: Grands hold a second, free CE; the support can be a Grand with two. */
  grand_battle: boolean;
}

export const DEFAULT_BOND_SETTINGS: BondSettings = { cost_limit: 117, quest_bond: 1000, pinned: [], excluded: [], grand_battle: false };

export async function loadBondSettings(supabase: SupabaseClient): Promise<BondSettings> {
  const { data, error } = await supabase.from("fgo_bond_settings").select("cost_limit, quest_bond, pinned, excluded, grand_battle").maybeSingle();
  if (error) fail(error);
  return (data as BondSettings | null) ?? DEFAULT_BOND_SETTINGS;
}

/** The settings are saved this long after the last change to a typed one. */
export const SAVE_DELAY_MS = 600;
/** The highest quest bond a field takes. */
export const MAX_QUEST_BOND = 99999;

/** The quest's bond alone, the other settings as they are. */
export async function saveQuestBond(supabase: SupabaseClient, userId: string, quest_bond: number): Promise<void> {
  const { error } = await supabase
    .from("fgo_bond_settings")
    .upsert({ user_id: userId, quest_bond, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) fail(error);
}

export async function saveBondSettings(supabase: SupabaseClient, userId: string, settings: BondSettings): Promise<void> {
  const { error } = await supabase
    .from("fgo_bond_settings")
    .upsert({ user_id: userId, ...settings, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) fail(error);
}
