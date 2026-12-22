// One servant in full (skills, Noble Phantasms, traits) and saving my progress on it.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { OwnedServant } from "./catalog";
import type { SkillValue } from "./skillValues";
import type { TextFields } from "./textEdits";
import { loadTranslations, translated, type Machine, type Translations } from "../i18n/translations";

export interface Skill {
  id: number;
  name_jp: string;
  name_en: string | null;
  ruby: string | null;
  detail_jp: string | null;
  detail_en: string | null;
  /** At skill levels 1-10; empty for passive skills. */
  cooldown: number[];
  icon_path: string | null;
  icon_thumbhash: string | null;
  /** What it does, with its numbers, at its highest level (empty until synced with them). */
  effect_values: SkillValue[];
  /** Atlas's text, when I've corrected it (applyTextEdits). */
  original?: TextFields;
  /** Its English fields that are machine translations (i18n/translations.ts). */
  machine?: Machine;
}

/** One version of a skill slot: a slot can have several, its rank-ups (higher priority = later). */
export interface SlotSkill extends Skill {
  priority: number;
  cond_ascension: number;
  /** A rank-up unlocked by an interlude or rank-up quest (0: none). */
  cond_quest_id: number;
}

export interface SkillSlot {
  slot: number;
  /** Oldest first; the last is the one in use once every quest is done. */
  versions: SlotSkill[];
}

export interface NoblePhantasm {
  id: number;
  priority: number;
  cond_quest_id: number;
  name_jp: string;
  name_en: string | null;
  ruby: string | null;
  rank: string | null;
  type_jp: string | null;
  type_en: string | null;
  card: string;
  detail_jp: string | null;
  detail_en: string | null;
  /** Atlas's: 'attackEnemyAll', 'attackEnemyOne' or 'support'. */
  effect_flags: string[];
  /** What it does, with its numbers, from NP level 1 to what they reach (empty until synced with them). */
  effect_values: SkillValue[];
  /** Atlas's text, when I've corrected it (applyTextEdits). */
  original?: TextFields;
  /** Its English fields that are machine translations (i18n/translations.ts). */
  machine?: Machine;
}

/** A Noble Phantasm as shown: the newest version of its upgrade chain, and which upgrade it is. */
export interface NpEntry {
  np: NoblePhantasm;
  /** 0 for the original, 1 for the first upgrade… */
  upgrade: number;
}

const isPlaceholder = (np: NoblePhantasm) => /^[?？]+$/.test(np.name_jp);
/** Oldest first; of two with the same priority, the one a quest unlocks is the later. */
const byAge = (a: NoblePhantasm, b: NoblePhantasm) =>
  a.priority - b.priority || Number(a.cond_quest_id > 0) - Number(b.cond_quest_id > 0);

/**
 * The Noble Phantasms to show: every different one (Mélusine's two, Space Ishtar's three cards,
 * Barghest's area and single-target versions), each at its newest upgrade.
 *
 * Atlas lists every version. Versions with the same card and target are one chain when a quest
 * unlocks any of them (Altria's Excalibur, Mash's story upgrades); otherwise each name in them is
 * its own (Elisabeth's Báthory Megszégyelt and Veilmarsh Erzsébet). Placeholders for one not yet
 * revealed ("???") are left out.
 */
export function npEntries(nps: NoblePhantasm[]): NpEntry[] {
  const known = nps.filter(np => !isPlaceholder(np));
  const shown = known.length ? known : nps;
  const chains = new Map<string, NoblePhantasm[]>();
  const byCardAndTarget = new Map<string, NoblePhantasm[]>();
  for (const np of shown) {
    const key = `${np.card}/${[...np.effect_flags].sort().join(",")}`;
    byCardAndTarget.set(key, [...(byCardAndTarget.get(key) ?? []), np]);
  }
  for (const [key, group] of byCardAndTarget) {
    if (group.some(np => np.cond_quest_id > 0)) chains.set(key, group);
    else for (const np of group) chains.set(`${key}/${np.name_jp}`, [...(chains.get(`${key}/${np.name_jp}`) ?? []), np]);
  }
  const entries = [...chains.values()].map(chain => {
    const versions = [...chain].sort(byAge);
    return { np: versions.at(-1)!, upgrade: versions.length - 1, first: versions[0].priority };
  });
  // The main one first (its first version has the lowest priority above 0); alternates (priority 0) last.
  const order = (p: number) => (p > 0 ? p : Number.MAX_SAFE_INTEGER);
  return entries.sort((a, b) => order(a.first) - order(b.first)).map(({ np, upgrade }) => ({ np, upgrade }));
}

