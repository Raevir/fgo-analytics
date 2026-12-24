// FGO's sync as the desktop app runs it, from the Updates page's Sync (src-tauri, `fgo_sync`): on
// this PC, in this folder. It records the run (fgo_sync_runs), so the page shows it on any device,
// runs sync-atlas.mjs for its numbers, then translates what it brought that's Japan-only with the
// Claude installed here (translate.mjs), makes its texts' furigana (furigana-texts.mjs), and commits
// those (src/data) here, not pushed: the page's Push does that. The output also goes to
// .cache/sync-run.log (the desktop app writes it there).
//
//   npm run sync-run -- only=488,489      (no numbers: everything Atlas changed)
//
// Writes with the secret key, as the sync does (modules/fgo/.env).
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { translateNew } from "./translate.mjs";

/** The most of the output kept as the run's summary: its end, where the summaries are. */
const SUMMARY_CHARS = 4000;
/** What the translation step writes: committed after it. */
const DATA = ["src/data/translations.json", "src/data/furigana-words.json"];

const only = (process.argv.find(a => a.startsWith("only="))?.slice(5) ?? process.env.FGO_SYNC_ONLY ?? "").trim();
const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Needs SUPABASE_URL (or the hub's VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY (modules/fgo/.env).");
  process.exit(1);
}
if (only && !/^\d+(,\d+)*$/.test(only)) {
  console.error(`Servant numbers only, e.g. only=488,489 (not "${only}").`);
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });
const here = fileURLToPath(new URL("..", import.meta.url));
const git = (...args) => spawnSync("git", args, { cwd: here, encoding: "utf8" });

let output = "";
const say = text => { process.stdout.write(`${text}\n`); output = (output + `${text}\n`).slice(-SUMMARY_CHARS * 2); };
const summary = () => output.trim().slice(-SUMMARY_CHARS) || null;

const { data: run, error } = await supabase.from("fgo_sync_runs")
  .insert({ numbers: only ? only.split(",").map(Number) : null, status: "running", started_at: new Date().toISOString() })
  .select("id").single();
if (error) { console.error(`Couldn't record the run: ${error.message}`); process.exit(1); }
const mark = async fields => {
  const { error } = await supabase.from("fgo_sync_runs").update(fields).eq("id", run.id);
  if (error) console.error(`Couldn't update run ${run.id}: ${error.message}`);
};
const finish = async (status, code) => {
  await mark({ status, summary: summary(), finished_at: new Date().toISOString() });
  process.exit(code);
};

// 1. The sync.
const script = fileURLToPath(new URL("./sync-atlas.mjs", import.meta.url));
const code = await new Promise(resolve => {
  const child = spawn(process.execPath, [script, ...(only ? [`only=${only}`] : [])], { cwd: here, stdio: ["ignore", "pipe", "pipe"], env: process.env });
  const keep = chunk => { process.stdout.write(chunk); output = (output + chunk).slice(-SUMMARY_CHARS * 2); };
  child.stdout.on("data", keep);
  child.stderr.on("data", keep);
  child.on("close", resolve);
  child.on("error", e => { say(e.message); resolve(1); });
});
if (code !== 0) await finish("failed", code ?? 1);

// 2. The machine English for what's new and Japan-only, and its texts' furigana. A failure here
// leaves the sync done: what isn't translated shows in Japanese until it is.
const dataWasClean = git("status", "--porcelain", "--", ...DATA).stdout.trim() === "";
let translated = 0;
try {
  await mark({ summary: `${summary() ?? ""}\nTranslating…` });
  const result = await translateNew(supabase, { log: say });
  translated = result.added;
  say(result.added ? `Translated ${result.added}${result.guesses ? `, ${result.guesses} guesses (npm run guesses)` : ""}.` : "Nothing new to translate.");
  if (result.failed.length) say(`Not translated: ${result.failed.join("; ")}`);
} catch (e) {
  say(`The translation failed: ${e.message}`);
}
if (translated) {
  const furigana = spawnSync(process.execPath, [fileURLToPath(new URL("./furigana-texts.mjs", import.meta.url))], { cwd: here, env: process.env, encoding: "utf8" });
  say(furigana.status === 0 ? "Furigana made for the new texts." : `The furigana failed: ${(furigana.stderr || furigana.stdout).trim().split("\n").at(-1)}`);
}

// 3. Committed here (not pushed), unless src/data had changes of mine before, or this isn't main.
if (git("status", "--porcelain", "--", ...DATA).stdout.trim()) {
  const branch = git("branch", "--show-current").stdout.trim();
  if (!dataWasClean) say("Not committed: src/data had changes from before the run.");
  else if (branch !== "main") say(`Not committed: modules/fgo is on ${branch || "no branch"}, not main.`);
  else {
    git("add", "--", ...DATA);
    const message = `chore(i18n): the machine English the sync brought${only ? ` (No. ${only.split(",").join(", ")})` : ""}`;
    const commit = git("commit", "-m", message, "--", ...DATA);
    say(commit.status === 0 ? "Committed, not pushed." : `Not committed: ${commit.stderr.trim().split("\n").at(-1)}`);
  }
}
await finish("done", 0);
