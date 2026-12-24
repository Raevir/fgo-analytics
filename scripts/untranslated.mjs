// What has no English yet, for the machine translations (src/data/translations.json): Japan-only
// skills', Noble Phantasms' and CEs' names and texts, servants' names, buff names in the values and
// Noble Phantasm types, where neither NA (official) nor Atlas's community has English, and the file has
// none for the Japanese as it is now (a changed text counts as new).
//
//   npm run untranslated    after a sync that brought Japan-only content
//
// Writes .cache/translate/todo.json (what to translate) and .cache/translate/pairs.json (the
// official JP-EN pairs of texts already released in NA: the glossary and examples the translations
// follow), and prints the counts. The translations are made outside the app: by a sync from the
// desktop app, with the Claude installed on this PC (translate.mjs), or by hand; the app never calls
// a translation service.
// Official English and my corrections (fgo_text_edits) always come before them. A translation
// that is a guess says so in the file ("guess", "note"): `npm run guesses` lists them.
import { mkdir, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { findUntranslated, readTranslations } from "./translations.mjs";

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_SERVICE_ROLE_KEY in modules/fgo/.env (see .env.example).");
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });
const out = new URL("../.cache/translate/", import.meta.url);

const done = await readTranslations();
const { todo, pairs } = await findUntranslated(supabase, done);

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
