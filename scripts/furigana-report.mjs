// The furigana of every servant's name, as the sync splits them, for checking by eye: a page with
// the names to review first (kanji the dictionaries couldn't read on their own, or two equally good
// splits), then my corrections, then the rest. Each name links to Jisho for its kanji.
//
//   npm run furigana-report      writes .cache/furigana-report.html (open it in a browser)
//
// A wrong split is corrected in NAME_FURIGANA_FIXES (furigana.mjs): copy its line from the page,
// move the readings, and sync it again (npm run sync only=<number>).
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { dictionaryFiles, loadDictionaries, nameFurigana, notation } from "./furigana.mjs";

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_SERVICE_ROLE_KEY in modules/fgo/.env (see .env.example).");
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await supabase.from("fgo_servants").select("collection_no, name_jp, name_en, ruby").not("ruby", "is", null).order("collection_no");
if (error) throw error;

const cache = new URL("../.cache/", import.meta.url);
const download = link => fetch(link, { headers: { "User-Agent": "rae-hub-sync (personal FGO tracker)" } }).then(r => (r.ok ? r : null));
const dict = loadDictionaries(await dictionaryFiles(new URL("dict/", cache), download), data.map(s => s.name_jp));

const escape = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ruby = parts => parts.map(([text, reading]) => (reading ? `<ruby>${escape(text)}<rt>${escape(reading)}</rt></ruby>` : escape(text))).join("");
const rows = data.map(s => ({ s, split: nameFurigana(s, dict) }));
const row = ({ s, split }) => `
  <tr>
    <td class="no">#${s.collection_no}</td>
    <td><div class="name" lang="ja">${split ? ruby(split.parts) : escape(s.name_jp)}</div><div class="en">${escape(s.name_en ?? "")}</div></td>
    <td><code>${escape(split ? notation(split.parts) : "")}</code><div class="ruby">${escape(s.ruby)}</div></td>
    <td>${(split?.review ?? []).map(r => `<a href="https://jisho.org/search/${encodeURIComponent(r.text)}">${escape(r.text)}</a> <span class="why">${r.why === "group" ? "kept together" : "two equal splits"}</span>`).join("<br>")}
      <a class="all" href="https://jisho.org/search/${encodeURIComponent(s.name_jp)}%20%23kanji">kanji</a></td>
  </tr>`;
const section = (title, list) => list.length ? `<h2>${title} <span>${list.length}</span></h2><table>${list.map(row).join("")}</table>` : "";
const review = rows.filter(r => r.split?.review.length);
const fixed = rows.filter(r => r.split?.fixed);
const rest = rows.filter(r => !r.split?.review.length && !r.split?.fixed);

const file = new URL("furigana-report.html", cache);
await writeFile(file, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Furigana of servant names</title>
<style>
  body { margin: 0 auto; max-width: 70rem; padding: 1.5rem; background: #020618; color: #e5e7eb; font: 16px/1.5 system-ui, sans-serif; }
  h1 { font-size: 1.5rem; } h2 { margin-top: 2.5rem; font-size: 1.1rem; text-transform: uppercase; letter-spacing: .05em; color: #9ca3af; } h2 span { color: #6b7280; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: .6rem .75rem; border-top: 1px solid #1f2937; vertical-align: middle; }
  .no { color: #6b7280; font-variant-numeric: tabular-nums; width: 4rem; }
  .name { font-size: 1.75rem; line-height: 2.4; } rt { font-size: .55em; color: #d1d5db; }
  .en, .ruby, .why { color: #9ca3af; font-size: .875rem; } code { color: #fcd34d; font-size: .95rem; }
  a { color: #7dd3fc; } .all { color: #6b7280; margin-left: .5rem; }
</style></head><body>
<h1>Furigana of servant names</h1>
${section("To review", review)}${section("Corrected", fixed)}${section("The rest", rest)}
</body></html>
`);
console.log(`${rows.length} names, ${review.length} to review: ${fileURLToPath(file)}`);
