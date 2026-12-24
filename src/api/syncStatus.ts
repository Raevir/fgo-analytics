// The sync's state and Atlas's now, for the Updates page's status (updates/SyncStatus.tsx): which Atlas
// data version each region was last synced at (fgo_sync_state, written by scripts/sync-atlas.mjs after
// a run that looked at every servant), and the version and servant lists Atlas has now (about 100 kB).
import type { SupabaseClient } from "@supabase/supabase-js";
import { track } from "@reavir/ui";
import { ATLAS_API, playable, type BasicServant } from "./atlas";
import { isMissingTable } from "./catalog";

export type Region = "JP" | "NA";

export interface SyncState {
  region: Region;
  atlas_hash: string;
  /** When Atlas made that version, in seconds. */
  atlas_timestamp: number;
  synced_at: string;
}

export interface AtlasNow {
  versions: Record<Region, { hash: string; timestamp: number }>;
  /** The game's list in Japan, by its numbers. */
  servants: BasicServant[];
  /** The game's list on NA, by its numbers (the same as Japan's). */
  naServants: BasicServant[];
}

/** The last full sync's state per region; none before the first (or before it can be read). */
export async function loadSyncState(supabase: SupabaseClient): Promise<SyncState[]> {
  const { data, error } = await supabase.from("fgo_sync_state").select("region, atlas_hash, atlas_timestamp, synced_at");
  // 42501: no access yet (before its migration).
  if (isMissingTable(error) || error?.code === "42501") return [];
  if (error) throw new Error(error.message);
  return data as SyncState[];
}

async function json<T>(path: string): Promise<T> {
  const response = await track(fetch(`${ATLAS_API}${path}`));
  if (!response.ok) throw new Error(`Atlas answered ${response.status}`);
  return response.json() as Promise<T>;
}

let asked: Promise<AtlasNow> | null = null;

/** What Atlas has now: asked once a page (again with `again`, or after a failure). */
export function atlasNow(again = false): Promise<AtlasNow> {
  if (!asked || again) {
    asked = Promise.all([
      json<Record<Region, { hash: string; timestamp: number }>>("/info"),
      json<BasicServant[]>("/export/JP/basic_servant_lang_en.json"),
      json<BasicServant[]>("/export/NA/basic_servant.json"),
    ]).then(([info, list, na]) => ({
      versions: { JP: info.JP, NA: info.NA },
      servants: playable(list).sort((a, b) => a.collectionNo - b.collectionNo),
      naServants: playable(na).sort((a, b) => a.collectionNo - b.collectionNo),
    }));
    asked.catch(() => { asked = null; });
  }
  return asked;
}

// ---- Runs started from here ------------------------------------------------------------------------

/** A sync started from the Updates page (fgo_sync_runs; supabase/functions/fgo-sync starts it in GitLab CI). */
export interface SyncRun {
  id: number;
  /** The servants' numbers; null: everything Atlas changed since the last full sync. */
  numbers: number[] | null;
  status: "queued" | "running" | "done" | "failed";
  /** The sync's summary, or the end of its output where it failed. */
  summary: string | null;
  pipeline_url: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export const isRunning = (run: SyncRun | null) => run?.status === "queued" || run?.status === "running";

/** The last run; null before the first (or before its table). */
export async function latestRun(supabase: SupabaseClient): Promise<SyncRun | null> {
  const { data, error } = await supabase.from("fgo_sync_runs")
    .select("id, numbers, status, summary, pipeline_url, created_at, started_at, finished_at")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (isMissingTable(error) || error?.code === "42501") return null;
  if (error) throw new Error(error.message);
  return data as SyncRun | null;
}

/** Starts a sync of these servants (none: everything new); the run as recorded. Throws the function's reason. */
export async function startSync(supabase: SupabaseClient, numbers: number[]): Promise<SyncRun> {
  const { data, error } = await supabase.functions.invoke<SyncRun>("fgo-sync", { body: { numbers } });
  if (error) {
    // The function's own words where it gave some (a run already going, a number too many).
    const said = await (error as { context?: Response }).context?.json?.().catch(() => null) as { error?: string } | null;
    throw new Error(said?.error ?? error.message);
  }
  return data!;
}
