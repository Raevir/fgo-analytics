// Brings the FGO game data in from Atlas Academy: run it by hand when the game adds servants.
//
//   npm run sync dry-run               what would change, nothing written (needs no keys)
//   npm run sync                       servants new since the last sync, and ones now released in NA
//   npm run sync only=2,487            just these (numbers from the game's list), fetched again
//   npm run sync all                   every servant again (after an update changed old ones)
//   options: limit=N, skip-images, refresh-images (upload images again even if stored)
//
// Options are written without dashes: PowerShell drops the `--` of `npm run sync -- --only=...`,
// and npm then takes `--only`, `--all` and `--dry-run` as its own settings. (`--only=2,487` still
// works where it gets through, e.g. `node scripts/sync-atlas.mjs --only=2,487`.)
//
// Writes to the hub's Supabase project with the service-role key from modules/fgo/.env
// (.env.example); the project's URL may come from the hub's .env instead (VITE_SUPABASE_URL).
// Tables: rae-hub supabase/migrations/*_fgo.sql. Mapping: atlas.mjs.
//
// Politely: one Atlas request at a time with a pause between them, a plain User-Agent, and Atlas's
// responses kept in .cache/ (by Atlas's data version, so a re-run fetches nothing new). Many
// servants at once come from Atlas's bulk export files instead of one request each.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { branchSkillIds, mapCe, mapEffects, mapServant, playable, traitName, triggeredSkillIds } from "./atlas.mjs";
import { dictionaryFiles, loadDictionaries, nameFurigana } from "./furigana.mjs";

const API = "https://api.atlasacademy.io";
const USER_AGENT = "rae-hub-sync (personal FGO tracker)";
const BUCKET = "fgo-art";
/** Above this many servants, the bulk export files are fewer and smaller requests than one each. */
const BULK_FROM = 40;
const PAUSE_MS = { api: 1000, image: 250 };

const OPTIONS = ["dry-run", "only", "all", "limit", "skip-images", "refresh-images"];

// `only=2,487`, `--only=2,487` or, as PowerShell passes a list, `only=2 487`.
const args = Object.fromEntries(process.argv.slice(2).map(arg => {
  const [key, ...value] = arg.replace(/^--?/, "").split("=");
  if (!OPTIONS.includes(key)) {
    console.error(`Unknown option "${arg}". Options: ${OPTIONS.join(", ")} (see the top of scripts/sync-atlas.mjs).`);
    process.exit(1);
  }
  return [key, value.length ? value.join("=") : true];
}));
const dryRun = !!args["dry-run"];
const only = typeof args.only === "string"
  ? new Set(args.only.split(/[\s,]+/).filter(Boolean).map(Number))
  : null;
const limit = args.limit ? Number(args.limit) : Infinity;
if (only && [...only].some(Number.isNaN)) {
  console.error(`"only" takes numbers from the game's servant list, e.g. only=2,487.`);
  process.exit(1);
}

// ---- Atlas, politely ------------------------------------------------------------------------------

const lastRequest = { api: 0, image: 0 };

