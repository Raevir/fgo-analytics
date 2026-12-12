// Furigana split per kanji, for learning: 女の子座り + おんなのこずわり gives おんな over 女, こ over 子
// and ずわ over 座. Done by the sync and stored, so the app downloads no dictionary.
//
// A reading for the whole text (Atlas's `ruby` for a name) is split over its kanji:
// 1. at the kana, which must be in the reading as they are;
// 2. each run of kanji then by the dictionaries of the EDRDG (CC BY-SA 4.0,
//    https://www.edrdg.org/edrdg/licence.html): a word JmdictFurigana or JmnedictFurigana (names)
//    has already split (https://github.com/Doublevil/JmdictFurigana), else each kanji by its
//    readings in KANJIDIC2, with the sounds that change in compounds (座 すわ → ずわ, 一 いち → いっ);
// 3. kanji no dictionary reads this way keep their part of the reading together (酒呑: しゅてん),
//    as do words read as a whole (今日: きょう); the sync lists them for review (furigana-report.mjs).
// Every split adds up to the reading it was given, so the reading itself is never changed: only
// where it's divided can be wrong, and each part is a dictionary's reading of its kanji.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const KANJI = /[㐀-鿿豈-﫿々〆]/;
const SEPARATOR = "・･\\s〔〕［］()（）「」『』“”\"'";
const KANA = "\\u3041-\\u3096\\u30a1-\\u30fa\\u30fc";
const RUNS = new RegExp(`[${KANA}${SEPARATOR}]+|[^${KANA}${SEPARATOR}]+`, "g");
const IS_READ = new RegExp(`^[^${KANA}${SEPARATOR}]`);
const SEPARATORS = new RegExp(`[${SEPARATOR}]`, "g");

export const toHiragana = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));

// ---- The dictionaries --------------------------------------------------------------------------

export const SOURCES = {
  jmdict: "https://github.com/Doublevil/JmdictFurigana/releases/latest/download/JmdictFurigana.json",
  jmnedict: "https://github.com/Doublevil/JmdictFurigana/releases/latest/download/JmnedictFurigana.json",
  kanjidic: "http://www.edrdg.org/kanjidic/kanjidic2.xml.gz",
};

/**
 * The dictionaries, kept to what the texts need: the words found in them (by their text, from both
 * word lists) and every kanji's readings. `files`: where each of SOURCES is on disk.
 */
export function loadDictionaries(files, texts) {
  // Every stretch of kanji (and the letters with them) in the texts, so only those words are kept.
  const wanted = new Set();
  for (const text of texts) {
    for (const run of text.match(RUNS) ?? []) {
      if (!IS_READ.test(run)) continue;
      for (let i = 0; i < run.length; i++) for (let j = i + 2; j <= run.length; j++) wanted.add(run.slice(i, j));
    }
  }
  const words = new Map();
  for (const file of [files.jmdict, files.jmnedict]) {
    for (const entry of JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, ""))) {
      if (!wanted.has(entry.text)) continue;
      const parts = entry.furigana.map(f => [f.ruby, toHiragana(f.rt ?? f.ruby)]);
      const list = words.get(entry.text) ?? [];
      list.push({ reading: toHiragana(entry.reading), parts });
      words.set(entry.text, list);
    }
  }
  const kanji = new Map();
  const xml = gunzipSync(readFileSync(files.kanjidic)).toString("utf8");
  for (const [, body] of xml.matchAll(/<character>([\s\S]*?)<\/character>/g)) {
    const literal = /<literal>(.+?)<\/literal>/.exec(body)?.[1];
    if (!literal) continue;
    const readings = new Map();
    for (const [, , value] of body.matchAll(/<reading r_type="(ja_on|ja_kun)"[^>]*>([^<]+)<\/reading>/g)) {
      // くら.う: the reading of the kanji is くら (う is written after it); -か, か-: a prefix or suffix.
      const [stem, ending] = toHiragana(value.replace(/-/g, "")).split(".");
      if (stem) readings.set(stem, 2);
      // Names take a verb's -i form with it, unwritten: 勇 いさみ (いさ.む), 咲 さき (さ.く).
      const i = ending?.length === 1 && I_FORM[ending];
      if (stem && i && !readings.has(stem + i)) readings.set(stem + i, 1.5);
    }
    for (const [, value] of body.matchAll(/<nanori>([^<]+)<\/nanori>/g)) {
      const name = toHiragana(value);
      // A name reading: less likely than the usual ones (千利休 is せん の り, not せん のり).
      if (!readings.has(name)) readings.set(name, 0.5);
    }
    kanji.set(literal, readings);
  }
  return { words, kanji };
}

