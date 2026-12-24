// Brings the FGO game data in from Atlas Academy: run it by hand after a game update.
//
//   npm run sync                       what changed since the last sync: new servants, rank-ups,
//                                      English releases, fixes (done at once when Atlas has no new data)
//   npm run sync dry-run               what that would change, nothing written
//   npm run sync only=2,487            just these (numbers from the game's list), compared again
//   npm run sync all                   every servant compared with what's stored, not only those that
//                                      differ between Atlas's versions (after atlas.mjs changes)
//   options: limit=N, skip-images, refresh-images (upload images again even if stored)
//
// Only rows that differ are written. It ends with a summary, and what's worth looking over (texts and
// values that say something else, rank-ups) goes to fgo_sync_changes: the app's Updates page.
//
// Options are written without dashes: PowerShell drops the `--` of `npm run sync -- --only=...`,
// and npm then takes `--only`, `--all` and `--dry-run` as its own settings. (`--only=2,487` still
// works where it gets through, e.g. `node scripts/sync-atlas.mjs --only=2,487`.)
//
// Writes to the hub's Supabase project with the service-role key from modules/fgo/.env
// (.env.example); the project's URL may come from the hub's .env instead (VITE_SUPABASE_URL).
// Tables: rae-hub supabase/migrations/*_fgo*.sql. Mapping: atlas.mjs. Comparing: changes.mjs.
//
// Politely: one Atlas request at a time with a pause between them, a plain User-Agent, and Atlas's
// responses kept in .cache/ (by Atlas's data version, so a re-run fetches nothing new). Many
// servants at once come from Atlas's bulk export files instead of one request each.
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { thumbHashFromRgba } from "@reavir/thumbhash/node";
import { ATLAS_API } from "../src/api/atlas.ts";
import { branchSkillIds, mapCe, mapEffects, mapServant, playable, traitName, triggeredSkillIds } from "./atlas.mjs";
import { compare, describe, KEYS, OF_SERVANT, otherData, reviewable, sketch } from "./changes.mjs";
import { dictionaryFiles, loadDictionaries, NAME_FURIGANA_FIXES, nameFurigana, parseNotation } from "./furigana.mjs";

const API = ATLAS_API;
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

/** Waits (seconds) before asking again when Atlas can't be reached or is busy: it may run unattended. */
const RETRY_AFTER = [5, 30, 120];