async function politeFetch(url, kind) {
  const wait = lastRequest[kind] + PAUSE_MS[kind] - Date.now();
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
  lastRequest[kind] = Date.now();
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${url}`);
  return response;
}

const cacheRoot = new URL("../.cache/", import.meta.url);

/** JSON from Atlas, kept in .cache/<region>-<data version>/ so it's fetched once per version. */
async function atlasJson(path, region, hash) {
  const dir = new URL(`${region}-${hash}/`, cacheRoot);
  const file = new URL(path.replace(/[^a-z0-9._-]+/gi, "_") + ".json", dir);
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch { /* not kept yet */ }
  const response = await politeFetch(`${API}${path}`, "api");
  const data = response ? await response.json() : null;
  await mkdir(dir, { recursive: true });
  await writeFile(file, JSON.stringify(data));
  return data;
}

// ---- Images ---------------------------------------------------------------------------------------

/** Sizes kept: faces and icons small enough for a list of hundreds; portraits as the game has them (512 × 724). */
const SHRINK = {
  face: sharp => sharp.resize(128, 128, { fit: "cover" }).webp({ quality: 82 }),
  portrait: sharp => sharp.webp({ quality: 86 }),
  skill: sharp => sharp.resize(96, 96, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 85 }),
};

async function storedImages(supabase, folder) {
  const names = new Set();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(BUCKET).list(folder, { limit: 1000, offset });
    if (error) throw error;
    data.forEach(file => names.add(`${folder}/${file.name}`));
    if (data.length < 1000) return names;
  }
}

/** Each servant's folder, a few at a time: hundreds at once exhaust Storage's connections (429). */
async function storedServantImages() {
  const names = [];
  for (let i = 0; i < servants.length; i += 8) {
    const sets = await Promise.all(servants.slice(i, i + 8).map(s => storedImages(supabase, `servants/${s.id}`)));
    sets.forEach(set => names.push(...set));
  }
  return names;
}

// ---- Run ------------------------------------------------------------------------------------------

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!dryRun && (!url || !key)) {
  console.error(
    !key
      ? "Set SUPABASE_SERVICE_ROLE_KEY (the project's secret key) in modules/fgo/.env (see .env.example), or use dry-run."
      : "Set SUPABASE_URL in modules/fgo/.env, or VITE_SUPABASE_URL in the hub's .env.",
  );
  process.exit(1);
}
const supabase = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;

async function check({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

const info = await (await politeFetch(`${API}/info`, "api")).json();
const jpHash = info.JP.hash;
const naHash = info.NA.hash;
console.log(`Atlas data: JP ${jpHash}, NA ${naHash}${dryRun ? " (dry run: nothing is written)" : ""}`);

const namedTraits = await atlasJson("/export/JP/nice_trait.json", "JP", jpHash);
const jpList = playable(await atlasJson("/export/JP/basic_servant_lang_en.json", "JP", jpHash));
const naIds = new Set(playable(await atlasJson("/export/NA/basic_servant.json", "NA", naHash)).map(s => s.id));

const known = new Map(
  supabase ? (await check(await supabase.from("fgo_servants").select("id, na_released"))).map(s => [s.id, s]) : [],
);

const targets = jpList
  .filter(s => {
    if (only) return only.has(s.collectionNo);
    if (args.all) return true;
    const stored = known.get(s.id);
    return !stored || (naIds.has(s.id) && !stored.na_released);
  })
  .sort((a, b) => a.collectionNo - b.collectionNo)
  .slice(0, limit);

console.log(`${jpList.length} servants in JP, ${naIds.size} in NA, ${known.size} stored; syncing ${targets.length}.`);
if (!targets.length) process.exit(0);

// The servants' full data: bulk files for many, one request each for a few.
let jpById = null;
let naById = null;
let jpCes = null;
let naCes = null;
if (targets.length > BULK_FROM) {
  console.log("Many servants: using Atlas's bulk export files (large, downloaded once per data version).");
  jpById = new Map((await atlasJson("/export/JP/nice_servant_lang_en.json", "JP", jpHash)).map(s => [s.id, s]));
  naById = new Map((await atlasJson("/export/NA/nice_servant.json", "NA", naHash)).map(s => [s.id, s]));
  jpCes = new Map((await atlasJson("/export/JP/nice_equip_lang_en.json", "JP", jpHash)).map(e => [e.id, e]));
  naCes = new Map((await atlasJson("/export/NA/nice_equip.json", "NA", naHash)).map(e => [e.id, e]));
}

/** A servant's bond CE, JP (with community English) and NA (null when not released there). */
async function bondCeOf(jp, inNa) {
  if (!jp.bondEquip) return { jpCe: null, naCe: null };
  const jpCe = jpCes ? jpCes.get(jp.bondEquip) ?? null : await atlasJson(`/nice/JP/equip/${jp.bondEquip}?lang=en`, "JP", jpHash);
  const naCe = !inNa ? null : naCes ? naCes.get(jp.bondEquip) ?? null : await atlasJson(`/nice/NA/equip/${jp.bondEquip}`, "NA", naHash);
  return { jpCe, naCe };
}

/**
 * The skills a servant's skills and Noble Phantasms trigger (NP on each Buster attack…), the ones a
 * pick-an-ally skill branches into, and the Noble Phantasms counters run ("np/<id>"), by id, for
 * their values; and the ones those lead to, a few levels deep. Fetched once each (kept in .cache/).
 */
const triggeredSkills = new Map();
async function triggeredBy(jp) {
  // Noble Phantasms too: theirs read the same way.
  const skills = [...(jp.skills ?? []), ...(jp.classPassive ?? []), ...(jp.appendPassive ?? []).map(a => a.skill), ...(jp.noblePhantasms ?? [])];
  let ids = skills.flatMap(s => [...triggeredSkillIds(s.functions), ...branchSkillIds(s)]);
  const found = {};
  for (let depth = 0; depth < 3 && ids.length; depth++) {
    const next = [];
    for (const id of new Set(ids)) {
      if (found[id]) continue;
      const path = String(id).startsWith("np/") ? `/nice/JP/NP/${String(id).slice(3)}?lang=en` : `/nice/JP/skill/${id}?lang=en`;
      if (!triggeredSkills.has(id)) triggeredSkills.set(id, await atlasJson(path, "JP", jpHash));
      const skill = triggeredSkills.get(id);
      if (!skill) continue;
      found[id] = skill;
      next.push(...triggeredSkillIds(skill.functions), ...branchSkillIds(skill));
    }
    ids = next;
  }
  return found;
}

const mapped = [];
for (const basic of targets) {
  const jp = jpById ? jpById.get(basic.id) : await atlasJson(`/nice/JP/servant/${basic.id}?lang=en`, "JP", jpHash);
  if (!jp) { console.warn(`  #${basic.collectionNo}: no data in JP, skipped`); continue; }
  const na = !naIds.has(basic.id) ? null
    : naById ? naById.get(basic.id) ?? null
    : await atlasJson(`/nice/NA/servant/${basic.id}`, "NA", naHash);
  const rows = mapServant(jp, na, namedTraits, await triggeredBy(jp));
  const { jpCe, naCe } = await bondCeOf(jp, !!na);
  const bondCe = jpCe ? mapCe(jpCe, naCe) : null;
  rows.servant.bond_ce_id = bondCe?.ce.id ?? null;
  rows.ces = bondCe ? [bondCe.ce] : [];
  if (bondCe?.image) rows.images.push(bondCe.image);
  rows.effects = mapEffects(jp, jpCe, namedTraits);
  // The traits effects aim at (Dragon, Burn...) need a name too, like the servants' own.
  rows.traits.push(...rows.effects.map(e => ({ id: e.trait_id, key: namedTraits[e.trait_id], name_en: traitName(namedTraits[e.trait_id]) })));
  mapped.push(rows);
  const name = rows.servant.name_en ?? rows.servant.name_jp;
  console.log(`  #${rows.servant.collection_no} ${name}${na ? "" : " (JP only)"}: ${rows.skills.length} skills, ${rows.noblePhantasms.length} NPs, ${rows.servantTraits.length} traits, ${rows.effects.length} effects`);
}

