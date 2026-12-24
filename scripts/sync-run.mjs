// FGO's sync as a run started from the app (the Updates page's Sync → supabase/functions/fgo-sync →
// the hub's GitLab pipeline, .gitlab-ci.yml): marks the run (fgo_sync_runs) running, runs
// sync-atlas.mjs with its numbers, then marks it done with the sync's summary, or failed with the end
// of its output. The output also goes to the job's log.
//
//   FGO_SYNC_RUN=<run id> FGO_SYNC_ONLY=488,489 node scripts/sync-run.mjs
//
// FGO_SYNC_ONLY empty: everything Atlas changed since the last full sync. Writes with the secret key,
// as the sync does (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY).
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

/** The most of the output kept as the run's summary: its end, where the sync's summary is. */
const SUMMARY_CHARS = 4000;

const run = Number(process.env.FGO_SYNC_RUN);
const only = (process.env.FGO_SYNC_ONLY ?? "").trim();
const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!Number.isInteger(run) || run <= 0 || !url || !key) {
  console.error("Needs FGO_SYNC_RUN (the run's id), SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
if (only && !/^\d+(,\d+)*$/.test(only)) {
  console.error(`FGO_SYNC_ONLY takes servant numbers, e.g. 488,489 (not "${only}").`);
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });
const mark = async fields => {
  const { error } = await supabase.from("fgo_sync_runs").update(fields).eq("id", run);
  if (error) console.error(`Couldn't update run ${run}: ${error.message}`);
};

await mark({ status: "running", started_at: new Date().toISOString() });

let output = "";
const keep = chunk => { output = (output + chunk).slice(-SUMMARY_CHARS * 2); };
const script = fileURLToPath(new URL("./sync-atlas.mjs", import.meta.url));
const code = await new Promise(resolve => {
  const child = spawn(process.execPath, [script, ...(only ? [`only=${only}`] : [])], { stdio: ["ignore", "pipe", "pipe"], env: process.env });
  child.stdout.on("data", chunk => { process.stdout.write(chunk); keep(String(chunk)); });
  child.stderr.on("data", chunk => { process.stderr.write(chunk); keep(String(chunk)); });
  child.on("close", resolve);
  child.on("error", error => { keep(`\n${error.message}`); resolve(1); });
});

await mark({
  status: code === 0 ? "done" : "failed",
  summary: output.trim().slice(-SUMMARY_CHARS) || null,
  finished_at: new Date().toISOString(),
});
process.exit(code ?? 1);
