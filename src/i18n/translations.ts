// The machine translations (src/data/translations.json): English for what neither NA (official)
// nor Atlas's community has yet: Japan-only skills', Noble Phantasms' and bond CEs' names and texts,
// servants' names, buff names in the values and Noble Phantasm types. Made once outside the app, from the list
// `npm run untranslated` writes (scripts/untranslated.mjs); the app never calls a translation
// service. A translation is used only where the row has no English of its own, and only for the
// Japanese it was made from (a text changed in an update shows in Japanese until translated again).
// My corrections (fgo_text_edits) still come over it; the sheet marks what's machine-made ("MT").
// What's a guess (wordplay, a name with no official English to follow) says so in the file, with
// what to check: `npm run guesses` lists it (scripts/guesses.mjs).
import type { SkillValue } from "../api/skillValues";

/** Which of a row's English fields are machine translations. */
export interface Machine {
  name?: boolean;
  detail?: boolean;
  type?: boolean;
}

interface Entry {
  name_jp?: string;
  name_en?: string;
  detail_jp?: string;
  detail_en?: string;
  /** Its fields that are guesses, to check; taken out once checked. */
  guess?: ("name" | "detail")[];
  /** What to check about the guess. */
  note?: string;
}

export interface Translations {
  skills: Record<string, Entry>;
  nps: Record<string, Entry>;
  servants: Record<string, Entry>;
  /** Bond CEs, by Atlas's id (fgo_ces.id). */
  ces: Record<string, Entry>;
  /** Buff names as the values show them in Japanese, and their English. */
  buffs: Record<string, string>;
  /** Noble Phantasm types (対人宝具), and their English. */
  npTypes: Record<string, string>;
  /** The buff names and types that are guesses, with what to check (empty: nothing in particular). */
  guesses: { buffs: Record<string, string>; npTypes: Record<string, string> };
}

let loaded: Promise<Translations> | null = null;
/** The file, loaded the first time it's asked for. A failed load is tried again next time. */
export function loadTranslations(): Promise<Translations> {
  loaded ??= import("../data/translations.json")
    .then(m => m.default as Translations)
    .catch(error => { loaded = null; throw error; });
  return loaded;
}

/** The machine English of a field: only where it has none, and for the Japanese as it is. */
function machineText(jp: string | null | undefined, en: string | null | undefined, from: string | undefined, translation: string | undefined) {
  return !en && jp && translation && from === jp ? translation : null;
}

/** A buff name's English in the values (with what they trigger), where the values show it in Japanese. */
export function translateValues(values: SkillValue[], buffs: Translations["buffs"]): SkillValue[] {
  return values.map(v => {
    const label = buffs[v.label] ?? v.label;
    const from = v.from.length ? translateValues(v.from, buffs) : v.from;
    return label === v.label && from === v.from ? v : { ...v, label, from };
  });
}

interface Row {
  name_jp: string;
  name_en: string | null;
  detail_jp?: string | null;
  detail_en?: string | null;
  type_jp?: string | null;
  type_en?: string | null;
  effect_values?: SkillValue[];
  machine?: Machine;
}

/** A row with the machine English where it has none of its own, and which fields are machine-made. */
export function translated<T extends Row>(row: T, entry: Entry | undefined, translations: Translations): T & { machine?: Machine } {
  const name = machineText(row.name_jp, row.name_en, entry?.name_jp, entry?.name_en);
  const detail = machineText(row.detail_jp, row.detail_en, entry?.detail_jp, entry?.detail_en);
  const type = row.type_jp && !row.type_en ? translations.npTypes[row.type_jp] ?? null : null;
  const values = row.effect_values && translateValues(row.effect_values, translations.buffs);
  if (!name && !detail && !type && values === row.effect_values) return row;
  const machine: Machine = { ...(name && { name: true }), ...(detail && { detail: true }), ...(type && { type: true }) };
  return {
    ...row,
    ...(name && { name_en: name }),
    ...(detail && { detail_en: detail }),
    ...(type && { type_en: type }),
    ...(values && { effect_values: values }),
    ...(Object.keys(machine).length && { machine }),
  };
}