// Everything to write, each row once (skills and traits are shared between servants).
const byId = rows => [...new Map(rows.map(row => [row.id, row])).values()];
const servants = mapped.map(m => m.servant);

// Furigana per kanji for the names (furigana.mjs; the dictionaries are downloaded once, into .cache/dict/).
const withKanji = servants.filter(s => s.ruby);
const dict = withKanji.length ? loadDictionaries(await dictionaryFiles(new URL("dict/", cacheRoot), url => politeFetch(url, "image")), withKanji.map(s => s.name_jp)) : null;
const toReview = [];
for (const servant of servants) {
  const split = servant.ruby ? nameFurigana(servant, dict) : null;
  servant.name_furigana = split?.parts ?? null;
  if (split?.review.length) toReview.push(`#${servant.collection_no} ${servant.name_jp}`);
}
if (toReview.length) console.log(`\nFurigana to review (npm run furigana-report): ${toReview.join(", ")}`);
const skills = byId(mapped.flatMap(m => m.skills));
const traits = byId(mapped.flatMap(m => m.traits));
const ces = byId(mapped.flatMap(m => m.ces));
const effectCount = mapped.reduce((n, m) => n + m.effects.length, 0);
const images = [...new Map(mapped.flatMap(m => m.images).map(image => [image.path, image])).values()];

