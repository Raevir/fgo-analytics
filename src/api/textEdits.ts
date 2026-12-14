// My corrections to servant names, and to skill and Noble Phantasm names and effect text
// (fgo_text_edits), made in the servant sheet when Atlas's don't match the game. Kept apart from the catalog, so a sync never
// overwrites them; a field left empty keeps Atlas's.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServantDetail, Skill, SkillSlot } from "./servant";
import type { ServantSummary } from "./catalog";

/** A servant's correction is to its names only ("Artoria" for "Altria"). */
export type TextKind = "skill" | "np" | "servant";

/** The fields that can be corrected. */
export interface TextFields {
  name_jp: string | null;
  name_en: string | null;
  detail_jp: string | null;
  detail_en: string | null;
}

export const TEXT_FIELDS = ["name_jp", "name_en", "detail_jp", "detail_en"] as const;

/** One correction: null fields keep Atlas's text. */
export interface TextEdit extends TextFields {
  kind: TextKind;
  source_id: number;
}

const keyOf = (kind: TextKind, id: number) => `${kind}/${id}`;

function fail(error: { message: string }): never {
  throw new Error(error.message);
}

/** All my corrections (a handful), by "kind/id". */
export async function loadTextEdits(supabase: SupabaseClient): Promise<Map<string, TextEdit>> {
  const { data, error } = await supabase
    .from("fgo_text_edits")
    .select("kind, source_id, name_jp, name_en, detail_jp, detail_en");
  if (error) fail(error);
  return new Map((data as TextEdit[]).map(e => [keyOf(e.kind, e.source_id), e]));
}

/** Saves a correction, or removes it (back to Atlas's text) when every field is empty. */
export async function saveTextEdit(supabase: SupabaseClient, userId: string, edit: TextEdit): Promise<void> {
  const empty = TEXT_FIELDS.every(f => !edit[f]);
  const { error } = empty
    ? await supabase.from("fgo_text_edits").delete().eq("kind", edit.kind).eq("source_id", edit.source_id)
    : await supabase.from("fgo_text_edits").upsert(
      { user_id: userId, ...edit, updated_at: new Date().toISOString() },
      { onConflict: "user_id,kind,source_id" },
    );
  if (error) fail(error);
}

/** Only the fields that differ from Atlas's: what's worth saving. Blank means Atlas's. */
export function changedFields(original: TextFields, wanted: TextFields): TextFields {
  const result = { name_jp: null, name_en: null, detail_jp: null, detail_en: null } as TextFields;
  for (const field of TEXT_FIELDS) {
    const value = wanted[field]?.trim() || null;
    if (value !== null && value !== (original[field] ?? null)) result[field] = value;
  }
  return result;
}

/** The item with my correction in it, and Atlas's text kept in `original`. */
export function withEdit<T extends TextFields & { original?: TextFields }>(item: T, edit: TextEdit | undefined): T {
  if (!edit) return item;
  const original: TextFields = { name_jp: item.name_jp, name_en: item.name_en, detail_jp: item.detail_jp, detail_en: item.detail_en };
  const changed = { ...item, original };
  for (const field of TEXT_FIELDS) if (edit[field] !== null) changed[field] = edit[field] as T[typeof field];
  return changed;
}

/** A servant's names with my correction; Atlas's kept in `originalNames` when corrected. */
function withNames<T extends { id: number; name_jp: string; name_en: string | null }>(servant: T, edits: Map<string, TextEdit>): T & { originalNames?: { name_jp: string; name_en: string | null } } {
  const edit = edits.get(keyOf("servant", servant.id));
  if (!edit || (edit.name_jp === null && edit.name_en === null)) return servant;
  return {
    ...servant,
    name_jp: edit.name_jp ?? servant.name_jp,
    name_en: edit.name_en ?? servant.name_en,
    originalNames: { name_jp: servant.name_jp, name_en: servant.name_en },
  };
}

/** The servant list with my name corrections: for the grid, search, the hover card and the bond table. */
export function applyServantNames(servants: ServantSummary[], edits: Map<string, TextEdit>): ServantSummary[] {
  if (![...edits.values()].some(e => e.kind === "servant")) return servants;
  return servants.map(s => withNames(s, edits));
}

/** The servant with my corrections in its name, skills and Noble Phantasms. */
export function applyTextEdits(servant: ServantDetail, edits: Map<string, TextEdit>): ServantDetail {
  if (edits.size === 0) return servant;
  servant = withNames(servant, edits);
  const skill = <S extends Skill>(s: S): S => withEdit(s, edits.get(keyOf("skill", s.id)));
  const slots = (list: SkillSlot[]) => list.map(slot => ({ ...slot, versions: slot.versions.map(skill) }));
  return {
    ...servant,
    active: slots(servant.active),
    append: slots(servant.append),
    passive: servant.passive.map(skill),
    noblePhantasms: servant.noblePhantasms.map(np => withEdit(np, edits.get(keyOf("np", np.id)))),
  };
}

export { keyOf as textEditKey };
