// Furigana for the Japanese text, from the hand-made dictionary (src/data/furigana.json: 744 terms
// with readings and meanings) and the one generated from the game's texts (furigana-words.json,
// scripts/furigana-texts.mjs: each word already split, `parts`); the hand-made one wins. Longest
// match first, as in the old app. A reading split with "|" gives each character its own (送り仮名
// stay plain): "新しい" → 新(あたら) し い.
export interface DictEntry {
  /** Hand-made: the reading, split with "|". */
  reading?: string;
  /** Generated: the word as [text, reading?] pieces, each kanji with its own reading. */
  parts?: [string, string?][];
  /** Null in the dictionary for names (e.g. 彦斎). */
  meaning?: string | null;
}

export type Segment =
  | { text: string }
  | { base: string; reading: string; meaning?: string };

/** The dictionary, by first character, longest terms first. */
export type FuriganaIndex = Map<string, [string, DictEntry][]>;

export function buildIndex(dict: Record<string, DictEntry>): FuriganaIndex {
  const index: FuriganaIndex = new Map();
  for (const [term, entry] of Object.entries(dict)) {
    if (!term || !(entry?.reading || entry?.parts)) continue;
    const first = term[0];
    index.set(first, [...(index.get(first) ?? []), [term, entry]]);
  }
  for (const list of index.values()) list.sort((a, b) => b[0].length - a[0].length);
  return index;
}

const KANA = /^[぀-ゟ゠-ヿｦ-ﾝー]+$/u;

/** Splits text into plain runs and words with readings. */
export function segment(text: string, index: FuriganaIndex): Segment[] {
  const out: Segment[] = [];
  const plain = (s: string) => {
    const last = out.at(-1);
    if (last && "text" in last) last.text += s;
    else out.push({ text: s });
  };

  let i = 0;
  while (i < text.length) {
    const match = index.get(text[i])?.find(([term]) => text.startsWith(term, i));
    if (!match) {
      plain(text[i]);
      i += 1;
      continue;
    }
    const [term, entry] = match;
    const meaning = entry.meaning ?? undefined;
    i += term.length;
    if (KANA.test(term)) {
      plain(term);
      continue;
    }
    const pieces = entry.parts && entry.parts.map(p => p[0]).join("") === term
      ? entry.parts.map(([text, reading]) => ({ text, reading: reading ?? null }))
      : align(term, entry.reading ?? "");
    for (const piece of pieces) {
      if (piece.reading === null) plain(piece.text);
      else out.push({ base: piece.text, reading: piece.reading, meaning });
    }
  }
  return out;
}

/** Katakana as hiragana, for comparing readings ("アップ" and "あっぷ"). */
const toHiragana = (s: string) => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Lines a term's reading up with its characters: kana in the term stay plain, each run of kanji
 * gets its part of the reading, and a run splits further into single kanji where the dictionary's
 * "|" marks say where. "輝ける" + "かがやけ|る" → 輝(かがや) け る; "強力な攻撃" + "きょう|りょく|な|こうげき"
 * → 強(きょう) 力(りょく) な 攻撃(こうげき). When it can't line up, the whole reading goes over the term.
 */
export function align(term: string, reading: string): { text: string; reading: string | null }[] {
  const chars = Array.from(term);
  const parts = reading.split("|");
  // One part per character: the simple case.
  if (parts.length > 1 && parts.length === chars.length) {
    return chars.map((c, i) => ({ text: c, reading: KANA.test(c) ? null : parts[i] }));
  }

  const runs = term.match(/[぀-ゟ゠-ヿｦ-ﾝー]+|[^぀-ゟ゠-ヿｦ-ﾝー]+/gu) ?? [term];
  const joined = toHiragana(parts.join(""));
  const pattern = new RegExp(`^${runs.map(r => (KANA.test(r) ? escapeRegExp(toHiragana(r)) : "(.+?)")).join("")}$`, "d");
  const match = pattern.exec(joined);
  if (!match?.indices) return [{ text: term, reading: parts.join("") }];

  // Where the "|" marks fall in the joined reading.
  const cuts = new Set<number>();
  parts.reduce((at, part) => { cuts.add(at + part.length); return at + part.length; }, 0);

  const out: { text: string; reading: string | null }[] = [];
  let group = 1;
  for (const run of runs) {
    if (KANA.test(run)) { out.push({ text: run, reading: null }); continue; }
    const [start, end] = match.indices[group++]!;
    const runReading = parts.join("").slice(start, end);
    const inner = [...cuts].filter(c => c > start && c < end).sort((a, b) => a - b);
    const runChars = Array.from(run);
    if (inner.length === runChars.length - 1 && runChars.length > 1) {
      const bounds = [start, ...inner, end];
      runChars.forEach((c, i) => out.push({ text: c, reading: parts.join("").slice(bounds[i], bounds[i + 1]) }));
    } else {
      out.push({ text: run, reading: runReading });
    }
  }
  return out;
}