export interface ServantDetail {
  /** Atlas's names, when I've corrected them (applyTextEdits). */
  originalNames?: { name_jp: string; name_en: string | null };
  id: number;
  collection_no: number;
  name_jp: string;
  name_en: string | null;
  /** Its English name is a machine translation (i18n/translations.ts). */
  machine?: Machine;
  /** The Japanese name split for furigana per kanji: [text, reading?] covering it; null without kanji, or until synced. */
  name_furigana: [string, string?][] | null;
  class_name: string;
  rarity: number;
  attribute: string;
  gender: string;
  cards: string[];
  lv_max: number;
  /** Total bond points needed for each bond level, from level 1 (bond.ts). */
  bond_growth: number[];
  portrait_path: string | null;
  portrait_thumbhash: string | null;
  face_path: string | null;
  face_thumbhash: string | null;
  na_released: boolean;
  active: SkillSlot[];
  append: SkillSlot[];
  passive: Skill[];
  /** Every version Atlas lists, by priority; npEntries picks the ones to show. */
  noblePhantasms: NoblePhantasm[];
  traits: { id: number; name: string }[];
}

/** My levels for a servant's skills: active 1-10 (1 without a row), append 0-10 (0: not unlocked). */
export interface SkillLevels {
  active: number[];
  append: number[];
}

export const DEFAULT_SKILLS: SkillLevels = { active: [1, 1, 1], append: [0, 0, 0, 0, 0] };

function fail(error: { message: string; code?: string }): never {
  throw Object.assign(new Error(error.message), { code: error.code });
}

type SkillRow = Omit<SlotSkill, keyof Skill> & { kind: "active" | "passive" | "append"; slot: number; fgo_skills: Skill };

/** Groups a servant's skill rows into slots, rank-ups oldest first. */
export function groupSlots(rows: SkillRow[], kind: "active" | "append"): SkillSlot[] {
  const slots = new Map<number, SlotSkill[]>();
  for (const row of rows.filter(r => r.kind === kind)) {
    const version: SlotSkill = { ...row.fgo_skills, priority: row.priority, cond_ascension: row.cond_ascension, cond_quest_id: row.cond_quest_id };
    slots.set(row.slot, [...(slots.get(row.slot) ?? []), version]);
  }
  return [...slots.entries()]
    .sort(([a], [b]) => a - b)
    .map(([slot, versions]) => ({ slot, versions: versions.sort((a, b) => a.priority - b.priority) }));
}

const servantLoads = new WeakMap<SupabaseClient, Map<number, Promise<ServantDetail | null>>>();

async function loadServantData(supabase: SupabaseClient, collectionNo: number): Promise<ServantDetail | null> {
  const { data: servant, error } = await supabase
    .from("fgo_servants")
    .select("id, collection_no, name_jp, name_en, class_name, rarity, attribute, gender, cards, lv_max, bond_growth, portrait_path, portrait_thumbhash, face_path, face_thumbhash, na_released")
    .eq("collection_no", collectionNo)
    .maybeSingle();
  if (error) fail(error);
  if (!servant) return null;

  const [skills, nps, traits, reading, translations] = await Promise.all([
    supabase
      .from("fgo_servant_skills")
      .select("kind, slot, priority, cond_ascension, cond_quest_id, fgo_skills(id, name_jp, name_en, ruby, detail_jp, detail_en, cooldown, icon_path, icon_thumbhash, effect_values)")
      .eq("servant_id", servant.id),
    supabase
      .from("fgo_noble_phantasms")
      .select("id, priority, cond_quest_id, name_jp, name_en, ruby, rank, type_jp, type_en, card, detail_jp, detail_en, effect_flags, effect_values")
      .eq("servant_id", servant.id)
      .order("priority"),
    supabase
      .from("fgo_servant_traits")
      .select("fgo_traits(id, name_en)")
      .eq("servant_id", servant.id),
    // On its own, so the sheet shows the name without furigana rather than failing where the
    // column isn't there yet (migration 20261212140000_fgo_servant_name_furigana.sql).
    supabase.from("fgo_servants").select("name_furigana").eq("id", servant.id).maybeSingle(),
    loadTranslations(),
  ]);
  if (skills.error) fail(skills.error);
  if (nps.error) fail(nps.error);
  if (traits.error) fail(traits.error);

  const skillRows = skills.data as unknown as SkillRow[];
  const traitRows = traits.data as unknown as { fgo_traits: { id: number; name_en: string } }[];
  return withTranslations({
    ...servant,
    name_furigana: reading.error ? null : (reading.data as { name_furigana: [string, string?][] | null } | null)?.name_furigana ?? null,
    active: groupSlots(skillRows, "active"),
    append: groupSlots(skillRows, "append"),
    passive: skillRows.filter(r => r.kind === "passive").sort((a, b) => a.slot - b.slot).map(r => r.fgo_skills),
    noblePhantasms: nps.data,
    traits: traitRows.map(t => ({ id: t.fgo_traits.id, name: t.fgo_traits.name_en })).sort((a, b) => a.name.localeCompare(b.name)),
  }, translations);
}

