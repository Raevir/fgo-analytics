// The bond CE party (/m/fgo/bond): my bond CEs, the five of my servants and the CEs among them
// that earn the most bond within the party's cost (party.ts; no support counted: that's picked in
// the game), and the list of my servants still worth farming with the CEs each fits. Servants can be pinned
// (always in the party, top of the list) or excluded (never in it, shown as faces to bring back).
// Tap a servant for its sheet, a CE for its own (CeSheet.tsx).
//
// Who may be in the party: the module's filters (the panel pulled down from the top, or the phone's
// Filters sheet: the same as the servant grid's), and the page's two hide switches under the search.
// Which CEs may be used: all of mine but the ones switched off in the party setup; one that's off isn't
// held by any party, nor shown by the servants. A CE that adds points, not a percent, counts in the
// search as that share of the quest bond set there (50 points of 1000: 5%).
// The search only narrows the list (the servants in the running): it never changes the party. The
// party is worked out in a worker, a moment after the last change (useBestParty.ts).
//
// Wide screens (from 1280px): the CEs, the setup and the party in a column on the left that stays
// in view, the list on the right.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Account, HostServices } from "@reavir/module-contract";
import { IconToggle, Switch, ThumbHashImage } from "@reavir/ui";
import { thumbHashUrl } from "@reavir/thumbhash";
import lantern from "../assets/items/lantern.png";
import { BondGem } from "../ui/BondCrystal";
import type { OwnedServant, ServantSummary } from "../api/catalog";
import {
  createBondCes, DEFAULT_BOND_SETTINGS, deleteBondCe, listBondCes, loadBondSettings, saveBondSettings, updateBondCe,
  type BondCe, type BondCeDraft, type BondSettings,
} from "../api/bondCes";
import type { TraitData } from "../api/traits";
import { useLang } from "../i18n/lang";
import { classKey } from "../servants/classes";
import { displayName, matchesSearch } from "../servants/filter";
import { SearchCount, SearchField } from "../servants/ListControls";
import { NumberField } from "../ui/Stepper";
import { CeIcon } from "../ui/CeIcon";
import { createParty, CURRENT_PARTY_KEY, emptySlots } from "../api/parties";
import { bonusText, CeSheet } from "./CeSheet";
import { fits, isCapped, isMaxBond, MAX_BOND, STARTER_CES } from "./check";
import type { Party, PartyCe, PartyServant } from "./party";
import { useBestParty } from "./useBestParty";
import { useCompleteCes } from "./useCompleteCes";

interface BondPageProps {
  account: Account;
  host: HostServices;
  phone: boolean;
  servants: ServantSummary[];
  owned: Map<number, OwnedServant>;
  traitData: TraitData | null;
  traitError: string | null;
  onWantTraits: () => void;
  faceUrl: (path: string) => string;
  onSelect: (servant: ServantSummary) => void;
  /** The servants the module's filters let through: only those may be in the party (pinned ones always). */
  allowedIds: Set<number>;
}

/** The hide switches and the CEs switched off, remembered on the device. */
const FILTER_KEY = "fgo:bond-filter";
/** Where they were kept before: read once, for the old choice. */
const OLD_HIDE_KEY = "fgo:bond-hide";
/** The cost limit is saved this long after the last keystroke. */
const SAVE_DELAY_MS = 600;

interface BondFilter {
  hideMax: boolean;
  hideCapped: boolean;
  /** My bond CEs (ids) not to be used for now. */
  offCes: number[];
}

const DEFAULT_FILTER: BondFilter = { hideMax: true, hideCapped: true, offCes: [] };

function loadFilter(): BondFilter {
  try {
    const saved = JSON.parse(localStorage.getItem(FILTER_KEY) ?? "null");
    if (saved) return { hideMax: saved.hideMax ?? true, hideCapped: saved.hideCapped ?? true, offCes: saved.offCes ?? [] };
    const old = JSON.parse(localStorage.getItem(OLD_HIDE_KEY) ?? "{}");
    return { ...DEFAULT_FILTER, hideMax: old.max ?? true, hideCapped: old.capped ?? true };
  } catch {
    return DEFAULT_FILTER;
  }
}

/** A pinned servant's face: a white ring with a dark gap, which shows on light and dark art alike. */
const PINNED_RING = "ring-2 ring-white ring-offset-2 ring-offset-gray-950";

const HEADING = "text-xs font-semibold tracking-wide text-gray-400 uppercase sm:text-sm";

/** One of my servants on the page: the CEs it fits, and where it stands with the party. */
interface Row {
  servant: ServantSummary;
  owned: OwnedServant;
  fit: Set<number>;
  pinned: boolean;
  excluded: boolean;
  /** May be in the party: pinned, or let through by the filters (and not excluded). */
  candidate: boolean;
}

