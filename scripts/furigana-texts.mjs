// Furigana for the Japanese texts (skills, Noble Phantasms, bond CEs): every word in them, read and
// split per kanji, with its English meaning, for the app's dictionary (src/data/furigana-words.json;
// my hand-made src/data/furigana.json wins over it).
//
//   npm run furigana-texts     after a sync that brought new text; writes the words file and
//                              .cache/furigana-texts-report.html (the words to check first)
//
// How a word gets its furigana:
// 1. kuromoji (IPADIC) splits each text into words and reads each one in its sentence, as a whole
//    word: 満月 まんげつ, 月曜日 げつようび, 月 つき;
// 2. single kanji it couldn't place in a word (宝 + 具) are put back together when JMdict has them as
//    one (宝具 ほうぐ);
// 3. the word's reading is split over its kanji as names' are (furigana.mjs): only ways where each
//    kanji has one of its own readings;
// 4. its meaning: JMdict's first sense, from the jmdict-simplified English edition (EDRDG, CC BY-SA
//    4.0, https://github.com/scriptin/jmdict-simplified).
// A word is read the same way everywhere in the app (the dictionary has one reading per word), so
// the report puts first: words read differently in different texts or with more than one common
// reading in JMdict, single kanji that may be part of a word kuromoji doesn't know, and kanji kept
// together. A fix goes into src/data/furigana.json, as a whole word: "満月": { "reading": "まん|げつ" }.
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { createClient } from "@supabase/supabase-js";
import { dictionaryFiles, loadDictionaries, notation, splitFurigana, toHiragana } from "./furigana.mjs";

const require = createRequire(import.meta.url);
const kuromoji = require("kuromoji");

const USER_AGENT = "rae-hub-sync (personal FGO tracker)";
const KANJI = /[㐀-鿿豈-﫿々〆]/;
const cache = new URL("../.cache/", import.meta.url);
const dictDir = new URL("dict/", cache);
const wordsFile = new URL("../src/data/furigana-words.json", import.meta.url);
const handFile = new URL("../src/data/furigana.json", import.meta.url);

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_SERVICE_ROLE_KEY in modules/fgo/.env (see .env.example).");
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });

// ---- The texts -----------------------------------------------------------------------------------

async function rows(table, columns) {
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(columns).range(from, from + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) return all;
  }
}

const texts = [
  ...(await rows("fgo_skills", "name_jp, detail_jp")).flatMap(r => [r.name_jp, r.detail_jp]),
  ...(await rows("fgo_noble_phantasms", "name_jp, type_jp, detail_jp")).flatMap(r => [r.name_jp, r.type_jp, r.detail_jp]),
  ...(await rows("fgo_ces", "name_jp, detail_jp")).flatMap(r => [r.name_jp, r.detail_jp]),
].filter(t => t && KANJI.test(t));
const unique = [...new Set(texts)];
console.log(`${unique.length} texts with kanji.`);

// ---- The dictionaries ----------------------------------------------------------------------------

const download = link => fetch(link, { headers: { "User-Agent": USER_AGENT } }).then(r => (r.ok ? r : null));
const dict = loadDictionaries(await dictionaryFiles(dictDir, download), unique);

/** JMdict (English), downloaded once: the latest jmdict-simplified release. */
async function jmdict() {
  const file = new URL("jmdict-eng.json.tgz", dictDir);
  try {
    await access(file);
  } catch {
    const release = await (await fetch("https://api.github.com/repos/scriptin/jmdict-simplified/releases/latest", { headers: { "User-Agent": USER_AGENT } })).json();
    const asset = release.assets.find(a => /^jmdict-eng-\d.*\.json\.tgz$/.test(a.name));
    console.log(`Downloading ${asset.browser_download_url} (once)...`);
    await mkdir(dictDir, { recursive: true });
    await writeFile(file, Buffer.from(await (await download(asset.browser_download_url)).arrayBuffer()));
  }
  // A tar of one file: its header, then the file.
  const tar = gunzipSync(await readFile(file));
  const size = parseInt(tar.subarray(124, 136).toString().replace(/\0.*$/, "").trim(), 8);
  return JSON.parse(tar.subarray(512, 512 + size).toString("utf8"));
}
const jm = await jmdict();
/** JMdict by kanji form: each word's readings (common first) and its first sense's meaning. */
const jmByKanji = new Map();
for (const word of jm.words) {
  const readings = word.kana.map(k => ({ text: k.text, common: k.common }));
  const meaning = word.sense[0]?.gloss.filter(g => g.lang === "eng").slice(0, 3).map(g => g.text).join("; ") || null;
  for (const k of word.kanji) {
    const list = jmByKanji.get(k.text) ?? [];
    list.push({ readings, meaning, common: k.common });
    jmByKanji.set(k.text, list);
  }
}
const meaningOf = (surface, reading) => {
  const entries = jmByKanji.get(surface) ?? [];
  const exact = entries.find(e => e.readings.some(r => r.text === reading));
  return (exact ?? entries[0])?.meaning ?? null;
};
const commonReadings = surface => new Set((jmByKanji.get(surface) ?? []).flatMap(e => e.readings.filter(r => r.common).map(r => r.text)));

