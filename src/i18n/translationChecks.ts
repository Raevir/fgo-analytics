// What a machine translation (src/data/translations.json) must keep of its Japanese, so the app can
// put it together as the Japanese is: its parts (＋ ＆ between them, the numbers go in each), its
// brackets with durations and counts, a CE text's servant (the sheet fills it in), and English only.
// The translations' test checks the whole file with these; the sync's translation step
// (scripts/translate.mjs) checks each new one before it's kept. Plain TypeScript with erasable types
// only, so the Node scripts can import it too.
import { PART_SEPARATOR } from "../api/skillValues.ts";

export const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff]/;

/** How many parts a text has (between ＋ ＆ + & or new lines). */
export const parts = (text: string) => Math.ceil(text.split(PART_SEPARATOR).length / 2);

/** Brackets with a duration or count, where the numbers go: "(3ターン)", "(1回)", "(3 turns)" (not 回復, recovery). */
export const durations = (text: string) => (text.match(/[(（][^()（）]*[)）]/g) ?? []).filter(b => /ターン|\d回|turns?|times?/.test(b)).length;

const servantNames = (text: string): string[] => text.match(/\[servantName \d+\]/g) ?? [];

/** An entry of the file: the Japanese it was made from, its English, and what's a guess. */
export interface TranslationEntry {
  name_jp?: string;
  name_en?: string;
  detail_jp?: string;
  detail_en?: string;
  guess?: ("name" | "detail")[];
  note?: string;
}

export type EntryKind = "skills" | "nps" | "servants" | "ces";

/** What's wrong with an entry, in words; none: it can be kept. */
export function entryProblems(kind: EntryKind, e: TranslationEntry): string[] {
  const problems: string[] = [];
  if ((kind === "skills" || kind === "nps") && e.detail_jp && e.detail_en) {
    if (parts(e.detail_jp) !== parts(e.detail_en)) problems.push(`its text has ${parts(e.detail_en)} parts, the Japanese ${parts(e.detail_jp)}`);
    if (durations(e.detail_jp) !== durations(e.detail_en)) problems.push(`its text has ${durations(e.detail_en)} duration brackets, the Japanese ${durations(e.detail_jp)}`);
  }
  if (e.name_en !== undefined && (!e.name_jp || JAPANESE.test(e.name_en))) problems.push("its name isn't English, or has no Japanese beside it");
  if (e.detail_en !== undefined && (!e.detail_jp || JAPANESE.test(e.detail_en))) problems.push("its text isn't English, or has no Japanese beside it");
  if (kind === "ces" && e.detail_jp && e.detail_en && !servantNames(e.detail_jp).every(s => servantNames(e.detail_en!).includes(s))) {
    problems.push("its text lost the servant ([servantName …])");
  }
  if (e.guess?.some(field => !e[`${field}_en`]) || (e.note !== undefined && !e.guess?.length)) problems.push("its guess marks don't fit");
  return problems;
}
