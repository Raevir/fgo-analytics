// A skill's or Noble Phantasm's text as the app shows it (Atlas's with the numbers put in, or my
// correction), and the form that corrects it: for the servant's sheet and the Updates page.
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { effectText } from "../api/servant";
import { textWithNumbers, type Placement, type SkillValue } from "../api/skillValues";
import { changedFields, TEXT_FIELDS, type TextFields, type TextKind } from "../api/textEdits";
import placements from "../data/skillTextPlacement.json";
import type { Machine } from "../i18n/translations";

/**
 * Where each effect's number goes in a skill's or Noble Phantasm's text, written by hand for those
 * no rule fits (src/data/skillTextPlacement.json): by skill id ("np/<id>" for a Noble Phantasm), per
 * language, for each effect the part of the text (from 0, split at ＋ ＆ + &) or null to leave it
 * out of the text. See textWithNumbers.
 */
const PLACEMENTS = placements as Record<string, { jp?: Placement; en?: Placement }>;

/** What the skill and Noble Phantasm views need of either. */
export interface TextItem {
  id: number;
  name_jp: string;
  name_en: string | null;
  detail_jp: string | null;
  detail_en: string | null;
  effect_values: SkillValue[];
  original?: TextFields;
  /** Its English fields that are machine translations (i18n/translations.ts). */
  machine?: Machine;
}

/** Saving my corrections to names and texts, from anywhere in the sheet. */
export interface TextEditing {
  save: (kind: TextKind, item: TextItem, fields: TextFields) => Promise<void>;
}

export const TextEditingContext = createContext<TextEditing | null>(null);

/** The sheet's open correction forms, each a way to save it (when the sheet closes or edit mode ends). */
export const OpenFormsContext = createContext<Set<() => void> | null>(null);

/** The texts with numbers in them (where their parts line up with the effects). */
export function atlasTexts(kind: TextKind, item: TextItem): { en: string | null; jp: string | null } {
  const atlas = item.original ?? item;
  const placement = PLACEMENTS[kind === "np" ? `np/${item.id}` : String(item.id)];
  // A machine translation keeps the Japanese text's parts, so the Japanese placement fits it too.
  const en = textWithNumbers(atlas.detail_en, item.effect_values, placement?.en ?? (item.machine?.detail ? placement?.jp : undefined));
  const jp = textWithNumbers(atlas.detail_jp, item.effect_values, placement?.jp);
  return { en: effectText(en?.text ?? atlas.detail_en), jp: effectText(jp?.text ?? atlas.detail_jp) };
}

/**
 * The texts as the sheet shows them: Atlas's with the numbers put in, or my correction exactly as I
 * wrote it (numbers and all: it was made from what the sheet showed, so nothing is put in again).
 */
export function numberedTexts(kind: TextKind, item: TextItem): { en: string | null; jp: string | null } {
  const atlas = atlasTexts(kind, item);
  const corrected = (field: "detail_en" | "detail_jp") => !!item.original && item[field] !== item.original[field];
  return {
    en: corrected("detail_en") ? effectText(item.detail_en) : atlas.en,
    jp: corrected("detail_jp") ? effectText(item.detail_jp) : atlas.jp,
  };
}

export const FIELD_LABEL: Record<(typeof TEXT_FIELDS)[number], string> = {
  name_en: "Name (EN)",
  name_jp: "Name (JP)",
  detail_en: "Text (EN)",
  detail_jp: "Text (JP)",
};

/**
 * Correcting a name or text in place. Blank keeps Atlas's; the original is shown under a field I've
 * changed. "Atlas's text" removes every correction of this one.
 */
