// The sync's status, at the top of the Updates page, and the syncs started from it. A column for Japan
// and one for NA, side by side where the card has the room (stacked on phones): the data Atlas has now
// against the version last synced ("New"), Atlas's newest servant there beside the newest of mine
// (in Japan: stored; on NA: with its official English), and the numbers worth syncing: Japan's not
// stored yet, NA's stored Japan-only ones out on NA now (their official English comes with a sync of
// them). Each column picks its servants in the shared multi-pick select (those first; a tap on one of
// the numbers puts it in too) and syncs them; Japan's with none picked syncs everything Atlas changed.
// The sync runs on this PC, in the desktop app only (`host.desktop`: src-tauri/src/fgo.rs, then
// scripts/sync-run.mjs), and translates what it brought with the Claude installed there, committed,
// not pushed; Push sends it. Elsewhere the card only shows. The last run's state is under the
// columns, asked again every few seconds while it runs, and the servants and updates are read again
// when it's done. Atlas is asked when the page opens; Check asks again. Laid out as Pulls' Characters
// fold (modules/pulls/src/units/CatalogStatus.tsx): the buttons first, where they stay.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DesktopServices } from "@reavir/module-contract";
import { CustomSelect, FIELD_HEADING, LIT_FLOOR, PLAIN_BUTTON, PRIMARY_BUTTON, ThumbHashImage, type SelectOption } from "@reavir/ui";
import { thumbHashUrl } from "@reavir/thumbhash";
import type { BasicServant } from "../api/atlas";
import type { ServantSummary } from "../api/catalog";
import {
  atlasNow, isRunning, latestRun, loadSyncState,
  type AtlasNow, type Region, type SyncRun, type SyncState,
} from "../api/syncStatus";
import { useLang } from "../i18n/lang";
import { displayName } from "../servants/filter";

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const WHEN = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const TIME = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
/** At most this many of the numbers worth syncing shown; the rest as a count (all are first in the select). */
const SUGGESTED_SHOWN = 12;
/** How often a running sync's state is asked for. */
const POLL_MS = 5000;
/** A face in the card's rows: as FGO's list rows. */
const FACE = "size-[clamp(3rem,3.4vw,5rem)] shrink-0 rounded-lg";

interface SyncStatusProps {
  supabase: SupabaseClient;
  /** The servants stored. */
  servants: ServantSummary[];
  faceUrl: (path: string) => string;
  /** A sync started here is done: the servants and the updates are read again. */
  onSynced: () => void;
  /** The desktop app's commands (`host.desktop`); none elsewhere, where the card only shows. */
  desktop?: DesktopServices;
}

/** Started on this PC: the run records itself (scripts/sync-run.mjs) a moment later. */
const STARTED_GRACE_MS = 60_000;

type Atlas = { status: "asking" } | { status: "ready"; now: AtlasNow } | { status: "error"; message: string };

/** A servant as a row or an option shows it. */
interface Shown {
  collection_no: number;
  name: string;
  face: string | null;
  thumbhash: string | null;
}