async function politeFetch(url, kind, tries = 0) {
  const again = async why => {
    if (tries >= RETRY_AFTER.length) throw new Error(`${why}: ${url}`);
    console.warn(`  ${why}: trying again in ${RETRY_AFTER[tries]} s`);
    await new Promise(resolve => setTimeout(resolve, RETRY_AFTER[tries] * 1000));
    return politeFetch(url, kind, tries + 1);
  };
  const wait = lastRequest[kind] + PAUSE_MS[kind] - Date.now();
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
  lastRequest[kind] = Date.now();
  let response;
  try {
    response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  } catch (error) {
    return again(error.cause?.code ?? error.message);
  }
  if (response.status === 404) return null;
  if (response.status === 429 || response.status >= 500) return again(String(response.status));
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${url}`);
  return response;
}

const cacheRoot = new URL("../.cache/", import.meta.url);

/** JSON from Atlas, kept in .cache/<region>-<data version>/ so it's fetched once per version. */
const cacheFile = (path, region, hash) => new URL(`${region}-${hash}/${path.replace(/[^a-z0-9._-]+/gi, "_")}.json`, cacheRoot);
/** What's kept of a data version, without asking Atlas (which only has the newest); null if it isn't. */
async function cachedJson(path, region, hash) {
  try { return JSON.parse(await readFile(cacheFile(path, region, hash), "utf8")); } catch { return null; }
}
async function atlasJson(path, region, hash) {
  const kept = await cachedJson(path, region, hash);
  if (kept) return kept;
  const response = await politeFetch(`${API}${path}`, "api");
  const data = response ? await response.json() : null;
  const file = cacheFile(path, region, hash);
  await mkdir(new URL(".", file), { recursive: true });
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

/** Which of `paths` the bucket has, each looked up by its name in its folder: for a few images. */
async function storedOf(paths) {
  const have = new Set();
  for (const path of paths) {
    const cut = path.lastIndexOf("/");
    const name = path.slice(cut + 1);
    const { data, error } = await supabase.storage.from(BUCKET).list(path.slice(0, cut), { search: name, limit: 100 });
    if (error) throw error;
    if (data.some(file => file.name === name)) have.add(path);
  }
  return have;
}

/** Each servant's folder, a few at a time: hundreds at once exhaust Storage's connections (429). */
async function storedServantImages(servants) {
  const names = [];
  for (let i = 0; i < servants.length; i += 8) {
    const sets = await Promise.all(servants.slice(i, i + 8).map(s => storedImages(supabase, `servants/${s.id}`)));
    sets.forEach(set => names.push(...set));
  }
  return names;
}

const THUMBHASH_FIELDS = {
  servants: { face_path: "face_thumbhash", portrait_path: "portrait_thumbhash" },
  skills: { icon_path: "icon_thumbhash" },
  ces: { face_path: "face_thumbhash", portrait_path: "portrait_thumbhash" },
};

function keyOf(table, row) {
  return KEYS[table].map(key => row[key]).join("/");
}

/** Keep previews already stored; only rows without one need image work. */
/**
 * A skill's official English, as stored, where none of the servants read now brings it: a sync of
 * only Japan-only servants (a new one, `only=`) that share a skill with NA's never takes its English
 * away. NA doesn't take a skill's English back, so a copy without it says nothing.
 */
function keepStoredEnglish(next, stored) {
  const had = new Map(stored.skills.map(row => [row.id, row]));
  for (const row of next.skills) {
    const old = had.get(row.id);
    if (!old) continue;
    if (!row.detail_en && old.detail_en) row.detail_en = old.detail_en;
    if (row.name_en_source !== "official" && old.name_en_source === "official") {
      row.name_en = old.name_en;
      row.name_en_source = old.name_en_source;
    }
  }
}

function preserveStoredThumbhashes(next, stored) {
  for (const [table, fields] of Object.entries(THUMBHASH_FIELDS)) {
    const had = new Map(stored[table].map(row => [keyOf(table, row), row]));
    for (const row of next[table]) {
      const old = had.get(keyOf(table, row));
      for (const hashField of Object.values(fields)) {
        if (!row[hashField] && old?.[hashField]) row[hashField] = old[hashField];
      }
    }
  }
}

function hashNeeded(next, images) {
  const paths = new Set(images.map(image => image.path));
  const needed = new Set();
  for (const [table, fields] of Object.entries(THUMBHASH_FIELDS)) {
    for (const row of next[table]) {
      for (const [pathField, hashField] of Object.entries(fields)) {
        if (row[pathField] && paths.has(row[pathField]) && !row[hashField]) needed.add(row[pathField]);
      }
    }
  }
  return needed;
}

function setThumbhash(next, path, hash) {
  for (const [table, fields] of Object.entries(THUMBHASH_FIELDS)) {
    for (const row of next[table]) {
      for (const [pathField, hashField] of Object.entries(fields)) {
        if (row[pathField] === path) row[hashField] = hash;
      }
    }
  }
}

function clearImage(next, path) {
  for (const [table, fields] of Object.entries(THUMBHASH_FIELDS)) {
    for (const row of next[table]) {
      for (const [pathField, hashField] of Object.entries(fields)) {
        if (row[pathField] === path) {
          row[pathField] = null;
          row[hashField] = null;
        }
      }
    }
  }
}

// ---- Run ------------------------------------------------------------------------------------------

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error(
    !key
      ? "Set SUPABASE_SERVICE_ROLE_KEY (the project's secret key) in modules/fgo/.env (see .env.example)."
      : "Set SUPABASE_URL in modules/fgo/.env, or VITE_SUPABASE_URL in the hub's .env.",
  );
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });

async function check({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

const info = await (await politeFetch(`${API}/info`, "api")).json();
const jpHash = info.JP.hash;
const naHash = info.NA.hash;
console.log(`Atlas data: JP ${jpHash}, NA ${naHash}${dryRun ? " (dry run: nothing is written)" : ""}`);

// Unless told which, only what Atlas has changed since the last sync that looked at everything.
const lastSync = new Map((await check(await supabase.from("fgo_sync_state").select("region, atlas_hash, synced_at"))).map(r => [r.region, r]));
const upToDate = lastSync.get("JP")?.atlas_hash === jpHash && lastSync.get("NA")?.atlas_hash === naHash;
if (upToDate && !only && !args.all) {
  console.log(`Up to date: Atlas has nothing new since ${lastSync.get("JP").synced_at.slice(0, 16).replace("T", " ")} UTC.`);
  process.exit(0);
}

const BULK = {
  jp: ["/export/JP/nice_servant_lang_en.json", "JP"],
  na: ["/export/NA/nice_servant.json", "NA"],
  jpCe: ["/export/JP/nice_equip_lang_en.json", "JP"],
  naCe: ["/export/NA/nice_equip.json", "NA"],
  traits: ["/export/JP/nice_trait.json", "JP"],
};
const byIdMap = list => new Map(list.map(x => [x.id, x]));

const namedTraits = await atlasJson(BULK.traits[0], "JP", jpHash);
const jpList = playable(await atlasJson("/export/JP/basic_servant_lang_en.json", "JP", jpHash));
const naIds = new Set(playable(await atlasJson("/export/NA/basic_servant.json", "NA", naHash)).map(s => s.id));
const chosen = jpList
  .filter(s => !only || only.has(s.collectionNo))
  .sort((a, b) => a.collectionNo - b.collectionNo)
  .slice(0, limit);

// The servants' full data: bulk files for many, one request each for a few.
let jpById = null;
let naById = null;
let jpCes = null;
let naCes = null;
if (chosen.length > BULK_FROM) {
  console.log("Reading every servant (Atlas's bulk export files: large, downloaded once per data version)…");
  jpById = byIdMap(await atlasJson(BULK.jp[0], "JP", jpHash));
  naById = byIdMap(await atlasJson(BULK.na[0], "NA", naHash));
  jpCes = byIdMap(await atlasJson(BULK.jpCe[0], "JP", jpHash));
  naCes = byIdMap(await atlasJson(BULK.naCe[0], "NA", naHash));
}

/** The servants that aren't the same in the version last synced (kept in .cache/); all of them without it. */
async function changedSince() {
  const jpWas = lastSync.get("JP")?.atlas_hash;
  const naWas = lastSync.get("NA")?.atlas_hash;
  const was = {};
  for (const [name, [path, region]] of Object.entries(BULK)) {
    const hash = region === "JP" ? jpWas : naWas;
    was[name] = hash ? await cachedJson(path, region, hash) : null;
    if (!was[name]) {
      console.log("The last synced version isn't in .cache/: comparing every servant with the database instead.");
      return chosen;
    }
  }
  const [jpOld, naOld, jpCeOld, naCeOld] = [was.jp, was.na, was.jpCe, was.naCe].map(byIdMap);
  const of = (id, jp, na, jpCe, naCe, traits) => {
    const servant = jp.get(id);
    // As below: the NA side only counts for servants playable there.
    return servant ? sketch(servant, na.get(id) ?? null, jpCe.get(servant.bondEquip) ?? null, naCe.get(servant.bondEquip) ?? null, traits) : null;
  };
  return chosen.filter(s => of(s.id, jpById, naById, jpCes, naCes, namedTraits) !== of(s.id, jpOld, naOld, jpCeOld, naCeOld, was.traits));
}
const targets = only || args.all || limit !== Infinity ? chosen : await changedSince();
/** Everything was looked at: the next run can start from this version. */
const full = !only && limit === Infinity;
const saveState = async () => {
  if (!full || dryRun) return;
  const synced_at = new Date().toISOString();
  await check(await supabase.from("fgo_sync_state").upsert([
    { region: "JP", atlas_hash: jpHash, atlas_timestamp: info.JP.timestamp, synced_at },
    { region: "NA", atlas_hash: naHash, atlas_timestamp: info.NA.timestamp, synced_at },
  ]));
  // The next run compares with this version: older ones (over 100 MB each) aren't needed any more.
  const keep = new Set([`JP-${jpHash}`, `NA-${naHash}`]);
  for (const name of await readdir(cacheRoot)) {
    if (/^(JP|NA)-[0-9a-f]+$/.test(name) && !keep.has(name)) await rm(new URL(`${name}/`, cacheRoot), { recursive: true, force: true });
  }
};

console.log(`${jpList.length} servants in JP, ${naIds.size} in NA; ${targets.length} to look at.`);
if (!targets.length) {
  await saveState();
  console.log("None of them changed.");
  process.exit(0);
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
  if (bondCe?.portraitImage) rows.images.push(bondCe.portraitImage);
  rows.effects = mapEffects(jp, jpCe, namedTraits);
  // The traits effects aim at (Dragon, Burn...) need a name too, like the servants' own.
  rows.traits.push(...rows.effects.map(e => ({ id: e.trait_id, key: namedTraits[e.trait_id], name_en: traitName(namedTraits[e.trait_id]) })));
  mapped.push(rows);
  if (mapped.length % 50 === 0) console.log(`  ${mapped.length} / ${targets.length}`);
}

// Everything to write, each row once (skills and traits are shared between servants).
const byId = rows => [...new Map(rows.map(row => [row.id, row])).values()];
/** How much official English a skill's copy has: its English comes from the NA data of the servant it was read with. */
const englishOf = row => (row.name_en_source === "official" ? 2 : 0) + (row.detail_en ? 1 : 0);
/**
 * Skills, each once: of the servants' copies of a shared one (a passive, an append), the one with
 * the most English. A Japan-only servant's copy has none of NA's, though the skill has it.
 */
const skillsById = rows => [...rows.reduce((best, row) => {
  const had = best.get(row.id);
  if (!had || englishOf(row) > englishOf(had)) best.set(row.id, row);
  return best;
}, new Map()).values()];
const servants = mapped.map(m => m.servant);

// Furigana per kanji for the names (furigana.mjs). The dictionaries (about 120 MB, downloaded once into
// .cache/dict/) only for a name that needs them: a name stored as it is now keeps its furigana (but
// with `all`, which works each one out again), and one with my correction (NAME_FURIGANA_FIXES) has it.
const withKanji = servants.filter(s => s.ruby);
const storedNames = withKanji.length && !args.all
  ? new Map((await check(await supabase.from("fgo_servants").select("id, name_jp, ruby, name_furigana").in("id", withKanji.map(s => s.id)))).map(r => [r.id, r]))
  : new Map();
const keptFurigana = servant => {
  const row = storedNames.get(servant.id);
  return row?.name_furigana && row.name_jp === servant.name_jp && row.ruby === servant.ruby ? row.name_furigana : null;
};
/** My correction, where it's still the name (nameFurigana uses it then, without the dictionaries). */
const fixFits = servant => {
  const fix = NAME_FURIGANA_FIXES[servant.collection_no];
  return !!fix && parseNotation(fix).map(p => p[0]).join("") === servant.name_jp;
};
const needDict = withKanji.filter(s => !keptFurigana(s) && !fixFits(s));
const dict = needDict.length ? loadDictionaries(await dictionaryFiles(new URL("dict/", cacheRoot), url => politeFetch(url, "image")), needDict.map(s => s.name_jp)) : null;
const toReview = [];
for (const servant of servants) {
  const kept = servant.ruby ? keptFurigana(servant) : null;
  const split = servant.ruby && !kept ? nameFurigana(servant, dict) : null;
  servant.name_furigana = kept ?? split?.parts ?? null;
  if (split?.review.length) toReview.push(`#${servant.collection_no} ${servant.name_jp}`);
}
if (toReview.length) console.log(`\nFurigana to review (npm run furigana-report): ${toReview.join(", ")}`);
const traits = byId(mapped.flatMap(m => m.traits));
const next = {
  servants,
  skills: skillsById(mapped.flatMap(m => m.skills)),
  ces: byId(mapped.flatMap(m => m.ces)),
  servantSkills: mapped.flatMap(m => m.servantSkills),
  noblePhantasms: mapped.flatMap(m => m.noblePhantasms),
  servantTraits: mapped.flatMap(m => m.servantTraits),
  effects: mapped.flatMap(m => m.effects),
};