/** The servant with the machine English where Atlas has none (i18n/translations.ts). */
function withTranslations(servant: ServantDetail, t: Translations): ServantDetail {
  const skill = <S extends Skill>(s: S): S => translated(s, t.skills[s.id], t);
  const slots = (list: SkillSlot[]) => list.map(slot => ({ ...slot, versions: slot.versions.map(skill) }));
  return {
    ...translated(servant, t.servants[servant.id], t),
    active: slots(servant.active),
    append: slots(servant.append),
    passive: servant.passive.map(skill),
    noblePhantasms: servant.noblePhantasms.map(np => translated(np, t.nps[np.id], t)),
  };
}

/** The full servant data, shared by the Party Page and its sheet. Failed loads are retried. */
export function loadServant(supabase: SupabaseClient, collectionNo: number): Promise<ServantDetail | null> {
  let loads = servantLoads.get(supabase);
  if (!loads) {
    loads = new Map();
    servantLoads.set(supabase, loads);
  }
  const cached = loads.get(collectionNo);
  if (cached) return cached;
  const load = loadServantData(supabase, collectionNo).catch(error => {
    loads!.delete(collectionNo);
    throw error;
  });
  loads.set(collectionNo, load);
  return load;
}

export async function loadSkillLevels(supabase: SupabaseClient, servantId: number): Promise<SkillLevels> {
  const { data, error } = await supabase
    .from("fgo_owned_skills")
    .select("kind, slot, level")
    .eq("servant_id", servantId);
  if (error) fail(error);
  const levels: SkillLevels = { active: [...DEFAULT_SKILLS.active], append: [...DEFAULT_SKILLS.append] };
  for (const row of data as { kind: "active" | "append"; slot: number; level: number }[]) {
    const list = levels[row.kind];
    if (row.slot >= 1 && row.slot <= list.length) list[row.slot - 1] = row.level;
  }
  return levels;
}

/** Saves a servant I own and its skill levels (adding it if it's new). */
export async function saveOwned(supabase: SupabaseClient, userId: string, owned: OwnedServant, skills: SkillLevels): Promise<void> {
  const { error } = await supabase.from("fgo_owned_servants").upsert({ ...owned, user_id: userId, updated_at: new Date().toISOString() });
  if (error) fail(error);

  // Active skills always have a row; append skills only once unlocked (level 0: no row).
  const row = (kind: "active" | "append", i: number, level: number) => ({ user_id: userId, servant_id: owned.servant_id, kind, slot: i + 1, level });
  const rows = [
    ...skills.active.map((level, i) => row("active", i, level)),
    ...skills.append.flatMap((level, i) => (level > 0 ? [row("append", i, level)] : [])),
  ];
  const locked = skills.append.flatMap((level, i) => (level === 0 ? [i + 1] : []));
  const [upsert, removed] = await Promise.all([
    supabase.from("fgo_owned_skills").upsert(rows),
    locked.length > 0
      ? supabase.from("fgo_owned_skills").delete().eq("servant_id", owned.servant_id).eq("kind", "append").in("slot", locked)
      : Promise.resolve({ error: null }),
  ]);
  if (upsert.error) fail(upsert.error);
  if (removed.error) fail(removed.error);
}

/** Removes a servant from mine (its skill levels go with it). */
export async function removeOwned(supabase: SupabaseClient, servantId: number): Promise<void> {
  const { error } = await supabase.from("fgo_owned_servants").delete().eq("servant_id", servantId);
  if (error) fail(error);
}

/** Effect text as written, with Atlas's value placeholders ("{{1:Value:m}}") as "X". */
export const effectText = (text: string | null) => text?.replace(/\{\{[^}]*\}\}/g, "X") ?? null;

/** Just my bond with a servant I own (adding a quest's bond from the Party tab). */
export async function saveBond(supabase: SupabaseClient, servantId: number, bond: Pick<OwnedServant, "bond_level" | "bond_points_left">): Promise<void> {
  const { error } = await supabase.from("fgo_owned_servants").update({ ...bond, updated_at: new Date().toISOString() }).eq("servant_id", servantId);
  if (error) fail(error);
}