export function SyncStatus({ supabase, servants, faceUrl, onSynced, desktop }: SyncStatusProps) {
  const { lang } = useLang();
  const [state, setState] = useState<SyncState[] | null>(null);
  const [atlas, setAtlas] = useState<Atlas>({ status: "asking" });

  const check = useCallback((again: boolean) => {
    setAtlas({ status: "asking" });
    loadSyncState(supabase).then(setState, () => setState([]));
    atlasNow(again).then(
      now => setAtlas({ status: "ready", now }),
      error => setAtlas({ status: "error", message: error instanceof Error ? error.message : String(error) }),
    );
  }, [supabase]);
  useEffect(() => check(false), [check]);

  // The last run, and whether one is being started.
  const [run, setRun] = useState<SyncRun | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  useEffect(() => { latestRun(supabase).then(setRun, () => {}); }, [supabase]);
  // While it runs: asked again every few seconds; once done, what it brought is read again.
  const running = isRunning(run);
  const synced = useRef(onSynced);
  synced.current = onSynced;
  // FGO's commits not pushed yet (the sync's translations), and pushing them.
  const [unpushed, setUnpushed] = useState(0);
  const [pushing, setPushing] = useState(false);
  const [pushed, setPushed] = useState<string | null>(null);
  const refreshUnpushed = useCallback(() => {
    desktop?.invoke<number>("fgo_unpushed").then(setUnpushed, () => setUnpushed(0));
  }, [desktop]);
  useEffect(refreshUnpushed, [refreshUnpushed]);
  // A run started here, until it has recorded itself: when, for telling it from the one before.
  const startedAt = useRef<number | null>(null);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      latestRun(supabase).then(next => {
        const since = startedAt.current;
        // Not recorded yet: the one before is still the latest.
        if (since !== null && (!next || new Date(next.created_at).getTime() < since - 5000)) {
          if (Date.now() - since > STARTED_GRACE_MS) {
            startedAt.current = null;
            setRun(next);
            setStartError("The sync didn't start: see modules/fgo/.cache/sync-run.log");
          }
          return;
        }
        startedAt.current = null;
        setRun(next);
        if (isRunning(next)) return;
        if (next?.status === "done") synced.current();
        check(true);
        refreshUnpushed();
      }, () => {});
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [running, supabase, check, refreshUnpushed]);

  /** Starts a sync of these servants (none: everything Atlas changed) on this PC; false if it couldn't be. */
  const start = async (numbers: number[]) => {
    if (!desktop || running || starting) return false;
    setStarting(true);
    setStartError(null);
    let started = false;
    try {
      await desktop.invoke("fgo_sync", { numbers });
      startedAt.current = Date.now();
      // Shown as queued until the run records itself.
      setRun({ id: -1, numbers: numbers.length ? numbers : null, status: "queued", summary: null, pipeline_url: null, created_at: new Date().toISOString(), started_at: null, finished_at: null });
      started = true;
    } catch (error) {
      setStartError(error instanceof Error ? error.message : String(error));
    }
    setStarting(false);
    return started;
  };

  const push = async () => {
    if (!desktop || pushing) return;
    setPushing(true);
    setPushed(null);
    try {
      setPushed(await desktop.invoke<string>("fgo_push"));
    } catch (error) {
      setPushed(`Couldn't push: ${error instanceof Error ? error.message : String(error)}`);
    }
    setPushing(false);
    refreshUnpushed();
  };

  const stored = useMemo(() => new Map(servants.map(s => [s.collection_no, s])), [servants]);
  const syncedAt = (region: Region) => state?.find(s => s.region === region) ?? null;
  const lastSync = state?.length ? state.map(s => s.synced_at).sort().at(-1)! : null;
  const now = atlas.status === "ready" ? atlas.now : null;

  /** Mine where it's stored (my name, my face), else Atlas's. */
  const shownAtlas = useCallback((s: BasicServant): Shown => {
    const mine = stored.get(s.collectionNo);
    return {
      collection_no: s.collectionNo,
      name: mine ? displayName(mine, lang) : s.name,
      face: mine?.face_path ? faceUrl(mine.face_path) : s.face ?? null,
      thumbhash: mine?.face_thumbhash ?? null,
    };
  }, [stored, lang, faceUrl]);
  const shownMine = (s: ServantSummary | undefined): Shown | null => s ? {
    collection_no: s.collection_no,
    name: displayName(s, lang),
    face: s.face_path ? faceUrl(s.face_path) : null,
    thumbhash: s.face_thumbhash,
  } : null;

  // Mine: the newest stored, and the newest with its official English.
  const byNumber = (a: ServantSummary, b: ServantSummary) => a.collection_no - b.collection_no;
  const mineNewest = [...servants].sort(byNumber).at(-1);
  const mineNewestNa = servants.filter(s => s.na_released).sort(byNumber).at(-1);

  // Worth syncing: Japan's not stored yet; NA's stored Japan-only ones it has now.
  const notStored = useMemo(() => (now ? now.servants.filter(s => !stored.has(s.collectionNo)) : []), [now, stored]);
  const nowOnNa = useMemo(() => (now ? now.naServants.filter(s => stored.get(s.collectionNo)?.na_released === false) : []), [now, stored]);

  /** The select's options: those worth syncing first, marked, then the rest, newest first. */
  const optionsOf = useCallback((list: BasicServant[], suggested: BasicServant[], mark: string): SelectOption<number>[] => {
    const first = new Set(suggested.map(s => s.collectionNo));
    return [...list]
      .sort((a, b) => Number(first.has(b.collectionNo)) - Number(first.has(a.collectionNo)) || b.collectionNo - a.collectionNo)
      .map(s => {
        const { name, face } = shownAtlas(s);
        const label = `No. ${s.collectionNo} ${name}`;
        return {
          key: s.collectionNo,
          name: label,
          ...(face && { icon: face }),
          ...(first.has(s.collectionNo) && {
            content: <span className="flex min-w-0 items-center gap-2"><span className="truncate">{label}</span><Chip tone="new">{mark}</Chip></span>,
          }),
        };
      });
  }, [shownAtlas]);
  const jpOptions = useMemo(() => (now ? optionsOf(now.servants, notStored, "Not stored") : []), [now, notStored, optionsOf]);
  const naOptions = useMemo(
    () => (now ? optionsOf(now.naServants.filter(s => stored.has(s.collectionNo)), nowOnNa, "Now on NA") : []),
    [now, stored, nowOnNa, optionsOf],
  );

  const version = (region: Region) => {
    const was = syncedAt(region);
    const is = now?.versions[region];
    return (
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate text-sm text-gray-100 tabular-nums sm:text-base">{is ? DAY.format(new Date(is.timestamp * 1000)) : "–"}</span>
        {is && (!was || was.atlas_hash !== is.hash) && <Chip tone="new">New</Chip>}
        {is && was?.atlas_hash === is.hash && <Chip>Synced</Chip>}
      </div>
    );
  };
  const atlasNewest = (list: BasicServant[] | undefined) => {
    const newest = list?.at(-1);
    return <ServantRow servant={newest ? shownAtlas(newest) : null} />;
  };

  return (
    <section {...LIT_FLOOR} aria-label="Sync" className="@container space-y-4 rounded-xl bg-white/[0.03] p-4 ring-1 ring-white/[0.06] 2xl:p-5">
      <div className="flex min-w-0 items-center gap-3">
        <h2 className={`shrink-0 ${FIELD_HEADING}`}>Sync</h2>
        <p className="min-w-0 flex-1 truncate text-sm text-gray-400 sm:text-base">
          {atlas.status === "asking" ? "Checking…"
            : atlas.status === "error" ? `Couldn't reach Atlas: ${atlas.message}`
            : lastSync ? `Synced ${WHEN.format(new Date(lastSync))}` : "Not synced"}
        </p>
        <button type="button" onClick={() => check(true)} disabled={atlas.status === "asking"} className={`${PLAIN_BUTTON} ring-1 ring-white/10 disabled:opacity-40`}>
          Check
        </button>
      </div>

      {/* Side by side, the columns share their rows (subgrid): each row of one beside the same row of the other. */}
      <div className="grid gap-4 @3xl:grid-cols-2">
        <Column
          title="Japan"
          data={version("JP")}
          atlasNewest={atlasNewest(now?.servants)}
          mineLabel="Stored"
          mineNewest={<ServantRow servant={shownMine(mineNewest)} />}
          suggestedLabel="Not stored"
          suggested={notStored.map(s => s.collectionNo)}
          options={jpOptions}
          emptySyncs
          busy={running || starting}
          onSync={desktop ? start : undefined}
        />
        <Column
          title="NA"
          data={version("NA")}
          atlasNewest={atlasNewest(now?.naServants)}
          mineLabel="In English"
          mineNewest={<ServantRow servant={shownMine(mineNewestNa)} />}
          suggestedLabel="Now on NA"
          suggested={nowOnNa.map(s => s.collectionNo)}
          options={naOptions}
          busy={running || starting}
          onSync={desktop ? start : undefined}
        />
      </div>

      {/* Always there, so nothing moves when a run starts or ends. */}
      <div className="flex min-w-0 items-center gap-3">
        <span className={`shrink-0 ${FIELD_HEADING}`}>Last run</span>
        <RunLine run={run} error={startError} starting={starting} />
      </div>
      {/* The desktop app: the sync's translations, committed on this PC, pushed from here. */}
      {desktop && (unpushed > 0 || pushed) && (
        <div className="flex min-w-0 items-center gap-3">
          <p className="min-w-0 flex-1 truncate text-sm text-gray-300 sm:text-base">
            {pushing ? "Pushing…" : unpushed > 0 ? `${unpushed} commit${unpushed === 1 ? "" : "s"} of FGO not pushed` : pushed}
          </p>
          {unpushed > 0 && (
            <button type="button" onClick={() => void push()} disabled={pushing || running} className={`${PLAIN_BUTTON} ring-1 ring-white/10 disabled:opacity-40`}>
              Push
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** A servant's face, number and name; "–" for none. */
function ServantRow({ servant: s }: { servant: Shown | null }) {
  if (!s) return <span className="text-sm text-gray-400 sm:text-base">–</span>;
  return (
    <div className="flex min-h-12 min-w-0 items-center gap-3">
      {!s.face ? <span className={`${FACE} bg-white/[0.04]`} aria-hidden />
        : s.thumbhash ? <ThumbHashImage src={s.face} placeholderUrl={thumbHashUrl(s.thumbhash)} alt="" className={FACE} />
        : <img src={s.face} alt="" loading="lazy" className={`${FACE} bg-white/[0.04]`} />}
      <span className="min-w-0 truncate text-sm text-gray-100 sm:text-base">
        <span className="text-gray-400 tabular-nums">No. {s.collection_no}</span> {s.name}
      </span>
    </div>
  );
}

/**
 * One region: its data, Atlas's newest servant and mine, the numbers worth syncing (a tap puts one in
 * the select or takes it out), and the select with its Sync. `emptySyncs`: Sync with none picked syncs
 * everything Atlas changed (Japan's); otherwise it waits for a pick.
 */
function Column({ title, data, atlasNewest, mineLabel, mineNewest, suggestedLabel, suggested, options, emptySyncs = false, busy, onSync }: {
  title: string;
  data: ReactNode;
  atlasNewest: ReactNode;
  mineLabel: string;
  mineNewest: ReactNode;
  suggestedLabel: string;
  suggested: number[];
  options: SelectOption<number>[];
  emptySyncs?: boolean;
  busy: boolean;
  /** Syncs the servants picked; none: the column only shows (outside the desktop app). */
  onSync?: (numbers: number[]) => Promise<boolean>;
}) {
  const [picked, setPicked] = useState<number[]>([]);
  const toggle = (n: number) => setPicked(list => (list.includes(n) ? list.filter(x => x !== n) : [...list, n]));
  const sync = async () => {
    if (onSync && await onSync([...picked].sort((a, b) => a - b))) setPicked([]);
  };
  return (
    <section aria-label={title} className={`grid min-w-0 content-start gap-y-2 rounded-lg bg-black/20 p-3 @3xl:row-span-6 @3xl:grid-rows-subgrid 2xl:p-4`}>
      <h3 className="pb-1 text-sm font-semibold text-white sm:text-base">{title}</h3>
      {/* A row each (the subgrid's), its label as wide in both columns. */}
      <dl className="contents">
        <Row label="Data">{data}</Row>
        <Row label="Newest">{atlasNewest}</Row>
        <Row label={mineLabel}>{mineNewest}</Row>
        <Row label={suggestedLabel}>
          {suggested.length === 0 ? <span className="text-sm text-gray-400 sm:text-base">–</span> : (
            <div className="flex min-w-0 flex-wrap gap-1.5">
              {suggested.slice(0, SUGGESTED_SHOWN).map(n => {
                if (!onSync) return <Chip key={n} tone="new">No. {n}</Chip>;
                const on = picked.includes(n);
                return (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(n)}
                    className={`min-h-11 shrink-0 rounded-md px-3 text-xs tabular-nums sm:min-h-8 sm:text-sm ${on ? "bg-sky-400/25 text-sky-100 ring-1 ring-sky-300/70" : "bg-amber-400/15 text-amber-100 ring-1 ring-amber-300/40 hover:bg-amber-400/25"}`}
                  >
                    No. {n}
                  </button>
                );
              })}
              {suggested.length > SUGGESTED_SHOWN && <Chip>+{suggested.length - SUGGESTED_SHOWN}</Chip>}
            </div>
          )}
        </Row>
      </dl>
      {onSync && <div className="flex min-w-0 items-start gap-2 pt-1">
        <CustomSelect<number>
          multiple
          label={`${title}: servants to sync`}
          placeholder={emptySyncs ? "Everything new" : "Servants"}
          options={options}
          value={picked}
          onChange={v => setPicked(Array.isArray(v) ? v : v === null ? [] : [v])}
          className="min-w-0 flex-1"
        />
        <button type="button" onClick={() => void sync()} disabled={busy || (!emptySyncs && !picked.length)} className={PRIMARY_BUTTON}>
          Sync
        </button>
      </div>}
    </section>
  );
}

/** One row of a column: its label, as wide in both columns (the longest, "Not stored"), and its value. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-4 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
      <dt className={FIELD_HEADING}>{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

/** The last run: queued, running since, done or failed, with the end of what it said and its log. */
function RunLine({ run, error, starting }: { run: SyncRun | null; error: string | null; starting: boolean }) {
  const line = "min-w-0 truncate text-sm sm:text-base";
  if (starting) return <p className={`${line} text-gray-400`}>Starting…</p>;
  if (error) return <p className={`${line} text-rose-300`}>{error}</p>;
  if (!run) return <p className={`${line} text-gray-400`}>–</p>;
  const which = run.numbers?.length ? `No. ${run.numbers.join(", ")}` : "Everything new";
  const last = run.summary?.trim().split("\n").filter(Boolean).at(-1);
  const when = run.status === "queued" ? `Queued ${TIME.format(new Date(run.created_at))}`
    : run.status === "running" ? `Running since ${TIME.format(new Date(run.started_at ?? run.created_at))}`
    : `${run.status === "done" ? "Done" : "Failed"} ${WHEN.format(new Date(run.finished_at ?? run.created_at))}`;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <p className={`${line} ${run.status === "failed" ? "text-rose-300" : "text-gray-100"}`} title={run.summary ?? undefined}>
        {when} · {which}{last ? ` · ${last}` : ""}
      </p>
      {run.pipeline_url && (
        <a href={run.pipeline_url} target="_blank" rel="noreferrer" className="shrink-0 text-sm text-sky-300 hover:underline sm:text-base">Log</a>
      )}
    </div>
  );
}

function Chip({ tone, children }: { tone?: "new"; children: ReactNode }) {
  return (
    <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs tabular-nums sm:text-sm ${tone === "new" ? "bg-amber-400/15 text-amber-100 ring-1 ring-amber-300/40" : "bg-white/[0.06] text-gray-300"}`}>
      {children}
    </span>
  );
}