// ---- Compared with what's stored -------------------------------------------------------------------

const TABLES = {
  // In the order they're written: what others point at first.
  ces: "fgo_ces",
  servants: "fgo_servants",
  skills: "fgo_skills",
  servantSkills: "fgo_servant_skills",
  noblePhantasms: "fgo_noble_phantasms",
  servantTraits: "fgo_servant_traits",
  effects: "fgo_servant_effects",
};
const STAMPED = new Set(["ces", "servants", "skills", "noblePhantasms"]);

/** A whole table, in pages (Supabase answers at most 1,000 rows a request). */
async function readAll(table, keys) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    let query = supabase.from(table).select("*");
    for (const k of keys) query = query.order(k);
    const page = await check(await query.range(from, from + 999));
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}
/** A table's rows whose `column` is one of `ids`, in groups (the ids go in the address, kept short). */
async function readWhere(table, keys, column, ids) {
  const rows = [];
  const list = [...new Set(ids)];
  for (let i = 0; i < list.length; i += 150) {
    for (let from = 0; ; from += 1000) {
      let query = supabase.from(table).select("*").in(column, list.slice(i, i + 150));
      for (const k of keys) query = query.order(k);
      const page = await check(await query.range(from, from + 999));
      rows.push(...page);
      if (page.length < 1000) break;
    }
  }
  return rows;
}