// ---- Words ----------------------------------------------------------------------------------------

const tokenizer = await new Promise((resolve, reject) =>
  kuromoji.builder({ dicPath: join(dirname(require.resolve("kuromoji/package.json")), "dict") + "/" })
    .build((error, t) => (error ? reject(error) : resolve(t))));

const hand = JSON.parse(await readFile(handFile, "utf8"));
/** Each word: how often it's seen, its readings there, and one text it's in. */
const words = new Map();
const note = (surface, reading, text, unknown) => {
  const w = words.get(surface) ?? { count: 0, readings: new Map(), example: text, unknown: false, lone: false, seen: [] };
  w.count++;
  w.readings.set(reading, (w.readings.get(reading) ?? 0) + 1);
  w.unknown ||= unknown;
  words.set(surface, w);
  return w;
};
/** A prefix (超, 被) or a suffix (毎, 的): one kanji beside another as a matter of course. */
const affix = t => t.pos === "接頭詞" || t.pos_detail_1 === "接尾";
const single = t => Array.from(t.surface_form).length === 1 && KANJI.test(t.surface_form);
/** A word beside it that can make a longer entry: words and kana, not numbers or symbols. */
const neighbour = t => (t && t.pos !== "記号" && !/[0-9０-９%％.・、。()（）]/.test(t.surface_form) && t.reading ? t : null);

for (const text of unique) {
  const tokens = tokenizer.tokenize(text);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    // 々 on its own repeats a kanji kuromoji put in another word: read with it, not alone.
    if (!KANJI.test(t.surface_form) || t.surface_form.startsWith("々")) continue;
    // Single kanji next to each other: one word when JMdict has them as one (宝 具: 宝具).
    let j = i;
    while (j + 1 < tokens.length && single(tokens[j + 1])) j++;
    if (single(t) && j > i) {
      let merged = false;
      for (let end = j; end > i; end--) {
        const surface = tokens.slice(i, end + 1).map(x => x.surface_form).join("");
        const entry = (jmByKanji.get(surface) ?? [])[0];
        if (!entry) continue;
        const reading = (entry.readings.find(r => r.common) ?? entry.readings[0]).text;
        note(surface, reading, text, false);
        i = end;
        merged = true;
        break;
      }
      if (merged) continue;
    }
    const reading = toHiragana(t.reading ?? "");
    const w = note(t.surface_form, reading, text, t.word_type === "UNKNOWN" || !t.reading);
    // Where it was, for entries with the word beside it when it's read differently by context.
    w.seen.push({ reading, prev: neighbour(tokens[i - 1]), next: neighbour(tokens[i + 1]) });
    // A single kanji beside another, neither a prefix nor a suffix: maybe a word kuromoji doesn't know.
    const beside = [tokens[i - 1], tokens[i + 1]].filter(x => x && single(x));
    if (single(t) && !affix(t) && beside.some(x => !affix(x))) w.lone = true;
  }
}

// ---- The dictionary file and the report ---------------------------------------------------------

/**
 * For a word read differently by context (毎: まい in 毎ターン, ごと in ターン毎): entries with the word
 * beside it, where that pair is always read the same way and not the word's usual way. The app
 * takes the longest entry that matches, so these win over the word alone.
 */
function contextEntries(surface, w, usual) {
  const pairs = new Map();
  for (const s of w.seen) {
    const both = [
      s.next && [surface + s.next.surface_form, s.reading + toHiragana(s.next.reading)],
      s.prev && [s.prev.surface_form + surface, toHiragana(s.prev.reading) + s.reading],
    ].filter(Boolean);
    for (const [key, reading] of both) {
      const pair = pairs.get(key) ?? { readings: new Set(), own: new Set(), count: 0 };
      pair.readings.add(reading);
      pair.own.add(s.reading);
      pair.count++;
      pairs.set(key, pair);
    }
  }
  const found = [];
  const settled = new Set();
  for (const [key, pair] of pairs) {
    if (pair.readings.size !== 1 || pair.own.size !== 1 || pair.own.has(usual)) continue;
    const reading = [...pair.readings][0];
    const split = splitFurigana(key, reading, dict);
    if (!split) continue;
    found.push({ key, split, count: pair.count, reading });
  }
  // The other readings' places, settled when a pair found covers them.
  const keys = new Set(found.map(f => f.key));
  let uncovered = 0;
  for (const s of w.seen) {
    if (s.reading === usual) continue;
    const covered = (s.next && keys.has(surface + s.next.surface_form)) || (s.prev && keys.has(s.prev.surface_form + surface));
    if (!covered) uncovered++;
  }
  return { found, uncovered };
}

