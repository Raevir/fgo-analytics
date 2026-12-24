// What has no English yet, and the official pairs to follow (untranslated.mjs lists it, translate.mjs
// translates it): Japan-only skills', Noble Phantasms' and CEs' names and texts, servants' names, buff
// names in the values and Noble Phantasm types, where neither NA (official) nor Atlas's community has
// English, and src/data/translations.json has none for the Japanese as it is now (a changed text
// counts as new).
import { readFile, writeFile } from "node:fs/promises";

export const TRANSLATIONS_FILE = new URL("../src/data/translations.json", import.meta.url);
const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff]/;

/** The file as it is. */
export const readTranslations = async () => JSON.parse(await readFile(TRANSLATIONS_FILE, "utf8"));
/** The file written back, as it's kept (one space indents, a new line at the end). */
export const writeTranslations = t => writeFile(TRANSLATIONS_FILE, JSON.stringify(t, null, 1) + "\n");

async function rows(supabase, table, columns) {
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(columns).order("id").range(from, from + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) return all;
  }
}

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

/**
 * What to translate (`todo`: { skills, nps, servants, ces } by id, each its Japanese fields; buffs and
 * npTypes, lists of Japanese) and the official pairs (`pairs`: details and names as [jp, en], npTypes
 * by Japanese), from the database and `done` (the translations file).
 */
export async function findUntranslated(supabase, done) {
  const skills = await rows(supabase, "fgo_skills", "id, name_jp, name_en, detail_jp, detail_en, effect_values");
  const nps = await rows(supabase, "fgo_noble_phantasms", "id, servant_id, name_jp, name_en, type_jp, type_en, detail_jp, detail_en, effect_values");
  const servants = await rows(supabase, "fgo_servants", "id, collection_no, name_jp, name_en");
  const ces = await rows(supabase, "fgo_ces", "id, collection_no, name_jp, name_en, detail_jp, detail_en");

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
  return { todo, pairs };
}

/** How many there are to translate. */
export const todoCount = todo =>
  Object.keys(todo.skills).length + Object.keys(todo.nps).length + Object.keys(todo.servants).length + Object.keys(todo.ces).length + todo.buffs.length + todo.npTypes.length;