// What's stored to compare with (compare() needs at least the rows of the servants looked at): for a
// few servants (as `only=`), only theirs, their skills and CEs, and for each skill that changed two of
// the servants that have it (whether it's one servant's or shared, for the Updates page: an append
// skill is every servant's, thousands of links). For many, whole tables (4.7 MB of JSON in December
// 2026), fewer requests than so many ids.
const few = servants.length <= BULK_FROM;
const stored = {};
if (few) {
  const servantIds = next.servants.map(row => row.id);
  const where = (name, column, ids) => readWhere(TABLES[name], KEYS[name], column, ids);
  stored.ces = await where("ces", "id", next.ces.map(row => row.id));
  stored.servants = await where("servants", "id", servantIds);
  stored.skills = await where("skills", "id", next.skills.map(row => row.id));
  stored.servantSkills = await where("servantSkills", "servant_id", servantIds);
  for (const name of ["noblePhantasms", "servantTraits", "effects"]) stored[name] = await where(name, "servant_id", servantIds);
  // Other servants' links: only read to see who has a skill (rows of servants not looked at are
  // neither written nor deleted).
  const mine = new Set(servantIds);
  for (const { id } of compare(stored, next).write.skills) {
    const others = await check(await supabase.from(TABLES.servantSkills).select("servant_id, kind, skill_id, slot")
      .eq("skill_id", id).not("servant_id", "in", `(${servantIds.join(",")})`).order("servant_id").limit(2));
    stored.servantSkills.push(...others.filter(row => !mine.has(row.servant_id)));
  }
} else {
  for (const [name, table] of Object.entries(TABLES)) stored[name] = await readAll(table, KEYS[name]);
}