const out = {};
const report = [];
for (const [surface, w] of words) {
  const [reading] = [...w.readings].sort((a, b) => b[1] - a[1])[0];
  const review = [];
  const context = w.readings.size > 1 ? contextEntries(surface, w, reading) : { found: [], uncovered: 0 };
  if (context.uncovered) review.push(`read ${[...w.readings.keys()].join(" / ")} in different texts (${context.uncovered} not settled by the word beside it)`);
  const common = commonReadings(surface);
  if (common.size > 1) review.push(`JMdict reads it ${[...common].join(" / ")}`);
  if (w.unknown || !reading) review.push("not in kuromoji's dictionary");
  if (w.lone) review.push("a single kanji beside another: part of a word?");
  const split = reading ? splitFurigana(surface, reading, dict) : null;
  for (const r of split?.review ?? []) review.push(r.why === "group" ? `${r.text} kept together` : "two equal splits");
  if (hand[surface]) {
    // Mine wins; when the texts mostly read it another way, it's worth a look (時: mine とき, 攻撃時 じ).
    const mine = toHiragana(hand[surface].reading.replace(/\|/g, ""));
    const own = reading && mine !== reading && !mine.endsWith(reading) && !reading.endsWith(mine)
      ? [`your dictionary reads it ${mine}; the texts ${reading} (${w.readings.get(reading)} of ${w.count})`] : [];
    report.push({ surface, w, reading, split, review: own, hand: true });
    continue;
  }
  if (!split) { report.push({ surface, w, reading, split, review: review.length ? review : ["no reading"] }); continue; }
  const meaning = meaningOf(surface, reading);
  out[surface] = meaning ? { parts: split.parts, meaning } : { parts: split.parts };
  report.push({ surface, w, reading, split, review });
  for (const c of context.found) {
    if (hand[c.key] || out[c.key]) continue;
    // Its meaning: the word's, as read here.
    const own = c.split.parts.filter(p => surface.includes(p[0])).map(p => p[1] ?? p[0]).join("");
    const m = meaningOf(surface, own) ?? meaning;
    out[c.key] = m ? { parts: c.split.parts, meaning: m } : { parts: c.split.parts };
    report.push({ surface: c.key, w: { count: c.count, example: w.example }, reading: c.reading, split: c.split, review: [], context: surface });
  }
}
await writeFile(wordsFile, JSON.stringify(Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b, "ja")))) + "\n");

const escape = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ruby = parts => parts.map(([text, r]) => (r ? `<ruby>${escape(text)}<rt>${escape(r)}</rt></ruby>` : escape(text))).join("");
const row = r => `
  <tr>
    <td class="count">${r.w.count}</td>
    <td><div class="word" lang="ja">${r.split ? ruby(r.split.parts) : escape(r.surface)}</div>${r.hand ? '<div class="meaning">hand-made</div>' : ""}</td>
    <td><code>${escape(r.split ? notation(r.split.parts) : r.surface)}</code><div class="meaning">${escape(r.hand ? hand[r.surface].meaning ?? "" : meaningOf(r.surface, r.reading) ?? "")}</div></td>
    <td class="why">${r.review.map(escape).join("<br>")}<div class="example" lang="ja">${escape(r.w.example.slice(0, 90))}</div>
      <a href="https://jisho.org/search/${encodeURIComponent(r.surface)}">Jisho</a></td>
  </tr>`;
const byCount = (a, b) => b.w.count - a.w.count;
const toReview = report.filter(r => r.review.length).sort(byCount);
const handMade = report.filter(r => r.hand && !r.review.length).sort(byCount);
const rest = report.filter(r => !r.hand && !r.review.length).sort(byCount);
const section = (title, list) => list.length ? `<h2>${title} <span>${list.length}</span></h2><table>${list.map(row).join("")}</table>` : "";
const reportFile = new URL("furigana-texts-report.html", cache);
await writeFile(reportFile, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Furigana of the texts</title>
<style>
  body { margin: 0 auto; max-width: 80rem; padding: 1.5rem; background: #020618; color: #e5e7eb; font: 16px/1.5 system-ui, sans-serif; }
  h1 { font-size: 1.5rem; } h2 { margin-top: 2.5rem; font-size: 1.1rem; text-transform: uppercase; letter-spacing: .05em; color: #9ca3af; } h2 span { color: #6b7280; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: .5rem .75rem; border-top: 1px solid #1f2937; vertical-align: middle; }
  .count { color: #6b7280; font-variant-numeric: tabular-nums; width: 3rem; text-align: right; }
  .word { font-size: 1.6rem; line-height: 2.3; white-space: nowrap; } rt { font-size: .55em; color: #d1d5db; }
  .meaning, .example { color: #9ca3af; font-size: .875rem; } .why { color: #fcd34d; font-size: .875rem; }
  .example { margin-top: .25rem; } code { color: #fcd34d; } a { color: #7dd3fc; font-size: .875rem; }
</style></head><body>
<h1>Furigana of the texts</h1>
${section("To review", toReview)}${section("Hand-made (src/data/furigana.json)", handMade)}${section("The rest", rest)}
</body></html>
`);
console.log(`${words.size} words: ${Object.keys(out).length} in ${fileURLToPath(wordsFile)}, ${handMade.length} hand-made, ${toReview.length} to review: ${fileURLToPath(reportFile)}`);