if (dryRun) {
  console.log(`\nWould write ${servants.length} servants, ${skills.length} skills, ${traits.length} traits, ${ces.length} bond CEs, ${effectCount} effects, and check ${images.length} images.`);
  process.exit(0);
}

// Images first, so rows never point at a file that isn't there: a failed one leaves its path empty.
if (!args["skip-images"]) {
  const { default: sharp } = await import("sharp");
  const stored = args["refresh-images"] ? new Set() : new Set([
    ...await storedImages(supabase, "skills"),
    ...await storedImages(supabase, "ces"),
    ...await storedServantImages(),
  ]);
  const missing = images.filter(image => !stored.has(image.path));
  console.log(`\nImages: ${images.length - missing.length} stored already, ${missing.length} to upload.`);
  const failed = new Set();
  for (const [i, image] of missing.entries()) {
    try {
      const response = await politeFetch(image.url, "image");
      if (!response) throw new Error("not found");
      const webp = await SHRINK[image.kind](sharp(Buffer.from(await response.arrayBuffer()))).toBuffer();
      await check(await supabase.storage.from(BUCKET).upload(image.path, webp, {
        contentType: "image/webp",
        cacheControl: "604800",
        upsert: !!args["refresh-images"],
      }));
      if ((i + 1) % 25 === 0) console.log(`  ${i + 1} / ${missing.length}`);
    } catch (error) {
      failed.add(image.path);
      console.warn(`  ${image.path}: ${error.message}`);
    }
  }
  for (const servant of servants) {
    if (failed.has(servant.face_path)) servant.face_path = null;
    if (failed.has(servant.portrait_path)) servant.portrait_path = null;
  }
  for (const skill of skills) if (failed.has(skill.icon_path)) skill.icon_path = null;
  for (const ce of ces) if (failed.has(ce.face_path)) ce.face_path = null;
}

const ids = servants.map(s => s.id);
const now = new Date().toISOString();
const stamped = rows => rows.map(row => ({ ...row, synced_at: now }));
const inBatches = async (rows, write) => {
  for (let i = 0; i < rows.length; i += 500) await check(await write(rows.slice(i, i + 500)));
};

// Traits keep a name once given (it may have been changed by hand); the rest is replaced.
await inBatches(traits, batch => supabase.from("fgo_traits").upsert(batch, { onConflict: "id", ignoreDuplicates: true }));
// Bond CEs before the servants that point at them.
await inBatches(stamped(ces), batch => supabase.from("fgo_ces").upsert(batch, { onConflict: "id" }));
await inBatches(stamped(servants), batch => supabase.from("fgo_servants").upsert(batch, { onConflict: "id" }));
await inBatches(stamped(skills), batch => supabase.from("fgo_skills").upsert(batch, { onConflict: "id" }));

// A servant's skills, NPs and traits: replaced as a whole, so ones Atlas dropped don't linger.
for (const [table, rows] of [
  ["fgo_servant_skills", mapped.flatMap(m => m.servantSkills)],
  ["fgo_noble_phantasms", stamped(mapped.flatMap(m => m.noblePhantasms))],
  ["fgo_servant_traits", mapped.flatMap(m => m.servantTraits)],
  ["fgo_servant_effects", mapped.flatMap(m => m.effects)],
]) {
  for (let i = 0; i < ids.length; i += 200) {
    await check(await supabase.from(table).delete().in("servant_id", ids.slice(i, i + 200)));
  }
  await inBatches(rows, batch => supabase.from(table).insert(batch));
}

await check(await supabase.from("fgo_sync_state").upsert([
  { region: "JP", atlas_hash: jpHash, atlas_timestamp: info.JP.timestamp, synced_at: now },
  { region: "NA", atlas_hash: naHash, atlas_timestamp: info.NA.timestamp, synced_at: now },
]));

console.log(`\nDone: ${servants.length} servants, ${skills.length} skills, ${traits.length} traits, ${ces.length} bond CEs, ${effectCount} effects.`);