export function BondPage({ account, host, phone, servants, owned, traitData, traitError, onWantTraits, faceUrl, onSelect, allowedIds }: BondPageProps) {
  const { supabase } = account;
  const { lang } = useLang();
  const [ces, setCes] = useState<BondCe[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<BondCe | "new" | null>(null);
  const [filter, setFilterState] = useState(loadFilter);
  const [search, setSearch] = useState("");
  const [cesOpen, setCesOpen] = useState(false);
  const [excludedOpen, setExcludedOpen] = useState(false);
  const [settings, setSettings] = useState<BondSettings>(DEFAULT_BOND_SETTINGS);

  useEffect(() => { onWantTraits(); }, [onWantTraits]);

  useEffect(() => {
    let active = true;
    listBondCes(supabase)
      .then(list => active && setCes(list))
      .catch(error => active && setLoadError(error.message));
    loadBondSettings(supabase)
      .then(loaded => active && setSettings(loaded))
      .catch(error => active && host.toast(`Couldn't load the party settings: ${error.message}`, "error"));
    return () => { active = false; };
  }, [supabase, host]);

  useCompleteCes(ces, setCes, supabase);

  // Saving the settings: at once for a pin or exclusion, a moment after typing for the limit.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const changeSettings = (next: BondSettings, wait = 0) => {
    setSettings(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      saveBondSettings(supabase, account.user.id, next)
        .catch(error => host.toast(`Couldn't save the party settings: ${error.message}`, "error"));
    }, wait);
  };
  const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  const pin = (id: number) => changeSettings({ ...settings, pinned: toggle(settings.pinned, id), excluded: settings.excluded.filter(x => x !== id) });
  const exclude = (id: number) => changeSettings({ ...settings, excluded: [...settings.excluded, id], pinned: settings.pinned.filter(x => x !== id) });
  const bringBack = (id: number) => changeSettings({ ...settings, excluded: settings.excluded.filter(x => x !== id) });

  const setFilter = (next: BondFilter) => {
    setFilterState(next);
    try { localStorage.setItem(FILTER_KEY, JSON.stringify(next)); } catch { /* not remembered */ }
  };

  const save = useCallback(async (draft: BondCeDraft, id: number | null): Promise<BondCe | null> => {
    try {
      if (id === null) {
        const [made] = await createBondCes(supabase, [draft]);
        setCes(list => [...(list ?? []), made]);
        return made;
      }
      const changed = { ...draft, id };
      await updateBondCe(supabase, changed);
      setCes(list => (list ?? []).map(c => (c.id === id ? changed : c)));
      return changed;
    } catch (error) {
      host.toast(`Couldn't save ${draft.name_en}: ${error instanceof Error ? error.message : error}`, "error");
      return null;
    }
  }, [supabase, host]);

  const remove = useCallback(async (ce: BondCe) => {
    setEditing(null);
    try {
      await deleteBondCe(supabase, ce.id);
      setCes(list => (list ?? []).filter(c => c.id !== ce.id));
      const { id: _, ...draft } = ce;
      host.toast(`${ce.name_en} deleted`, {
        action: {
          label: "Undo",
          onClick: () => {
            createBondCes(supabase, [draft])
              .then(([made]) => setCes(list => [...(list ?? []), made].sort((a, b) => a.position - b.position || a.id - b.id)))
              .catch(error => host.toast(`Couldn't put ${ce.name_en} back: ${error.message}`, "error"));
          },
        },
      });
    } catch (error) {
      host.toast(`Couldn't delete ${ce.name_en}: ${error instanceof Error ? error.message : error}`, "error");
    }
  }, [supabase, host]);

  const addStarters = async () => {
    try {
      const made = await createBondCes(supabase, STARTER_CES);
      setCes(list => [...(list ?? []), ...made]);
    } catch (error) {
      host.toast(`Couldn't add them: ${error instanceof Error ? error.message : error}`, "error");
    }
  };

  const byId = useMemo(() => new Map(servants.map(s => [s.id, s])), [servants]);
  const ownedIds = useMemo(() => [...owned.keys()], [owned]);
  const ceById = useMemo(() => new Map((ces ?? []).map(c => [c.id, c])), [ces]);

  // The ones that may be used.
  const usableCes = useMemo(() => (ces ?? []).filter(c => !filter.offCes.includes(c.id)), [ces, filter.offCes]);

  // The CEs each of my servants fits (switched off or not): only when the traits or the CEs change, not on every tap.
  const fitById = useMemo(() => {
    if (!traitData || !ces) return null;
    const map = new Map<number, Set<number>>();
    for (const id of owned.keys()) {
      const traits = traitData.byServant.get(id);
      map.set(id, new Set(ces.filter(ce => fits(traits, ce.conditions, ce.for_all)).map(ce => ce.id)));
    }
    return map;
  }, [traitData, ces, owned]);

  // Every servant of mine with where it stands. Pinned first, then by how many usable CEs fit.
  const allRows = useMemo((): Row[] => {
    if (!fitById) return [];
    const pinned = new Set(settings.pinned);
    const excluded = new Set(settings.excluded);
    const usableFit = (r: Row) => usableCes.filter(ce => r.fit.has(ce.id)).length;
    const passes = (s: ServantSummary, o: OwnedServant) =>
      allowedIds.has(s.id)
      && !(filter.hideMax && isMaxBond(o))
      && !(filter.hideCapped && isCapped(o, s.bond_growth));
    return [...owned.values()]
      .flatMap(o => {
        const servant = byId.get(o.servant_id);
        if (!servant) return [];
        const isPinned = pinned.has(o.servant_id);
        const isExcluded = excluded.has(o.servant_id);
        return [{
          servant,
          owned: o,
          fit: fitById.get(o.servant_id) ?? new Set<number>(),
          pinned: isPinned,
          excluded: isExcluded,
          candidate: !isExcluded && (isPinned || passes(servant, o)),
        }];
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || usableFit(b) - usableFit(a) || a.servant.collection_no - b.servant.collection_no);
  }, [fitById, owned, byId, settings.pinned, settings.excluded, filter, allowedIds, usableCes]);

  const rows = useMemo(() => allRows.filter(r => r.candidate), [allRows]);

  // The best parties from them (the ten best sets of CEs), worked out in a worker. CEs whose cost isn't known yet count as free until it is.
  const candidates = useMemo((): PartyServant[] | null => (fitById ? rows.map(r => ({ id: r.servant.id, cost: r.servant.cost, fits: r.fit, grand: r.owned.grand })) : null), [fitById, rows]);
  const partyCes = useMemo(() => usableCes.map((c): PartyCe => {
    // Points as the percent of the quest's bond they come to.
    const worth = (amount: number) => (c.bonus_type === "points" ? (amount * 100) / settings.quest_bond : amount);
    return { id: c.id, cost: c.cost ?? 0, bonus: worth(c.bonus), supportBonus: worth(c.support_bonus ?? c.bonus) };
  }), [usableCes, settings.quest_bond]);
  const pinnedIn = useMemo(() => settings.pinned.filter(id => rows.some(r => r.servant.id === id)), [settings.pinned, rows]);
  const best = useBestParty(candidates, partyCes, settings.cost_limit, { pinned: pinnedIn, grandBattle: settings.grand_battle, support: false });
  // The ones that earn something, best first; one is shown (the best, or the one picked).
  const ranked = useMemo(() => best.parties.filter(p => p.score > 0), [best.parties]);
  const [picked, setPicked] = useState(0);
  useEffect(() => setPicked(0), [best.parties]);
  const party = ranked[Math.min(picked, ranked.length - 1)] ?? null;

  // The combination shown, as a new party on the Party tab: its servants in my five slots, its CEs on them in turn.
  const toParty = async () => {
    if (!party) return;
    const slots = emptySlots();
    // Around the support's place.
    const places = slots.flatMap((s, i) => (s?.support ? [] : [i]));
    party.servants.forEach((id, i) => { slots[places[i]] = { servant_id: id, ce_id: party.ces[i] ?? null, support: false }; });
    try {
      const made = await createParty(account.supabase, `Bond ${partyBondText(party, rows, ceById)}`, slots, 0);
      localStorage.setItem(CURRENT_PARTY_KEY, String(made.id));
      host.navigate("/m/fgo/party");
    } catch (error) {
      host.toast(`Couldn't make the party: ${(error as Error).message}`, "error");
    }
  };
  const top = best.parties[0] ?? null;
  const inParty = new Set(party?.servants ?? []);

  // The list: the candidates (what the filters and switches let through), narrowed by the search.
  const searching = search.trim().length > 0;
  const shownRows = useMemo(
    () => (searching ? rows.filter(r => matchesSearch(r.servant, search)) : rows),
    [searching, rows, search],
  );

  // The CEs worth showing in the list: not those for every servant (Chaldea Lunchtime), nor those
  // whose servants are all of one class (every row of that class has it: nothing to tell apart).
  const listedCes = useMemo(() => {
    if (!traitData) return [];
    return usableCes.filter(ce => {
      if (ce.for_all) return false;
      const classes = new Set<string>();
      for (const s of servants) {
        if (fits(traitData.byServant.get(s.id), ce.conditions, false)) classes.add(classKey(s.class_name));
        if (classes.size > 1) return true;
      }
      return false;
    });
  }, [traitData, usableCes, servants]);
  const hiddenCount = allRows.length - rows.length - settings.excluded.filter(id => owned.has(id)).length;
  const excludedServants = settings.excluded.map(id => byId.get(id)).filter((s): s is ServantSummary => !!s && owned.has(s.id));

  const cesSection = (
    <section className="space-y-2">
      {loadError && (
        <p className="text-sm sm:text-base text-rose-300">
          Couldn't load your bond CEs: {loadError}
        </p>
      )}
      {!loadError && ces === null && <p className="text-sm text-gray-400 sm:text-base">Loading…</p>}
      {ces !== null && ces.length === 0 && (
        <div className="space-y-3 rounded-xl bg-white/[0.03] p-4">
          <p className="text-sm sm:text-base text-gray-300">No bond CEs yet.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={addStarters} className="h-11 rounded-xl bg-amber-400/20 px-4 text-sm sm:text-base font-semibold text-amber-100 ring-1 ring-amber-300/60 hover:bg-amber-400/30 sm:h-10">
              Add the old app's seven
            </button>
            <button type="button" onClick={() => setEditing("new")} className="h-11 rounded-xl bg-white/[0.06] px-4 text-sm sm:text-base text-gray-100 hover:bg-white/[0.1] sm:h-10">
              Add a CE
            </button>
          </div>
        </div>
      )}
    </section>
  );

  // Setup: the cost limit, the CEs that may be used, and who's left out.
  const setup = (
    <section className="space-y-3 rounded-xl bg-white/[0.03] p-3 2xl:p-4" aria-label="Party setup">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <div className="w-full sm:w-56">
          <NumberField
            label="Cost limit"
            value={settings.cost_limit}
            min={0}
            max={999}
            onChange={cost_limit => changeSettings({ ...settings, cost_limit }, SAVE_DELAY_MS)}
          />
        </div>
        <div className="w-full sm:w-56">
          <NumberField
            label="Quest bond"
            value={settings.quest_bond}
            min={1}
            max={99999}
            onChange={quest_bond => changeSettings({ ...settings, quest_bond }, SAVE_DELAY_MS)}
          />
        </div>
        <Switch tone="sky" className="sm:text-base" checked={settings.grand_battle} onChange={grand_battle => changeSettings({ ...settings, grand_battle })}>
          Grand Battle
        </Switch>
      </div>
      <div className="space-y-1.5 border-t border-white/[0.06] pt-3">
        <button
          type="button"
          aria-expanded={cesOpen}
          onClick={() => setCesOpen(open => !open)}
          className={`flex min-h-11 items-center gap-1.5 hover:text-gray-200 sm:min-h-8 ${HEADING}`}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={`h-3.5 w-3.5 transition-transform ${cesOpen ? "rotate-90" : ""}`} aria-hidden>
            <path d="m9 6 6 6-6 6" />
          </svg>
          My bond CEs
          <span className="font-normal tracking-normal text-gray-500 normal-case tabular-nums"> · {usableCes.length}/{ces?.length ?? 0}</span>
        </button>
        {cesOpen && (
          <ul className="divide-y divide-white/[0.05]">
            {(ces ?? []).map(ce => {
              const on = !filter.offCes.includes(ce.id);
              const fitCount = fitById ? ownedIds.filter(id => fitById.get(id)?.has(ce.id)).length : null;
              return (
                <li key={ce.id} className="flex min-w-0 items-center gap-2 py-1">
                  <button type="button" onClick={() => setEditing(ce)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-1 text-left hover:bg-white/[0.04]">
                    <CeIcon ce={ce} className={`size-10 transition-opacity ${on ? "" : "opacity-40 grayscale"}`} />
                    <span className="min-w-0">
                      <span className={`block truncate text-sm sm:text-base ${on ? "text-gray-100" : "text-gray-500"}`}>{ce.name_en}</span>
                      <span className="block truncate text-xs text-gray-400 tabular-nums sm:text-sm">
                        {bonusText(ce.bonus, ce.bonus_type)}{fitCount !== null && ` · fits ${fitCount}`}
                      </span>
                    </span>
                  </button>
                  <Switch tone="sky" checked={on} onChange={() => setFilter({ ...filter, offCes: toggle(filter.offCes, ce.id) })} className="shrink-0">
                    <span className="sr-only">Use {ce.name_en}</span>
                  </Switch>
                </li>
              );
            })}
            <li className="pt-1">
              <button type="button" onClick={() => setEditing("new")} className="h-11 rounded-xl px-3 text-sm text-amber-200 hover:bg-white/[0.06] sm:h-10 sm:text-base">
                + Add a CE
              </button>
            </li>
          </ul>
        )}
      </div>
      <div className="space-y-1.5 border-t border-white/[0.06] pt-3">
        <button
          type="button"
          aria-expanded={excludedOpen}
          onClick={() => setExcludedOpen(open => !open)}
          className={`flex min-h-11 items-center gap-1.5 hover:text-gray-200 sm:min-h-8 ${HEADING}`}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={`h-3.5 w-3.5 transition-transform ${excludedOpen ? "rotate-90" : ""}`} aria-hidden>
            <path d="m9 6 6 6-6 6" />
          </svg>
          Excluded
          <span className="font-normal tracking-normal text-gray-500 normal-case tabular-nums"> · {excludedServants.length}</span>
        </button>
        {excludedOpen && (excludedServants.length === 0 ? (
          <p className="text-xs text-gray-500 sm:text-base">None</p>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {excludedServants.map(s => (
              <button
                key={s.id}
                type="button"
                onClick={() => bringBack(s.id)}
                title={`Bring back ${displayName(s, lang)}`}
                aria-label={`Bring back ${displayName(s, lang)}`}
                className="relative aspect-square w-full overflow-hidden rounded-lg border border-white/20 bg-black/50 opacity-60 hover:border-white/60 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
              >
                <Face servant={s} faceUrl={faceUrl} className="size-full" />
              </button>
            ))}
          </div>
        ))}
      </div>
    </section>
  );

  const partySection = traitData && (
    <section className="space-y-2" aria-busy={best.working}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className={`flex flex-wrap items-baseline gap-x-3 ${HEADING}`}>
          Best party
          {best.working && !best.loading && <span className="font-normal tracking-normal text-sky-300/80 normal-case">Updating…</span>}
        </h2>
        {party && (
          <button type="button" onClick={() => void toParty()} className="ml-auto h-11 rounded-xl bg-white/[0.06] px-4 text-sm text-gray-100 hover:bg-white/[0.1] sm:h-9 sm:text-base">
            To party
          </button>
        )}
      </div>
      {best.loading ? (
        <p className="text-sm text-gray-400 sm:text-base">Working out the best party…</p>
      ) : best.empty ? (
        <p className="text-sm text-gray-400 sm:text-base">No servants may be in the party with these filters.</p>
      ) : !top ? (
        <p className="text-sm text-amber-200/80 sm:text-base">The pinned servants alone are over the cost limit (or more than five are pinned).</p>
      ) : !party ? (
        <p className="text-sm text-gray-400 sm:text-base">No party gets a bond CE bonus with these servants, CEs and cost limit.</p>
      ) : (
        <div className={`transition-opacity ${best.working ? "opacity-60" : ""}`}>
          <PartyView
            parties={ranked}
            picked={ranked.indexOf(party)}
            onPick={setPicked}
            phone={phone}
            rows={rows}
            ceById={ceById}
            faceUrl={faceUrl}
            lang={lang}
            onSelect={onSelect}
            ces={usableCes}
            listedCes={listedCes}
            costLimit={settings.cost_limit}
          />
        </div>
      )}
    </section>
  );

  const running = <>{rows.length} in the running{hiddenCount > 0 && <span className="hidden sm:inline">, {hiddenCount} filtered out</span>}</>;
  const list = (
    // A screen's height at least: with few results the page would shorten, and the search jump down.
    <section className="min-h-dvh space-y-3 [overflow-anchor:none]" aria-label="My servants">
      {/* The search stays in view while scrolling, below the hub's bar on phones. */}
      <div className="sticky top-(--hub-top) z-10 -mx-4 flex items-center gap-3 border-b border-white/[0.06] bg-[#020618]/90 px-4 py-2 backdrop-blur sm:top-8 sm:pt-6 xl:mx-0 xl:rounded-b-xl xl:px-0">
        <SearchField value={search} onChange={setSearch} label="Find a servant" />
        <SearchCount widest={running}>{searching ? `${shownRows.length} found` : running}</SearchCount>
      </div>
      <div className="flex gap-2">
        <IconToggle label={`Hide bond ${MAX_BOND}`} pressed={filter.hideMax} onChange={hideMax => setFilter({ ...filter, hideMax })}>
          <BondGem level={11} fill={100} prismatic className="size-6 sm:size-7" />
        </IconToggle>
        <IconToggle label="No Lantern of Chaldea" pressed={filter.hideCapped} onChange={hideCapped => setFilter({ ...filter, hideCapped })}>
          <img src={lantern} alt="" className="size-7 sm:size-8" />
        </IconToggle>
      </div>

      {owned.size === 0 ? (
        <p className="text-sm text-gray-400 sm:text-base">No servants of yours yet.</p>
      ) : traitError ? (
        <p className="text-sm sm:text-base text-rose-300">Couldn't load the traits: {traitError}</p>
      ) : !traitData ? (
        <p className="text-sm text-gray-400 sm:text-base">Loading traits…</p>
      ) : shownRows.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-400 sm:text-base">
          {searching ? "None match." : "No servants left to farm with these filters."}
        </p>
      ) : (
        <ul className="divide-y divide-white/[0.05] rounded-xl border border-white/[0.06]">
          {shownRows.map(row => (
            <ServantRow
              key={row.servant.id}
              row={row}
              ces={listedCes}
              inParty={inParty.has(row.servant.id)}
              phone={phone}
              lang={lang}
              faceUrl={faceUrl}
              onSelect={onSelect}
              onPin={pin}
              onExclude={exclude}
            />
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="pt-2 pb-6">
      {ces !== null && ces.length > 0 ? (
        <div className="space-y-5 xl:grid xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:items-start xl:gap-8 xl:space-y-0 2xl:grid-cols-[minmax(0,32rem)_minmax(0,1fr)]">
          {/* Wide screens: stays in view while the list scrolls. */}
          <div className="space-y-5 xl:sticky xl:top-12 xl:max-h-[calc(100dvh-4rem)] xl:overflow-y-auto xl:overscroll-contain xl:pr-1">
            {setup}
            {partySection}
          </div>
          {list}
        </div>
      ) : (
        cesSection
      )}

      {editing && (
        <CeSheet
          ce={editing === "new" ? null : editing}
          nextPosition={(ces ?? []).reduce((max, c) => Math.max(max, c.position + 1), 0)}
          traits={traitData?.traits ?? null}
          traitError={traitError}
          byServant={traitData?.byServant ?? null}
          ownedIds={ownedIds}
          phone={phone}
          onSave={save}
          onDelete={remove}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

/** A servant's face in the list and the party: follows the screen's width (48px to 80px). */
const FACE_SIZE = "size-[clamp(3rem,3.4vw,5rem)]";

/**
 * The CEs a servant fits (of those worth showing), by their art; their names on hover. Their size
 * follows the screen's width: 36px on phones, about 46px at 1440, 72px from 2250.
 */
function FitIcons({ ces, fit, className = "" }: { ces: BondCe[]; fit: Set<number>; className?: string }) {
  return (
    <span className={`flex flex-wrap items-center gap-1 lg:gap-1.5 ${className}`}>
      {ces.filter(ce => fit.has(ce.id)).map(ce => (
        <span key={ce.id} title={ce.name_en}><CeIcon ce={ce} className="size-[clamp(2.25rem,3.2vw,4.5rem)]" /></span>
      ))}
    </span>
  );
}

function ServantRow({ row, ces, inParty, phone, lang, faceUrl, onSelect, onPin, onExclude }: {
  row: Row;
  ces: BondCe[];
  inParty: boolean;
  phone: boolean;
  lang: "en" | "jp";
  faceUrl: (path: string) => string;
  onSelect: (servant: ServantSummary) => void;
  onPin: (id: number) => void;
  onExclude: (id: number) => void;
}) {
  const { servant, owned: o, fit, pinned } = row;
  const name = displayName(servant, lang);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-2 py-2 sm:grid sm:grid-cols-[minmax(0,20rem)_minmax(0,1fr)_auto] 2xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)_auto] 2xl:px-3">
      <button type="button" onClick={() => onSelect(servant)} className="flex min-w-0 flex-1 items-center gap-3 text-left" title={`Open ${name}`}>
        <Face servant={servant} faceUrl={faceUrl} grand={o.grand} className={`${FACE_SIZE} ${pinned ? PINNED_RING : ""}`} />
        <span className="min-w-0">
          <span className="flex items-baseline gap-2">
            <span className="truncate text-sm text-gray-100 sm:text-base">{name}</span>
            {inParty && <span className="shrink-0 rounded bg-sky-400/15 px-1.5 text-xs text-sky-200 sm:text-sm">In party</span>}
          </span>
          <span className="block text-xs text-gray-400 tabular-nums sm:text-base">
            Bond {o.bond_level}
            {isCapped(o, servant.bond_growth) ? " · needs a Lantern" : o.bond_level < MAX_BOND && o.bond_points_left > 0 ? ` · ${o.bond_points_left.toLocaleString()} to go` : ""}
            <span className="text-gray-600"> · cost {servant.cost}</span>
          </span>
        </span>
      </button>
      <FitIcons ces={ces} fit={fit} className={phone ? "order-last basis-full pl-[3.75rem]" : ""} />
      <span className="flex items-center gap-1">
        <RowButton label={pinned ? "Unpin" : "Pin"} pressed={pinned} onClick={() => onPin(servant.id)}>
          <path d="M12 17v5M9 10.8V4h6v6.8l3 3.2v2H6v-2Z" />
        </RowButton>
        <RowButton label="Exclude" onClick={() => onExclude(servant.id)}>
          <path d="M6 6l12 12M18 6 6 18" />
        </RowButton>
      </span>
    </li>
  );
}

/**
 * The party: what it earns at the top (bond, and its cost), then the five servants (face and name),
 * then what each CE adds (ceBreakdown). No support: that's picked in the game. Laid out by the room
 * it has (container queries), not the screen; names truncate, so nothing runs into the next.
 */
function PartyView({ parties, picked, onPick, phone, rows, ces, listedCes, ceById, faceUrl, lang, onSelect, costLimit }: {
  /** The best parties, best first (one per set of CEs), and which is shown. */
  parties: Party[];
  picked: number;
  onPick: (index: number) => void;
  phone: boolean;
  rows: Row[];
  ceById: Map<number, BondCe>;
  faceUrl: (path: string) => string;
  lang: "en" | "jp";
  onSelect: (servant: ServantSummary) => void;
  /** My bond CEs that may be used: for the ones for every servant, used or not. */
  ces: BondCe[];
  /** The CEs worth showing by a servant (as in the list). */
  listedCes: BondCe[];
  costLimit: number;
}) {
  const party = parties[picked];
  const members = party.servants.map(id => rows.find(r => r.servant.id === id)!).filter(Boolean);
  const breakdown = ceBreakdown(party, members, ces, ceById);
  // Phones: no list; a swipe across the card shows the next or the previous one.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const step = (by: number) => onPick(Math.max(0, Math.min(parties.length - 1, picked + by)));
  const swipeable = phone && parties.length > 1;
  return (
    <div
      className={`@container space-y-4 rounded-xl border border-sky-300/20 bg-sky-400/[0.04] p-3 2xl:p-4 ${swipeable ? "touch-pan-y select-none" : ""}`}
      onTouchStart={swipeable ? e => { swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; } : undefined}
      onTouchEnd={swipeable ? e => {
        const from = swipe.current;
        swipe.current = null;
        if (!from) return;
        const dx = e.changedTouches[0].clientX - from.x;
        const dy = e.changedTouches[0].clientY - from.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
      } : undefined}
    >
      {/* Phones: which of them this is. */}
      {swipeable && (
        <div className="flex items-center justify-between gap-3" aria-live="polite">
          <span className="flex items-center gap-1.5" aria-hidden>
            {parties.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === picked ? "w-4 bg-sky-300" : "w-1.5 bg-white/20"}`} />)}
          </span>
          <span className="text-sm sm:text-base font-semibold text-gray-200 tabular-nums">{picked + 1} / {parties.length}</span>
        </div>
      )}

      {/* What it earns. */}
      <dl className="grid grid-cols-2 gap-2">
        <Stat label="Bond" value={partyBondText(party, rows, ceById)} strong />
        <Stat label="Cost" value={String(party.cost)} of={costLimit} />
      </dl>

      {/* Desktop: the ranked list to pick from. */}
      {!phone && parties.length > 1 && <Combinations parties={parties} picked={picked} onPick={onPick} rows={rows} ceById={ceById} costLimit={costLimit} />}

      <ul className="grid gap-2 @md:grid-cols-2 @3xl:grid-cols-5">
        {members.map(({ servant, pinned, fit, owned: o }) => (
          <li key={servant.id} className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => onSelect(servant)} title={`Open ${displayName(servant, lang)}`} className="shrink-0 rounded-lg">
              <Face servant={servant} faceUrl={faceUrl} grand={o.grand} className={`${FACE_SIZE} ${pinned ? PINNED_RING : ""}`} />
            </button>
            {/* The name, and under it the CEs it fits, as in the list. */}
            <span className="min-w-0 flex-1 space-y-1">
              <span className="block truncate text-sm text-gray-100 sm:text-base">{displayName(servant, lang)}</span>
              <FitIcons ces={listedCes} fit={fit} />
            </span>
          </li>
        ))}
      </ul>

      {/* What each CE adds, best first: the ones the party holds, and every CE for every servant,
          used or not (an unused one adds nothing). */}
      <ul className="space-y-2 border-t border-white/[0.06] pt-3">
        {breakdown.map(({ ce, fits: n, used, total }) => {
          return (
            <li key={ce.id} className="flex min-w-0 items-center gap-2.5">
              <CeIcon ce={ce} className="size-8 sm:size-9" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-gray-100 sm:text-base">{ce.name_en}</span>
                <span className="block text-xs text-gray-400 sm:text-base">{used ? "Fits" : "Unused · fits"} {n}</span>
              </span>
              <span className={`shrink-0 text-sm font-semibold tabular-nums sm:text-base ${total > 0 ? "text-emerald-300" : "text-gray-600"}`}>
                {bonusText(total, ce.bonus_type)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Desktop: the best parties as a ranked list, one row per set of CEs: its CEs, bond and cost. Equal
 * bond, equal rank (1, 1, 3…); a CE the first one doesn't hold is ringed. Click a row to show that
 * party. (Phones have no list: they swipe the party card.)
 */
function Combinations({ parties, picked, onPick, rows, ceById, costLimit }: {
  parties: Party[];
  picked: number;
  onPick: (index: number) => void;
  rows: Row[];
  ceById: Map<number, BondCe>;
  costLimit: number;
}) {
  const first = new Set(parties[0].ces);
  const ranks: number[] = [];
  parties.forEach((p, i) => ranks.push(i > 0 && p.score === parties[i - 1].score ? ranks[i - 1] : i + 1));
  return (
    <ol className="space-y-1" aria-label="Combinations">
      {parties.map((p, i) => {
        const held = p.ces.map(id => ceById.get(id)).filter((c): c is BondCe => !!c).sort((a, b) => a.position - b.position);
        return (
          <li key={p.ces.join()}>
            <button
              type="button"
              aria-pressed={i === picked}
              onClick={() => onPick(i)}
              className={`flex min-h-11 w-full min-w-0 items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors
                ${i === picked ? "bg-sky-400/15 ring-1 ring-sky-300/50" : "hover:bg-white/[0.05]"}`}
            >
              <span className="w-6 shrink-0 text-right text-sm text-gray-400 tabular-nums sm:text-base">{ranks[i]}</span>
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1 sm:gap-1.5">
                {held.map(ce => (
                  <span key={ce.id} title={ce.name_en} className={`rounded-md ${first.has(ce.id) ? "" : "ring-2 ring-amber-300/80"}`}>
                    <CeIcon ce={ce} className="size-8 sm:size-11 2xl:size-12" />
                  </span>
                ))}
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="block text-sm font-semibold text-emerald-300 sm:text-base">{partyBondText(p, rows, ceById)}</span>
                <span className="block text-xs text-gray-500 sm:text-base">{p.cost}/{costLimit}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** One of the party's numbers, in a tile; `strong`: the one that matters most. */
function Stat({ label, value, of, strong = false }: { label: string; value: string; of?: number; strong?: boolean }) {
  return (
    <div className={`min-w-0 rounded-lg px-3 py-2 ${strong ? "bg-emerald-400/10 ring-1 ring-emerald-300/30" : "bg-white/[0.04]"}`}>
      <dt className="truncate text-xs sm:text-sm font-semibold tracking-wide text-gray-400 uppercase">{label}</dt>
      <dd className={`truncate font-semibold tabular-nums ${strong ? "text-3xl text-emerald-300 2xl:text-4xl" : "text-2xl text-gray-100 2xl:text-3xl"}`}>
        {value}{of !== undefined && <span className="text-base font-normal text-gray-500 2xl:text-lg">/{of}</span>}
      </dd>
    </div>
  );
}

/** One line of the party's CE breakdown. */
interface CeShare {
  ce: BondCe;
  /** How many of the party it fits. */
  fits: number;
  /** Held by the party. */
  used: boolean;
  /** What it adds: a percent, or points (its bonus_type). */
  total: number;
}

/** The CEs the party holds and every CE for every servant, by what each adds. */
function ceBreakdown(party: Party, members: Row[], ces: BondCe[], ceById: Map<number, BondCe>): CeShare[] {
  const ids = new Set([...party.ces, ...ces.filter(c => c.for_all).map(c => c.id)]);
  return [...ids]
    .flatMap(id => {
      const ce = ceById.get(id);
      if (!ce) return [];
      const fits = members.filter(m => m.fit.has(id)).length;
      const used = party.ces.includes(id);
      return [{ ce, fits, used, total: used ? fits * ce.bonus : 0 }];
    })
    .sort((a, b) => b.total - a.total || b.fits - a.fits || a.ce.position - b.ce.position);
}

/** What a party's CEs add, as it's shown: "+120%", "+50 pts", or both ("+120% +50 pts"). */
function partyBondText(party: Party, rows: Row[], ceById: Map<number, BondCe>): string {
  const members = party.servants.map(id => rows.find(r => r.servant.id === id)).filter((r): r is Row => !!r);
  let percent = 0;
  let points = 0;
  for (const id of party.ces) {
    const ce = ceById.get(id);
    if (!ce) continue;
    const total = members.filter(m => m.fit.has(id)).length * ce.bonus;
    if (ce.bonus_type === "points") points += total;
    else percent += total;
  }
  const parts = [percent > 0 || points === 0 ? bonusText(percent, "percent") : null, points > 0 ? bonusText(points, "points") : null];
  return parts.filter(Boolean).join(" ");
}

/** A servant's face; my Grand Servant's with a blue border (inside the face, so a pin's ring still shows around it). */
function Face({ servant, faceUrl, className, grand = false }: { servant: ServantSummary; faceUrl: (path: string) => string; className: string; grand?: boolean }) {
  const border = grand ? "outline-2 -outline-offset-2 outline-sky-400" : "";
  return servant.face_path
    ? <ThumbHashImage src={faceUrl(servant.face_path)} placeholderUrl={thumbHashUrl(servant.face_thumbhash)} alt="" loading="lazy" className={`${className} ${border} shrink-0 rounded-lg`} />
    : <span className={`${className} block shrink-0 rounded-lg bg-white/[0.05]`} />;
}

/** Pin and exclude: 44px on phones, smaller where there's a mouse. */
function RowButton({ label, pressed, onClick, children }: { label: string; pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      className={`flex h-11 w-11 items-center justify-center rounded-lg border transition-colors sm:h-9 sm:w-9
        ${pressed ? "border-white/70 bg-white/15 text-white" : "border-white/10 text-gray-400 hover:border-white/30 hover:text-gray-100"}`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

