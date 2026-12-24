// FGO as a Rae Hub module: the hub draws this inside its frame, signed in already (`account`).
// The start screen is the servant list: every servant as a face icon, like the game's own list,
// with search, filters and sort (rae-hub/TODO.md, "Plan: FGO as a module", Phase 2).
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { ModuleProps } from "@reavir/module-contract";
import { Tabs, useIsPhone, type TabItem } from "@reavir/ui";
import { artUrl, isMissingTable, listOwned, listServants, type OwnedServant, type ServantSummary } from "./api/catalog";
import { DEFAULT_OPTIONS, displayName, filterCount, listServants as arrange, matchesSearch, type ListOptions } from "./servants/filter";
import { ServantGrid } from "./servants/ServantGrid";
import { DesktopFilters, FilterSheet, SearchCount, SearchField } from "./servants/ListControls";
import { PhoneNav } from "./ui/PhoneNav";
import { ServantSheet } from "./servants/ServantSheet";
import { getTraitData, type TraitData } from "./api/traits";
import { getEffectData, type EffectData } from "./api/effects";
import { LangProvider, useLang } from "./i18n/lang";
import { BondPage } from "./bond/BondPage";
import { PartyPage } from "./party/PartyPage";
import { applyServantNames, loadTextEdits, type TextEdit } from "./api/textEdits";
import { loadUpdates, type Update } from "./api/updates";
import { UpdatesPage } from "./updates/UpdatesPage";

/** My progress on the servant with this number, from the list. */
function ownedFor(state: { servants: ServantSummary[]; owned: Map<number, OwnedServant> }, collectionNo: number) {
  const servant = state.servants.find(s => s.collection_no === collectionNo);
  return servant ? state.owned.get(servant.id) : undefined;
}

type State =
  | { status: "loading" }
  | { status: "ready"; servants: ServantSummary[]; owned: Map<number, OwnedServant> }
  | { status: "no-tables" }
  | { status: "error"; message: string };

/** Filters and sort are remembered on this device (not the search). Prefixed: the hub's modules share one origin. */
const OPTIONS_KEY = "fgo:servant-list";

function loadOptions(): ListOptions {
  try {
    const saved = JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? "null");
    return saved ? { ...DEFAULT_OPTIONS, ...saved, search: "" } : DEFAULT_OPTIONS;
  } catch {
    return DEFAULT_OPTIONS;
  }
}

function saveOptions({ search: _, ...rest }: ListOptions) {
  try { localStorage.setItem(OPTIONS_KEY, JSON.stringify(rest)); } catch { /* private mode: not remembered */ }
}

function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
      <h2 className="font-semibold text-white">{title}</h2>
      {children && <div className="mt-1 text-sm sm:text-base leading-relaxed text-gray-400">{children}</div>}
    </div>
  );
}

export type Page = "servants" | "bond" | "party" | "updates";

/** The page's width, as FGO's: up to 1440px of content on a 1440 screen, up to 1920px on wider ones (to 2560); the tabs in the strip above keep it too. */
const PAGE_WIDTH = "mx-auto w-full max-w-6xl px-4 min-[90rem]:max-w-[90rem] 2xl:px-8 min-[120rem]:max-w-[120rem]";

/**
 * The module's addresses: "/" the servant list, "/bond" the bond CE check, "/party" the parties,
 * "/updates" what the syncs changed; any followed by
 * "/servant/<number>" for a servant's sheet over it.
 */
function route(path: string): { page: Page; sheet: number | null } {
  const match = /^(?:\/(bond|party|updates))?(?:\/servant\/(\d+))?\/?$/.exec(path);
  if (!match) return { page: "servants", sheet: null };
  return { page: (match[1] as Page | undefined) ?? "servants", sheet: match[2] ? Number(match[2]) : null };
}

const PAGE_PATH: Record<Page, string> = { servants: "/m/fgo", bond: "/m/fgo/bond", party: "/m/fgo/party", updates: "/m/fgo/updates" };