// ---- Sounds that change in compounds -----------------------------------------------------------

const I_FORM = { う: "い", く: "き", ぐ: "ぎ", す: "し", つ: "ち", ぬ: "に", ぶ: "び", む: "み", る: "り" };

const VOICED = {
  か: "が", き: "ぎ", く: "ぐ", け: "げ", こ: "ご", さ: "ざ", し: "じ", す: "ず", せ: "ぜ", そ: "ぞ",
  た: "だ", ち: "ぢじ", つ: "づず", て: "で", と: "ど", は: "ばぱ", ひ: "びぴ", ふ: "ぶぷ", へ: "べぺ", ほ: "ぼぽ",
};

/** A kanji's reading as it may sound in a compound, with how much less likely each change is. */
function variants(reading) {
  const out = [[reading, 0]];
  for (const voiced of VOICED[reading[0]] ?? "") out.push([voiced + reading.slice(1), 1]);
  // いち → いっ before another sound (一緒), がく → がっ (学校).
  if (reading.length > 1 && "つちくき".includes(reading.at(-1))) {
    for (const [r, cost] of [...out]) out.push([r.slice(0, -1) + "っ", cost + 1]);
  }
  return out;
}

// ---- Splitting ---------------------------------------------------------------------------------

const IS_SEPARATOR = new RegExp(`^[${SEPARATOR}]$`);
/** What a split that doesn't come from a dictionary costs: kanji kept together, an unwritten の. */
const GROUP_COST = 6;
const NO_COST = 1;

/**
 * A run of kanji (with any letters, numerals or brackets in it) and its reading, in hiragana,
 * split as well as the dictionaries allow. The best split scores highest: whole dictionary words
 * first, then each kanji's usual readings; a changed sound, a name reading, an unwritten の
 * (源頼光: みなもと の らいこう, the の with 源) or letters taking what's left cost a little; kanji no
 * dictionary can read are kept together with their part of the reading (酒呑: しゅてん), costing
 * most. Returns the parts ([text, reading?]), the kept-together ones, and whether another split
 * was as good.
 */
