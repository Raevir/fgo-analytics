// The machine English for what the sync brought that's Japan-only (README, "After a game update",
// step 5), made by the Claude installed on this PC, not an API: `claude -p`, signed in as I am, with
// no tools and a JSON schema for its answer. Each text goes with the official NA pairs most like it,
// the file's own rules and a few of its entries as examples. What comes back is checked as the
// translations' test checks the file (src/i18n/translationChecks.ts); what fails is asked for once
// more with the reasons, then left out (it stays in Japanese until translated by hand). The rest goes
// into src/data/translations.json; guesses are marked, for `npm run guesses`.
//
//   npm run translate                 translates what has no English yet, and adds it to the file
//   npm run translate dry-run         shows what it would add, nothing written
//   npm run translate dry-run todo=<file>   translates that list (as untranslated.mjs writes it) instead
//
// The sync's runs from the app (sync-run.mjs) call translateNew after the sync.
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { entryProblems } from "../src/i18n/translationChecks.ts";
import { findUntranslated, readTranslations, todoCount, writeTranslations } from "./translations.mjs";

/** Official pairs sent with each text: the ones most like it. */
const PAIRS_PER_TEXT = 6;
const PAIRS_PER_NAME = 4;
/** At most this many texts in one request; more go in several. */
const BATCH = 30;
const KINDS = ["skills", "nps", "servants", "ces"];

const RULES = `You translate Fate/Grand Order game text from Japanese into English for a personal FGO tracker, as the official NA release words it.

Rules:
- Follow NA's official wording: the pairs given are NA's own translations of texts like these; reuse their phrasing and terms.
- Write texts in the style of the examples ("Increase own ATK (3 turns)", "Grant self Invincible (1 time, 3 turns)", "increase all allies' ...", "charge own NP gauge", "Deal heavy damage to all enemies").
- Keep every part: each ＋ becomes " + " and each ＆ becomes " & ", in the same places, also inside quotes 「」 ("..."). Never merge or split parts.
- Keep every bracket with a duration or count, in the same place: (3ターン) -> (3 turns), (1回) -> (1 time), (1回・3ターン) -> (1 time, 3 turns).
- Keep ▲ marks where they are, <オーバーチャージで…> as <... with Overcharge>, 【…】 as [...], and line breaks.
- Traits in 〔〕 become [English trait] as NA names them (〔混沌〕 -> [Chaotic], 〔秩序〕 -> [Lawful], 〔善〕 -> [Good], 〔悪〕 -> [Evil]).
- In a Craft Essence text keep "[servantName 123]" exactly, with its class in English in parentheses ((ランサー) -> (Lancer)), and NA's "only if [servantName …] (Class) is equipped with this Craft Essence" wording.
- Servant names: NA's spelling; a variant's form in parentheses, as NA does ("Altria Pendragon (Alter)", "Jeanne d'Arc (Alter) (Santa Lily)").
- Where you aren't sure (wordplay, a name with no official English to follow, a rare word), still translate, and mark it: "guess": ["name"] and/or ["detail"], with a short "note" saying what to check (the Japanese word and its meaning). Mark only what's uncertain.
- Buff names and Noble Phantasm types: as in the examples; give "note" only for an uncertain one.
- Answer with the JSON only: one entry for every id and every buff name or type you were given.`;

const entry = { type: "object", additionalProperties: false, required: ["id"], properties: {
  id: { type: "string" }, name_en: { type: "string" }, detail_en: { type: "string" },
  guess: { type: "array", items: { enum: ["name", "detail"] } }, note: { type: "string" },
} };
const label = { type: "object", additionalProperties: false, required: ["jp", "en"], properties: { jp: { type: "string" }, en: { type: "string" }, note: { type: "string" } } };
const SCHEMA = {
  type: "object", additionalProperties: false, required: [...KINDS, "buffs", "npTypes"],
  properties: { ...Object.fromEntries(KINDS.map(k => [k, { type: "array", items: entry }])), buffs: { type: "array", items: label }, npTypes: { type: "array", items: label } },
};

/** Two characters at a time, for how alike two Japanese texts are. */
const bigrams = text => { const set = new Set(); for (let i = 0; i < text.length - 1; i++) set.add(text.slice(i, i + 2)); return set; };
function closest(text, pairs, count) {
  const mine = bigrams(text);
  return pairs
    .map(pair => { const theirs = bigrams(pair[0]); let shared = 0; for (const b of mine) if (theirs.has(b)) shared++; return { pair, score: shared / (mine.size + theirs.size - shared || 1) }; })
    .sort((a, b) => b.score - a.score).slice(0, count).map(x => x.pair);
}