keepStoredEnglish(next, stored);
preserveStoredThumbhashes(next, stored);

/** What would be written, and which servants it changes. ThumbHashes aren't reviewed changes. */
function compareAll() {
  const diff = compare(stored, next);
  const changes = reviewable(stored, next, diff.write);
  const other = otherData(diff, changes);
  const touched = new Set([...changes.map(c => c.servant_id).filter(Boolean), ...other.keys(), ...diff.write.servants.map(s => s.id)]);
  return { diff, changes, other, touched };
}
// The servants that change are known before any image work: the hashes kept above are the stored
// ones. What's written is compared again after it (new ThumbHashes, emptied paths).
const before = compareAll();
const { changes, other, touched } = before;
let { diff } = before;
const failed = new Set();

if (!dryRun && !args["skip-images"]) {
  // Images first, so rows never point at a file that isn't there. Uploaded: the changed servants'
  // (all with --all or --refresh-images), when the bucket lacks them. Every image without a
  // ThumbHash yet is read from Atlas for one, the unchanged servants' too (once: it's kept after).
  const withImages = args.all || args["refresh-images"] ? mapped : mapped.filter(m => touched.has(m.servant.id));
  const unique = list => [...new Map(list.flatMap(m => m.images).map(image => [image.path, image])).values()];
  const uploadable = unique(withImages);
  const missingHashes = hashNeeded(next, unique(mapped));
  const { default: sharp } = await import("sharp");
  const have = args["refresh-images"] ? new Set()
    // A few servants: each of their images looked up by name, not the whole skills and CEs folders.
    : few ? await storedOf(uploadable.map(image => image.path))
    : new Set([
      ...await storedImages(supabase, "skills"),
      ...await storedImages(supabase, "ces"),
      ...await storedServantImages(withImages.map(m => m.servant)),
    ]);
  const uploadNeeded = new Set(uploadable.filter(image => !have.has(image.path)).map(image => image.path));
  const toProcess = unique(mapped).filter(image => uploadNeeded.has(image.path) || missingHashes.has(image.path));
  console.log(`\nImages: ${uploadable.length - uploadNeeded.size} stored already, ${uploadNeeded.size} to upload, ${missingHashes.size} ThumbHashes to create.`);
  for (const [i, image] of toProcess.entries()) {
    try {
      const response = await politeFetch(image.url, "image");
      if (!response) throw new Error("not found");
      const source = sharp(Buffer.from(await response.arrayBuffer()));
      if (uploadNeeded.has(image.path)) {
        const webp = await SHRINK[image.kind](source.clone()).toBuffer();
        await check(await supabase.storage.from(BUCKET).upload(image.path, webp, {
          contentType: "image/webp",
          cacheControl: "604800",
          upsert: !!args["refresh-images"],
        }));
      }
      const { data, info } = await source
        .resize(100, 100, { fit: "inside", withoutEnlargement: true })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      setThumbhash(next, image.path, thumbHashFromRgba(info.width, info.height, data));
      if ((i + 1) % 25 === 0) console.log(`  ${i + 1} / ${toProcess.length}`);
    } catch (error) {
      // Only a file the bucket doesn't have leaves its path empty; one it has keeps it, without a
      // ThumbHash until a later sync makes one.
      if (uploadNeeded.has(image.path)) {
        failed.add(image.path);
        clearImage(next, image.path);
      }
      console.warn(`  ${image.path}: ${error.message}`);
    }
  }
  ({ diff } = compareAll());
}