export function EditForm({ kind, item, onDone, fields = TEXT_FIELDS }: { kind: TextKind; item: TextItem; onDone: (saved: boolean) => void; fields?: readonly (typeof TEXT_FIELDS)[number][] }) {
  const editing = useContext(TextEditingContext);
  // The texts as the sheet shows them, numbers and all, to correct; compared with Atlas's as the
  // sheet would show it, so only what I actually change is saved (and saved as I wrote it).
  const atlasNames = item.original ?? item;
  const atlas = atlasTexts(kind, item);
  const original: TextFields = { name_jp: atlasNames.name_jp, name_en: atlasNames.name_en, detail_jp: atlas.jp, detail_en: atlas.en };
  const [values, setValues] = useState<TextFields>(() => {
    const shown = numberedTexts(kind, item);
    return { name_jp: item.name_jp, name_en: item.name_en, detail_jp: shown.jp, detail_en: shown.en };
  });
  const [saving, setSaving] = useState(false);
  // Saved without Save when the sheet closes or edit mode ends, if anything was changed.
  const forms = useContext(OpenFormsContext);
  const [start] = useState(values);
  const saveOnLeave = useRef(() => {});
  useEffect(() => {
    saveOnLeave.current = () => {
      if (!editing || saving || !fields.some(f => (values[f] ?? "") !== (start[f] ?? ""))) return;
      editing.save(kind, item, changedFields(original, values)).catch(() => {});
    };
  });
  useEffect(() => {
    if (!forms) return;
    const run = () => saveOnLeave.current();
    forms.add(run);
    return () => { forms.delete(run); };
  }, [forms]);
  if (!editing) return null;
  const save = (fields: TextFields) => {
    setSaving(true);
    editing.save(kind, item, fields).then(() => onDone(true), () => setSaving(false));
  };
  return (
    <form
      className="space-y-2 rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/10"
      onSubmit={e => { e.preventDefault(); save(changedFields(original, values)); }}
    >
      {fields.map(field => {
        const changed = (values[field] ?? "") !== (original[field] ?? "");
        const long = field.startsWith("detail");
        const common = {
          value: values[field] ?? "",
          onChange: (e: { target: { value: string } }) => setValues(v => ({ ...v, [field]: e.target.value })),
          lang: field.endsWith("jp") ? "ja" : undefined,
          className: "w-full rounded-lg bg-black/30 px-2.5 py-1.5 text-base text-gray-100 ring-1 sm:text-sm ring-white/10 focus:ring-sky-400/60 focus:outline-none",
        };
        return (
          <label key={field} className="block space-y-1">
            <span className="text-xs sm:text-sm text-gray-400">{FIELD_LABEL[field]}</span>
            {long ? <textarea rows={3} {...common} /> : <input type="text" {...common} />}
            {/* Atlas's text untouched, always (the reference for where a number belongs), and as the
                sheet showed it with the numbers put in, once I've changed it. */}
            {long && atlasNames[field] && (
              <span className="block text-xs sm:text-sm text-gray-500" lang={common.lang}>
                <span className="text-gray-400">Original (Atlas): </span>{effectText(atlasNames[field])}
              </span>
            )}
            {changed && original[field] && (long ? original[field] !== effectText(atlasNames[field]) : true) && (
              <span className="block text-xs sm:text-sm text-gray-500" lang={common.lang}>
                <span className="text-gray-400">{long ? "Atlas with numbers: " : "Atlas: "}</span>{original[field]}
              </span>
            )}
          </label>
        );
      })}
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="submit" disabled={saving} className="rounded-lg bg-sky-400/20 px-3 py-1.5 text-sm sm:text-base font-medium text-sky-100 ring-1 ring-sky-300/40 hover:bg-sky-400/30 disabled:opacity-50">
          Save
        </button>
        <button type="button" onClick={() => onDone(false)} disabled={saving} className="rounded-lg px-3 py-1.5 text-sm sm:text-base text-gray-300 hover:bg-white/10">
          Cancel
        </button>
        {item.original && (
          <button
            type="button"
            disabled={saving}
            onClick={() => save({ name_jp: null, name_en: null, detail_jp: null, detail_en: null })}
            className="ml-auto rounded-lg px-3 py-1.5 text-sm sm:text-base text-gray-400 hover:bg-white/10 hover:text-gray-200"
          >
            Atlas's text
          </button>
        )}
      </div>
    </form>
  );
}