export function splitRun(run, reading, dict) {
  const memo = new Map();
  const chars = Array.from(run);
  // The two best ways from here: enough to know whether the best one is the only best.
  const go = (i, p) => {
    const key = `${i},${p}`;
    if (memo.has(key)) return memo.get(key);
    let found = [];
    const add = (head, score, rest, groups = []) => {
      for (const r of rest) found.push({ parts: [...head, ...r.parts], score: score + r.score, groups: [...groups, ...r.groups] });
    };
    if (i === chars.length) found = p === reading.length ? [{ parts: [], score: 0, groups: [] }] : [];
    else {
      const c = chars[i];
      if (IS_SEPARATOR.test(c)) add([[c]], 0, go(i + 1, p));
      else if (KANJI.test(c)) {
        // A whole word from here (two characters or more), split the way the dictionary splits it.
        // A little more for a finer split of the same word (some entries keep it whole).
        for (let j = chars.length; j >= i + 2; j--) {
          const beforeKanji = j < chars.length && KANJI.test(chars[j]);
          for (const word of dict.words.get(chars.slice(i, j).join("")) ?? []) {
            if (!plausible(word.parts, dict)) continue;
            const score = 3 * (j - i) + 0.1 * word.parts.length;
            if (reading.startsWith(word.reading, p)) add(word.parts, score, go(j, p + word.reading.length));
            if (beforeKanji && reading.startsWith(word.reading + "の", p)) {
              const parts = word.parts.map((part, n) => (n === word.parts.length - 1 ? [part[0], part[1] + "の"] : part));
              add(parts, score - NO_COST, go(j, p + word.reading.length + 1));
            }
          }
        }
        // 々 repeats the kanji before it.
        const readings = dict.kanji.get(c === "々" && i > 0 ? chars[i - 1] : c) ?? new Map();
        const notLast = i < chars.length - 1 && KANJI.test(chars[i + 1]);
        for (const [base, weight] of readings) {
          for (const [form, cost] of variants(base)) {
            if (reading.startsWith(form, p)) add([[c, form]], weight - cost, go(i + 1, p + form.length));
            if (notLast && reading.startsWith(form + "の", p)) add([[c, form + "の"]], weight - cost - NO_COST, go(i + 1, p + form.length + 1));
          }
        }
        // Kanji kept together, with any of the reading; a kanji on its own costs less when its part
        // starts with one of its readings (花咲翁: 咲 さかの, from さ.く).
        for (let k = i + 1; k <= chars.length && KANJI.test(chars[k - 1]); k++) {
          const text = chars.slice(i, k).join("");
          for (let end = p + 1; end <= reading.length; end++) {
            const part = reading.slice(p, end);
            const known = k === i + 1 && [...readings.keys()].some(r => part.startsWith(r));
            add([[text, part]], known ? -GROUP_COST / 2 : -GROUP_COST, go(k, end), [text]);
          }
        }
      } else {
        // Letters, numerals, symbols: together, taking whatever of the reading is left for them (a
        // little more the less: ヴラド三世〔EXTRA〕 + ヴラドサンセイ leaves them none).
        let k = i;
        while (k < chars.length && !KANJI.test(chars[k]) && !IS_SEPARATOR.test(chars[k])) k++;
        for (let end = p; end <= reading.length; end++) add([[chars.slice(i, k).join(""), reading.slice(p, end)]], -2 - 0.01 * (end - p), go(k, end));
      }
    }
    found.sort((a, b) => b.score - a.score);
    memo.set(key, found.slice(0, 2));
    return memo.get(key);
  };
  const [best, next] = go(0, 0);
  if (!best) return null;
  const shown = s => JSON.stringify(s.parts.map(([text, r]) => (r && r !== text ? [text, r] : [text])));
  const ambiguous = !!next && next.score === best.score && shown(next) !== shown(best);
  // Kanji no dictionary reads, and more than one way to place them: the run keeps one reading.
  if (ambiguous && best.groups.length) return { parts: [[run, reading]], groups: [run], ambiguous: false };
  const parts = best.parts.map(([text, r]) => (r && r !== text ? [text, r] : [text]));
  return { parts, groups: best.groups, ambiguous };
}

/**
 * Whether a dictionary word's split is believable: each kanji on its own has one of its readings,
 * or one with more kana after it (勇 いさみ), never less (some entries are split wrongly, e.g. 花咲
 * as は|な). Kanji read together (大人: おとな) and kana are taken as they are.
 */
function plausible(parts, dict) {
  return parts.every(([text, reading]) => {
    if (Array.from(text).length !== 1 || !KANJI.test(text)) return true;
    const readings = dict.kanji.get(text);
    if (!readings) return true;
    for (const base of readings.keys()) for (const [form] of variants(base)) if (reading.startsWith(form)) return true;
    return false;
  });
}

/**
 * A text and its whole reading (katakana or hiragana) as furigana parts: [[text, reading?], ...],
 * the kana with no reading. `review` lists what to check: kanji kept together ("group"), or a run
 * with more than one best split ("ambiguous"). Null when the reading doesn't fit the text.
 */