/** A few of the file's entries with texts, as examples of its style (the newest, not guesses). */
function examples(done) {
  const pick = (kind, count) => Object.values(done[kind]).filter(e => e.detail_en && !e.guess?.length).slice(-count);
  return { skills: pick("skills", 4), nps: pick("nps", 2), ces: pick("ces", 2) };
}

/** Runs `claude -p` with the rules and the schema; its structured answer. */
function askClaude(prompt) {
  return new Promise((resolve, reject) => {
    const args = ["-p", "--output-format", "json", "--json-schema", JSON.stringify(SCHEMA), "--tools", "", "--strict-mcp-config", "--no-session-persistence", "--system-prompt", RULES];
    // Started directly (claude.exe on Windows, on the PATH), so the arguments go as they are, no shell.
    const child = spawn("claude", args, { stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", d => { out += d; });
    child.stderr.on("data", d => { err += d; });
    child.on("error", reject);
    child.on("close", code => {
      try {
        const answer = JSON.parse(out);
        if (answer.is_error || !answer.structured_output) throw new Error(String(answer.result || "no answer").slice(0, 300));
        resolve(answer.structured_output);
      } catch (error) {
        reject(new Error(`claude ${code === 0 ? "answered without a translation" : `failed (${code})`}: ${error.message || err.slice(0, 300)}`));
      }
    });
    child.stdin.end(prompt);
  });
}

/** The request: the texts to translate, each with its closest official pairs, and the examples. */
function promptFor(items, pairs, done) {
  const lines = ["Examples of the file's style (Japanese and English):", JSON.stringify(examples(done)), "", "Translate these. Each has the official NA pairs most like it."];
  for (const item of items.entries) {
    const near = [
      ...(item.detail_jp ? closest(item.detail_jp, pairs.details, PAIRS_PER_TEXT) : []),
      ...(item.name_jp ? closest(item.name_jp, pairs.names, PAIRS_PER_NAME) : []),
    ];
    const { kind, ...japanese } = item;
    lines.push(JSON.stringify({ kind, ...japanese, official: near }));
  }
  // Buff names and types with the file's and NA's most like them ("威力アップ〔…〕" is "Strength Up […]").
  const known = { buffs: Object.entries(done.buffs), npTypes: [...Object.entries(pairs.npTypes), ...Object.entries(done.npTypes)] };
  for (const kind of ["buffs", "npTypes"]) {
    for (const jp of items[kind]) lines.push(JSON.stringify({ kind, jp, official: closest(jp, known[kind], PAIRS_PER_NAME * 2) }));
  }
  return lines.join("\n");
}

/** Checks an answer against the Japanese asked for: the entry as it would be kept, or why not. */
function checked(kind, japanese, answer) {
  const { id: _, guess, note, ...english } = answer ?? {};
  const kept = { ...japanese };
  if (japanese.name_jp) kept.name_en = english.name_en;
  if (japanese.detail_jp) kept.detail_en = english.detail_en;
  if (guess?.length) { kept.guess = guess.filter(field => kept[`${field}_en`]); if (note) kept.note = note; }
  if (!kept.guess?.length) delete kept.guess;
  const problems = [
    ...(japanese.name_jp && !english.name_en ? ["no English name"] : []),
    ...(japanese.detail_jp && !english.detail_en ? ["no English text"] : []),
    ...(answer ? [] : ["not answered"]),
  ];
  if (!problems.length) problems.push(...entryProblems(kind, kept));
  return problems.length ? { problems } : { kept };
}

/**
 * Translates what has no English yet (or `given`, a todo as untranslated.mjs makes it) and, unless
 * `dryRun`, adds it to src/data/translations.json. { added, guesses, failed: ["skills 123: why"] }.
 */
export async function translateNew(supabase, { dryRun = false, given = null, log = console.log } = {}) {
  const done = await readTranslations();
  const found = await findUntranslated(supabase, done);
  const todo = given ?? found.todo;
  const result = { added: 0, guesses: 0, failed: [], entries: {} };
  if (!todoCount(todo)) return result;

  const strip = ({ collection_no: _, ...japanese }) => japanese;
  let entries = KINDS.flatMap(kind => Object.entries(todo[kind]).map(([id, jp]) => ({ kind, id, ...strip(jp) })));
  const labels = { buffs: [...todo.buffs], npTypes: [...todo.npTypes] };
  const kept = Object.fromEntries(KINDS.map(k => [k, {}]));
  const keptLabels = { buffs: {}, npTypes: {}, guesses: { buffs: {}, npTypes: {} } };

  for (let attempt = 0; attempt < 2 && (entries.length || labels.buffs.length || labels.npTypes.length); attempt++) {
    const retry = [];
    for (let i = 0; i < Math.max(entries.length, 1); i += BATCH) {
      const batch = { entries: entries.slice(i, i + BATCH), ...(i === 0 ? labels : { buffs: [], npTypes: [] }) };
      if (!batch.entries.length && !batch.buffs.length && !batch.npTypes.length) continue;
      log(`Translating ${batch.entries.length + batch.buffs.length + batch.npTypes.length} with Claude${attempt ? " (again, for the ones that didn't pass)" : ""}…`);
      const answer = await askClaude(promptFor(batch, found.pairs, done));
      for (const item of batch.entries) {
        const { kind, id, problems: _, ...japanese } = item;
        const one = checked(kind, japanese, (answer[kind] ?? []).find(a => a.id === id));
        if (one.kept) kept[kind][id] = one.kept;
        else retry.push({ ...item, problems: one.problems });
      }
      for (const kind of ["buffs", "npTypes"]) {
        for (const jp of batch[kind]) {
          const a = (answer[kind] ?? []).find(x => x.jp === jp);
          if (a?.en && !/[\u3040-\u30ff\u3400-\u9fff]/.test(a.en)) {
            keptLabels[kind][jp] = a.en;
            if (a.note) keptLabels.guesses[kind][jp] = a.note;
          } else retry.push({ kind, id: jp, problems: ["not translated into English"] });
        }
      }
    }
    // Asked once more, with what was wrong: each entry's problems go with it.
    entries = retry.filter(r => KINDS.includes(r.kind)).map(r => ({ ...r, retry_because: r.problems.join("; ") }));
    labels.buffs = retry.filter(r => r.kind === "buffs").map(r => r.id);
    labels.npTypes = retry.filter(r => r.kind === "npTypes").map(r => r.id);
    if (attempt === 1) result.failed = retry.map(r => `${r.kind} ${r.id}: ${r.problems.join("; ")}`);
  }
  // A retry's reason isn't part of the entry.
  for (const kind of KINDS) for (const e of Object.values(kept[kind])) delete e.retry_because;

  result.added = KINDS.reduce((n, k) => n + Object.keys(kept[k]).length, 0) + Object.keys(keptLabels.buffs).length + Object.keys(keptLabels.npTypes).length;
  result.guesses = KINDS.reduce((n, k) => n + Object.values(kept[k]).filter(e => e.guess?.length).length, 0) + Object.keys(keptLabels.guesses.buffs).length + Object.keys(keptLabels.guesses.npTypes).length;
  result.entries = { ...kept, ...keptLabels };
  if (dryRun || !result.added) return result;
  const file = await readTranslations();
  for (const kind of KINDS) Object.assign(file[kind], kept[kind]);
  Object.assign(file.buffs, keptLabels.buffs);
  Object.assign(file.npTypes, keptLabels.npTypes);
  Object.assign(file.guesses.buffs, keptLabels.guesses.buffs);
  Object.assign(file.guesses.npTypes, keptLabels.guesses.npTypes);
  await writeTranslations(file);
  return result;
}

// Run as a script: `npm run translate [dry-run] [todo=<file>]`.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { createClient } = await import("@supabase/supabase-js");
  const args = process.argv.slice(2);
  const dryRun = args.includes("dry-run");
  const todoFile = args.find(a => a.startsWith("todo="))?.slice(5);
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) { console.error("Set SUPABASE_SERVICE_ROLE_KEY in modules/fgo/.env (see .env.example)."); process.exit(1); }
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const given = todoFile ? JSON.parse(await readFile(todoFile, "utf8")) : null;
  const result = await translateNew(supabase, { dryRun, given });
  if (dryRun) console.log(JSON.stringify(result.entries, null, 1));
  console.log(`${result.added} translated${result.guesses ? `, ${result.guesses} of them guesses (npm run guesses)` : ""}${dryRun ? " (dry run: nothing written)" : ""}.`);
  if (result.failed.length) console.log(`Not translated:\n  ${result.failed.join("\n  ")}`);
}