/** `updates`: how many to look over. Their tab is always there: the sync's status is on it. */
function PageTabs({ page, onGo, updates }: { page: Page; onGo: (page: Page) => void; updates: number }) {
  const tabs: TabItem<Page>[] = [
    { key: "servants", label: "Servants" }, { key: "bond", label: "Bond CEs" }, { key: "party", label: "Party" },
    { key: "updates", label: updates ? `Updates · ${updates}` : "Updates" },
  ];
  return <Tabs label="FGO" items={tabs} value={page} onChange={onGo} />;
}

export default function FgoModule(props: ModuleProps) {
  return (
    <LangProvider>
      <FgoScreen {...props} />
    </LangProvider>
  );
}

function FgoScreen({ account, host, path }: ModuleProps) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [options, setOptions] = useState(loadOptions);
  const phone = useIsPhone();
  const { lang } = useLang();

  // Traits: loaded when first wanted (the picker opens, or a saved trait filter is on).
  const [traitData, setTraitData] = useState<TraitData | null>(null);
  const [traitError, setTraitError] = useState<string | null>(null);
  const wantTraits = useCallback(() => {
    if (traitData) return;
    setTraitError(null);
    getTraitData(account.supabase).then(setTraitData).catch(error => setTraitError(error.message));
  }, [account, traitData]);
  useEffect(() => { if (options.traits.length > 0) wantTraits(); }, [options.traits.length, wantTraits]);

  // What servants are effective against: loaded the same way, for the "Effective against" filter.
  const [effectData, setEffectData] = useState<EffectData | null>(null);
  const [effectError, setEffectError] = useState<string | null>(null);
  const wantEffects = useCallback(() => {
    if (effectData) return;
    setEffectError(null);
    getEffectData(account.supabase).then(setEffectData).catch(error => setEffectError(error.message));
  }, [account, effectData]);
  useEffect(() => { if (options.effective.length > 0) wantEffects(); }, [options.effective.length, wantEffects]);
  // My corrections to names and texts: loaded once; servant names corrected everywhere (list,
  // search, hover card, bond table), the rest in the sheet.
  const [textEdits, setTextEdits] = useState<Map<string, TextEdit>>(new Map());
  useEffect(() => {
    let active = true;
    loadTextEdits(account.supabase)
      .then(edits => active && setTextEdits(edits))
      .catch(error => active && host.toast(`Couldn't load your corrections: ${error.message}`, "error"));
    return () => { active = false; };
  }, [account, host]);
  const servants = useMemo(() => (state.status === "ready" ? applyServantNames(state.servants, textEdits) : []), [state, textEdits]);

  // What the syncs changed that I haven't looked over, loaded with the servants.
  const [updates, setUpdates] = useState<Update[]>([]);

  const { page, sheet: sheetNo } = route(path);
  const base = PAGE_PATH[page];
  /** Whether the open sheet was opened from the page: closing it is then Back, not a new address. */
  const openedHere = useRef(false);

  const select = useCallback((servant: ServantSummary) => {
    openedHere.current = true;
    host.navigate(`${base}/servant/${servant.collection_no}`);
  }, [host, base]);

  const closeSheet = useCallback(() => {
    if (openedHere.current) {
      openedHere.current = false;
      history.back();
    } else {
      host.navigate(base);
    }
  }, [host, base]);

  // The page it's on already: back to its top.
  const goTo = useCallback((next: Page) => {
    if (next === page) window.scrollTo({ top: 0, behavior: "smooth" });
    else host.navigate(PAGE_PATH[next]);
  }, [host, page]);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const ownedChanged = useCallback((servantId: number, owned: OwnedServant | null) => {
    setState(s => {
      if (s.status !== "ready") return s;
      const next = new Map(s.owned);
      if (owned) next.set(servantId, owned);
      else next.delete(servantId);
      return { ...s, owned: next };
    });
  }, []);

  useEffect(() => {
    let active = true;
    const found = loadUpdates(account.supabase).catch(error => {
      if (active) host.toast(`Couldn't load the game updates: ${error.message}`, "error");
      return [];
    });
    Promise.all([listServants(account.supabase), listOwned(account.supabase), found])
      .then(([servants, owned, updates]) => {
        if (!active) return;
        setUpdates(updates);
        setState({ status: "ready", servants, owned: new Map(owned.map(o => [o.servant_id, o])) });
      })
      .catch(error => active && setState(
        isMissingTable(error) ? { status: "no-tables" } : { status: "error", message: error.message },
      ));
    return () => { active = false; };
  }, [account, host]);

  /** After a sync started on the Updates page: the servants and what to look over, read again. */
  const reloadAfterSync = useCallback(() => {
    Promise.all([listServants(account.supabase), loadUpdates(account.supabase)])
      .then(([servants, updates]) => {
        setUpdates(updates);
        setState(s => (s.status === "ready" ? { ...s, servants } : s));
        host.toast("The sync is done", "success");
      })
      .catch(error => host.toast(`Couldn't read the servants again: ${error.message}`, "error"));
  }, [account, host]);

  const changeOptions = useCallback((next: ListOptions) => {
    setOptions(next);
    saveOptions(next);
  }, []);

  // Typing stays quick while the grid catches up.
  const deferred = useDeferredValue(options);
  // What the filters let through (sorted), for both pages: the grid, and who may be in the bond
  // party. The search is the servant page's own, on top.
  const { search: _search, ...filterOptions } = deferred;
  const filterKey = JSON.stringify(filterOptions);
  const filtered = useMemo(
    () => (state.status === "ready" ? arrange(servants, state.owned, { ...JSON.parse(filterKey), search: "" }, traitData?.byServant ?? null, lang, effectData?.byTrait ?? null) : []),
    [state, servants, filterKey, traitData, lang, effectData],
  );
  const allowedIds = useMemo(() => new Set(filtered.map(s => s.id)), [filtered]);
  const shown = useMemo(() => filtered.filter(s => matchesSearch(s, deferred.search)), [filtered, deferred.search]);
  const wantData = useCallback(() => { wantTraits(); wantEffects(); }, [wantTraits, wantEffects]);

  // My Grand Servants (for the sheet's class rules), and taking it away from ones another replaces.
  const grands = useMemo(() => {
    if (state.status !== "ready") return [];
    return servants.filter(s => state.owned.get(s.id)?.grand).map(s => ({ servantId: s.id, className: s.class_name, name: displayName(s, lang) }));
  }, [state, servants, lang]);
  const ungrand = useCallback((ids: number[]) => {
    setState(st => {
      if (st.status !== "ready") return st;
      const next = new Map(st.owned);
      for (const id of ids) { const o = next.get(id); if (o) next.set(id, { ...o, grand: false }); }
      return { ...st, owned: next };
    });
    account.supabase.from("fgo_owned_servants").update({ grand: false }).in("servant_id", ids)
      .then(({ error }) => { if (error) host.toast(`Couldn't change the Grand Servant: ${error.message}`, "error"); });
  }, [account, host]);
  const faceUrl = useCallback((path: string) => artUrl(account.supabase, path), [account]);

  const filterProps = {
    options,
    onChange: changeOptions,
    countLabel: `${filtered.length} servants`,
    traits: traitData?.traits ?? null,
    traitError,
    targets: effectData?.targets ?? null,
    effectIndex: effectData?.byTrait ?? null,
    effectError,
    onWantData: wantData,
  };

  return (
    <main className={`${PAGE_WIDTH} pb-[calc(var(--bottom-nav-h,0px)+var(--safe-bottom)+2rem)]`}>
      {state.status !== "ready" && (
        <h1 className="pt-6 text-[28px] font-semibold tracking-tight text-white sm:pt-10">FGO</h1>
      )}

      {state.status === "loading" && <p className="mt-2 text-sm sm:text-base text-gray-400">Loading servants…</p>}

      {state.status === "error" && <Notice title="Couldn't load the servants">{state.message}</Notice>}

      {state.status === "no-tables" && (
        <Notice title="The database isn't set up yet" />
      )}

      {state.status === "ready" && state.servants.length === 0 && (
        <Notice title="No servants yet" />
      )}

      {/* Desktop: the pages as tabs in the strip at the top, always in view, and the filters pulled
          down below them (F2); the page starts under the strip (--pull-down-h). Phones: the pages in
          the bar at the bottom. */}
      {state.status === "ready" && state.servants.length > 0 && !phone && (
        <>
          <DesktopFilters
            {...filterProps}
            bar={<div className={`${PAGE_WIDTH} pt-2 pb-3`}><PageTabs page={page} onGo={goTo} updates={updates.length} /></div>}
          />
          <div className="h-(--pull-down-h)" aria-hidden />
        </>
      )}
      {phone && (
        <PhoneNav
          page={page}
          onGo={goTo}
          updates={updates.length}
          filters={filterCount(options)}
          onFilters={() => setFiltersOpen(true)}
        />
      )}
      {phone && filtersOpen && <FilterSheet {...filterProps} onClose={() => setFiltersOpen(false)} />}

      {state.status === "ready" && state.servants.length > 0 && page === "servants" && (
        // The search, in view while scrolling (below the hub's bar on phones).
        <div className="sticky top-(--hub-top) z-10 -mx-4 flex items-center gap-3 border-b border-white/[0.06] bg-[#020618]/90 px-4 py-2 backdrop-blur sm:top-(--pull-down-h) sm:pt-6">
          <SearchField value={options.search} onChange={search => changeOptions({ ...options, search })} />
          <SearchCount widest={`${servants.length} shown`}>{shown.length} shown</SearchCount>
        </div>
      )}

      {state.status === "ready" && state.servants.length > 0 && page === "bond" && (
        <>
          <h1 className="sr-only">FGO bond CEs</h1>
          <BondPage
            account={account}
            host={host}
            phone={phone}
            servants={servants}
            owned={state.owned}
            traitData={traitData}
            traitError={traitError}
            onWantTraits={wantTraits}
            faceUrl={faceUrl}
            onSelect={select}
            allowedIds={allowedIds}
          />
        </>
      )}

      {state.status === "ready" && state.servants.length > 0 && page === "updates" && (
        <UpdatesPage
          account={account}
          host={host}
          updates={updates}
          onUpdatesChange={setUpdates}
          servants={servants}
          textEdits={textEdits}
          onTextEditsChange={setTextEdits}
          faceUrl={faceUrl}
          onSelect={select}
          onSynced={reloadAfterSync}
        />
      )}

      {state.status === "ready" && state.servants.length > 0 && page === "party" && (
        <PartyPage
          account={account}
          host={host}
          phone={phone}
          servants={servants}
          owned={state.owned}
          traitData={traitData}
          onWantTraits={wantTraits}
          faceUrl={faceUrl}
          onSelect={select}
          onOwnedChange={ownedChanged}
        />
      )}

      {state.status === "ready" && state.servants.length > 0 && page === "servants" && (
        <>
          <h1 className="sr-only">FGO servants</h1>
          {/* A screen's height at least: with few results the page would shorten, and the search jump down.
              Nor does the browser follow (anchor the scroll to) a servant the search takes away. */}
          <div className="min-h-dvh pt-4 [overflow-anchor:none]">
            {shown.length > 0 ? (
              <ServantGrid
                servants={shown}
                owned={state.owned}
                dimMissing={state.owned.size > 0}
                faceUrl={faceUrl}
                onSelect={select}
                lang={lang}
                hoverCards={!phone}
              />
            ) : (
              <p className="py-10 text-center text-sm sm:text-base text-gray-400">No servants match.</p>
            )}
          </div>
        </>
      )}

      {state.status === "ready" && sheetNo !== null && (
        <ServantSheet
          key={sheetNo}
          collectionNo={sheetNo}
          account={account}
          host={host}
          phone={phone}
          owned={ownedFor(state, sheetNo)}
          onOwnedChange={ownedChanged}
          grands={grands}
          onUngrand={ungrand}
          textEdits={textEdits}
          onTextEditsChange={setTextEdits}
          onClose={closeSheet}
        />
      )}
    </main>
  );
}