export function splitFurigana(text, reading, dict) {
  if (!reading || !KANJI.test(text)) return null;
  // Runs to read, with only brackets or dots between them, are read as one (三世〔EXTRA〕): the
  // kana between runs are what divides the reading among them.
  const runs = [];
  for (const run of text.match(RUNS) ?? [text]) {
    const n = runs.length;
    if (IS_READ.test(run) && n >= 2 && !runs[n - 1].replace(SEPARATORS, "") && IS_READ.test(runs[n - 2])) {
      const separator = runs.pop();
      runs[n - 2] += separator + run;
    } else runs.push(run);
  }
  const pattern = runs.map(run => (IS_READ.test(run) ? "(.+?)" : toHiragana(run.replace(SEPARATORS, "")))).join("");
  const match = new RegExp(`^${pattern}$`).exec(toHiragana(reading).replace(SEPARATORS, ""));
  if (!match) return null;
  const parts = [];
  const review = [];
  let group = 1;
  for (const run of runs) {
    if (!IS_READ.test(run)) { parts.push([run]); continue; }
    const runReading = match[group++];
    const split = splitRun(run, runReading, dict);
    if (!split) { parts.push([run, runReading]); continue; }
    parts.push(...split.parts);
    for (const g of split.groups) review.push({ run, text: g, why: "group" });
    if (split.ambiguous) review.push({ run, text: run, why: "ambiguous" });
  }
  // Text next to text, joined.
  const joined = [];
  for (const part of parts) {
    const last = joined.at(-1);
    if (last && part.length === 1 && last.length === 1) last[0] += part[0];
    else joined.push([...part]);
  }
  return { parts: joined, review };
}

// ---- Names ---------------------------------------------------------------------------------------

/**
 * My corrections, by collection number, written as the report shows a split: each reading in
 * brackets after the kanji it's for, e.g. "渡(わた)辺(なべの)綱(つな)", "酒呑(しゅてん)童(どう)子(じ)".
 * They replace the dictionaries' split (the text must stay the name as it is).
 */
export const NAME_FURIGANA_FIXES = {};

/** "源(みなもとの)頼(らい)光(こう)" as parts; a reading goes over the characters before it, back to kana or the last reading. */
export function parseNotation(notation) {
  const parts = [];
  for (const [, text, reading] of notation.matchAll(/([^()（）]*)[(（]([^)）]*)[)）]|([^()（）]+)$/g)) {
    if (text === undefined) continue;
    const lead = new RegExp(`^[${KANA}${SEPARATOR}]*`).exec(text)[0];
    if (lead) parts.push([lead]);
    if (text.slice(lead.length)) parts.push([text.slice(lead.length), reading]);
  }
  const tail = /[)）]([^()（）]+)$/.exec(notation)?.[1] ?? (/[()（）]/.test(notation) ? null : notation);
  if (tail) parts.push([tail]);
  return parts;
}

/** Parts as the report and NAME_FURIGANA_FIXES write them. */
export const notation = parts => parts.map(([text, reading]) => (reading ? `${text}(${reading})` : text)).join("");

/**
 * A servant's name as furigana parts, and what to review in it: my correction when there is one,
 * else the dictionaries' split of its reading. Null for a name without kanji or reading.
 */
export function nameFurigana(servant, dict) {
  const fix = NAME_FURIGANA_FIXES[servant.collection_no];
  if (fix) {
    const parts = parseNotation(fix);
    if (parts.map(p => p[0]).join("") === servant.name_jp) return { parts, review: [], fixed: true };
    console.warn(`  #${servant.collection_no}: the furigana fix "${fix}" isn't the name ${servant.name_jp}; not used.`);
  }
  return splitFurigana(servant.name_jp, servant.ruby, dict);
}

/**
 * The dictionaries on disk, in `dir` (a file: URL), each downloaded with `download(url)` (a fetch
 * Response, or null) the first time.
 */
export async function dictionaryFiles(dir, download) {
  const { access, mkdir, writeFile } = await import("node:fs/promises");
  await mkdir(dir, { recursive: true });
  const files = {};
  for (const [key, url] of Object.entries(SOURCES)) {
    const file = new URL(url.split("/").pop(), dir);
    try {
      await access(file);
    } catch {
      console.log(`Downloading ${url} (once, into ${file.pathname})...`);
      const response = await download(url);
      if (!response) throw new Error(`Not found: ${url}`);
      await writeFile(file, Buffer.from(await response.arrayBuffer()));
    }
    files[key] = file;
  }
  return files;
}
