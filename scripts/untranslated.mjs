// What has no English yet, for the machine translations (src/data/translations.json): Japan-only
// skills', Noble Phantasms' and CEs' names and texts, servants' names, buff names in the values and
// Noble Phantasm types, where neither NA (official) nor Atlas's community has English, and the file has
// none for the Japanese as it is now (a changed text counts as new).
//
//   npm run untranslated    after a sync that brought Japan-only content
//
// Writes .cache/translate/todo.json (what to translate) and .cache/translate/pairs.json (the
// official JP-EN pairs of texts already released in NA: the glossary and examples the translations
// follow), and prints the counts. The translations are made once, outside the app (by hand or in
// Claude Code), and added to src/data/translations.json; the app never calls a translation service.
// Official English and my corrections (fgo_text_edits) always come before them. A translation
// that is a guess says so in the file ("guess", "note"): `npm run guesses` lists them.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_SERVICE_ROLE_KEY in modules/fgo/.env (see .env.example).");
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });
const out = new URL("../.cache/translate/", import.meta.url);
const file = new URL("../src/data/translations.json", import.meta.url);

async function rows(table, columns) {
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(columns).order("id").range(from, from + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) return all;
  }
}

const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff]/;
const done = JSON.parse(await readFile(file, "utf8"));
const skills = await rows("fgo_skills", "id, name_jp, name_en, detail_jp, detail_en, effect_values");
const nps = await rows("fgo_noble_phantasms", "id, servant_id, name_jp, name_en, type_jp, type_en, detail_jp, detail_en, effect_values");
const servants = await rows("fgo_servants", "id, collection_no, name_jp, name_en");
const ces = await rows("fgo_ces", "id, collection_no, name_jp, name_en, detail_jp, detail_en");

/** The fields of a row with no English, and no translation of the Japanese as it is now. */
function missing(row, had, fields) {
  const need = {};
  for (const field of fields) {
    const jp = row[`${field}_jp`];
    if (!jp || row[`${field}_en`] || (had?.[`${field}_jp`] === jp && had?.[`${field}_en`])) continue;
    need[`${field}_jp`] = jp;
  }
  return Object.keys(need).length ? need : null;
}

const todo = { skills: {}, nps: {}, servants: {}, ces: {}, buffs: [], npTypes: [] };
for (const s of skills) {
  const need = missing(s, done.skills[s.id], ["name", "detail"]);
  if (need) todo.skills[s.id] = need;
}
for (const n of nps) {
  const need = missing(n, done.nps[n.id], ["name", "detail"]);
  if (need) todo.nps[n.id] = need;
}
for (const s of servants) {
  const need = missing(s, done.servants[s.id], ["name"]);
  if (need) todo.servants[s.id] = { collection_no: s.collection_no, ...need };
}
for (const c of ces) {
  const need = missing(c, done.ces[c.id], ["name", "detail"]);
  if (need) todo.ces[c.id] = { collection_no: c.collection_no, ...need };
}
// Buff names Atlas has no English for, as they show in the values (in Japanese).
const labels = new Set();
const walk = values => { for (const v of values ?? []) { if (JAPANESE.test(v.label ?? "")) labels.add(v.label); walk(v.from); } };
for (const r of [...skills, ...nps]) walk(r.effect_values);
todo.buffs = [...labels].filter(l => !done.buffs[l]).sort();
todo.npTypes = [...new Set(nps.filter(n => n.type_jp && !n.type_en).map(n => n.type_jp))].filter(t => !done.npTypes[t]).sort();

// The official pairs: texts and names released in NA, and the types they've been given.
const pairs = {
  details: [...skills, ...nps, ...ces].filter(r => r.detail_jp && r.detail_en).map(r => [r.detail_jp, r.detail_en]),
  names: [...skills, ...nps, ...ces].filter(r => r.name_en && r.name_jp !== r.name_en).map(r => [r.name_jp, r.name_en]),
  npTypes: Object.fromEntries(nps.filter(n => n.type_jp && n.type_en).map(n => [n.type_jp, n.type_en])),
};

await mkdir(out, { recursive: true });
await writeFile(new URL("todo.json", out), JSON.stringify(todo, null, 1));
await writeFile(new URL("pairs.json", out), JSON.stringify(pairs, null, 1));
const count = o => Object.keys(o).length;
console.log(`To translate: ${count(todo.skills)} skills, ${count(todo.nps)} Noble Phantasms, ${count(todo.servants)} servants, ${count(todo.ces)} CEs, ` +
  `${todo.buffs.length} buff names, ${todo.npTypes.length} Noble Phantasm types.`);
const guesses = [...Object.values(done.skills), ...Object.values(done.nps), ...Object.values(done.servants), ...Object.values(done.ces)].filter(e => e.guess?.length).length
  + Object.keys(done.guesses?.buffs ?? {}).length + Object.keys(done.guesses?.npTypes ?? {}).length;
if (guesses) console.log(`${guesses} guesses to check: npm run guesses.`);
console.log(`Official pairs: ${pairs.details.length} texts, ${pairs.names.length} names, ${count(pairs.npTypes)} types. In .cache/translate/.`);