/** What changed, servant by servant. */
function summary() {
  const name = id => { const s = servants.find(x => x.id === id); return `#${s.collection_no} ${s.name_en ?? s.name_jp}`; };
  const lines = [];
  for (const id of servants.map(s => s.id).filter(id => touched.has(id))) {
    const own = changes.filter(c => c.servant_id === id).map(describe);
    if (other.has(id)) own.push(`other data: ${[...other.get(id)].join(", ")}`);
    if (own.length) lines.push(name(id), ...own.map(line => `    ${line}`));
  }
  const shared = changes.filter(c => c.servant_id === null);
  if (shared.length) lines.push("Shared by several servants", ...shared.map(c => `    ${describe(c)}`));
  const added = changes.filter(c => c.kind === "servant" && c.what === "new").length;
  const total = `${added} new servant${added === 1 ? "" : "s"}, ${touched.size - added} changed, ${servants.length - touched.size} the same${servants.length < jpList.length ? ` (of ${servants.length} looked at)` : ""}.`;
  return [...lines, "", total].join("\n");
}
const writes = Object.values(diff.write).concat(Object.values(diff.remove)).reduce((n, rows) => n + rows.length, 0);

if (dryRun) {
  console.log(`\n${summary()}\nWould write ${writes} rows. Nothing was written (dry run).`);
  process.exit(0);
}

const now = new Date().toISOString();
const inBatches = async (rows, write) => {
  for (let i = 0; i < rows.length; i += 500) await check(await write(rows.slice(i, i + 500)));
};

// What to look over, before anything is overwritten: a run that stops halfway still has it.
if (changes.length) {
  const { error } = await supabase.from("fgo_sync_changes").upsert(changes, { onConflict: "key", ignoreDuplicates: true });
  if (error?.code === "42P01" || error?.code === "PGRST205") {
    console.error("The table for the app's Updates page isn't there yet: in the hub's folder, `npx supabase db push --remote`. Nothing was written.");
    process.exit(1);
  }
  if (error) throw new Error(error.message);
}

// Traits keep a name once given (it may have been changed by hand); of the rest, only what differs is
// written over what's there, and only then are the rows Atlas no longer has deleted.
await inBatches(traits, batch => supabase.from("fgo_traits").upsert(batch, { onConflict: "id", ignoreDuplicates: true }));
for (const [name, table] of Object.entries(TABLES)) {
  const rows = STAMPED.has(name) ? diff.write[name].map(row => ({ ...row, synced_at: now })) : diff.write[name];
  await inBatches(rows, batch => supabase.from(table).upsert(batch, { onConflict: KEYS[name].join() }));
}
for (const name of OF_SERVANT) {
  for (const row of diff.remove[name]) {
    await check(await supabase.from(TABLES[name]).delete().match(Object.fromEntries(KEYS[name].map(k => [k, row[k]]))));
  }
}
await saveState();

console.log(`\n${summary()}\n${writes} rows written${changes.length ? `; ${changes.length} to look over on the app's Updates page` : ""}.`);
if (failed.size) console.warn(`${failed.size} images failed: run \`npm run sync all\` to try them again.`);
