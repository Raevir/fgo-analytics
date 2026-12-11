// The bond CE party (/m/fgo/bond): my bond CEs, the five of my servants and the CEs among them
// that earn the most bond within the party's cost (party.ts), what to look for on a support, and
// the list of my servants still worth farming with the CEs each fits. Servants can be pinned
// (always in the party, top of the list) or excluded (never in it, shown as faces to bring back).
// Tap a servant for its sheet, a CE to change it.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Account, HostServices } from "@reavir/module-contract";
import type { OwnedServant, ServantSummary } from "../api/catalog";
import {
  createBondCes, DEFAULT_BOND_SETTINGS, deleteBondCe, listBondCes, loadBondSettings, lookUpCe, saveBondSettings, updateBondCe,
  type BondCe, type BondCeDraft, type BondSettings,
} from "../api/bondCes";
import type { TraitData } from "../api/traits";
import { L, useLang } from "../i18n/lang";
import { displayName } from "../servants/filter";
import { NumberField } from "../ui/Stepper";
import { CeEditor } from "./CeEditor";
import { fits, isCapped, isMaxBond, MAX_BOND, STARTER_CES } from "./check";
import { bestParty, supportCes, type PartyServant } from "./party";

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
  /** The servants the list's filters let through: only those are candidates (pinned ones always). */
  shownIds: Set<number>;
}

/** Hiding servants at bond 16 / waiting for a material is remembered on the device. */
const HIDE_KEY = "fgo:bond-hide";
/** The cost limit is saved this long after the last keystroke. */
const SAVE_DELAY_MS = 600;

function loadHide(): { max: boolean; capped: boolean } {
  try { return { max: true, capped: true, ...JSON.parse(localStorage.getItem(HIDE_KEY) ?? "{}") }; } catch { return { max: true, capped: true }; }
}

/** A pinned servant's face: a white ring with a dark gap, which shows on light and dark art alike. */
const PINNED_RING = "ring-2 ring-white ring-offset-2 ring-offset-gray-950";

export function BondPage({ account, host, phone, servants, owned, traitData, traitError, onWantTraits, faceUrl, onSelect, shownIds }: BondPageProps) {
  const { supabase } = account;
  const { lang } = useLang();
  const [ces, setCes] = useState<BondCe[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<BondCe | "new" | null>(null);
  const [hide, setHideState] = useState(loadHide);
  const [cesOpen, setCesOpen] = useState(false);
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

  // CEs added before costs were kept: their cost looked up on Atlas once, and saved.
  const lookedUp = useRef(new Set<number>());
  useEffect(() => {
    for (const ce of ces ?? []) {
      if (ce.cost !== null || ce.collection_no === null || lookedUp.current.has(ce.id)) continue;
      lookedUp.current.add(ce.id);
      lookUpCe(ce.collection_no)
        .then(found => {
          if (!found) return;
          const withCost = { ...ce, cost: found.cost };
          setCes(list => (list ?? []).map(c => (c.id === ce.id ? withCost : c)));
          return updateBondCe(supabase, withCost);
        })
        .catch(() => { /* tried again next time the page opens */ });
    }
  }, [ces, supabase]);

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

  const setHide = (next: typeof hide) => {
    setHideState(next);
    try { localStorage.setItem(HIDE_KEY, JSON.stringify(next)); } catch { /* not remembered */ }
  };

  const save = useCallback(async (draft: BondCeDraft, id: number | null) => {
    try {
      if (id === null) {
        const [made] = await createBondCes(supabase, [draft]);
        setCes(list => [...(list ?? []), made]);
      } else {
        const changed = { ...draft, id };
        await updateBondCe(supabase, changed);
        setCes(list => (list ?? []).map(c => (c.id === id ? changed : c)));
      }
      setEditing(null);
    } catch (error) {
      host.toast(`Couldn't save ${draft.name_en}: ${error instanceof Error ? error.message : error}`, "error");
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

  // My servants still worth farming (and the pinned ones, whatever the switches say), each with the
  // CEs it fits; excluded ones left out. Pinned first, then by how many CEs fit.
  const rows = useMemo(() => {
    if (!traitData || !ces) return [];
    const pinned = new Set(settings.pinned);
    const excluded = new Set(settings.excluded);
    return [...owned.values()]
      .filter(o => !excluded.has(o.servant_id))
      .filter(o => pinned.has(o.servant_id) || (shownIds.has(o.servant_id) && !(hide.max && isMaxBond(o)) && !(hide.capped && isCapped(o))))
      .flatMap(o => {
        const servant = byId.get(o.servant_id);
        if (!servant) return [];
        const traits = traitData.byServant.get(o.servant_id);
        const fit = new Set(ces.filter(ce => fits(traits, ce.conditions, ce.for_all)).map(ce => ce.id));
        return [{ servant, owned: o, fit, pinned: pinned.has(o.servant_id) }];
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.fit.size - a.fit.size || a.servant.collection_no - b.servant.collection_no);
  }, [traitData, ces, owned, hide, byId, shownIds, settings]);

  // The best party from them. CEs whose cost isn't known yet count as free until it is.
  const candidates: PartyServant[] = useMemo(() => rows.map(r => ({ id: r.servant.id, cost: r.servant.cost, fits: r.fit, grand: r.owned.grand })), [rows]);
  const partyCes = useMemo(() => (ces ?? []).map(c => ({ id: c.id, cost: c.cost ?? 0, bonus: c.bonus, supportBonus: c.support_bonus ?? c.bonus })), [ces]);
  const party = useMemo(
    () => (candidates.length
      ? bestParty(candidates, partyCes, settings.cost_limit, {
        pinned: settings.pinned.filter(id => candidates.some(c => c.id === id)),
        grandBattle: settings.grand_battle,
      })
      : null),
    [candidates, partyCes, settings],
  );
  const forSupport = useMemo(() => (party ? supportCes(party, candidates, partyCes) : []), [party, candidates, partyCes]);
  const inParty = new Set(party?.servants ?? []);

  const hiddenCount = owned.size - rows.length - settings.excluded.filter(id => owned.has(id)).length;
  const excludedServants = settings.excluded.map(id => byId.get(id)).filter((s): s is ServantSummary => !!s && owned.has(s.id));

  return (
    <div className="space-y-5 pt-2 pb-6">
      {/* My CEs */}
      <section className="space-y-2">
        {/* Collapsed until wanted. */}
        <h2>
          <button
            type="button"
            aria-expanded={cesOpen}
            onClick={() => setCesOpen(o => !o)}
            className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-gray-400 uppercase hover:text-gray-200"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={`h-3.5 w-3.5 transition-transform ${cesOpen ? "rotate-90" : ""}`} aria-hidden>
              <path d="m9 6 6 6-6 6" />
            </svg>
            My bond CEs{ces && ces.length > 0 && <span className="font-normal tracking-normal text-gray-500 normal-case tabular-nums"> · {ces.length}</span>}
          </button>
        </h2>
        {loadError && (
          <p className="text-sm text-rose-300">
            Couldn't load your bond CEs: {loadError}. (Are the FGO migrations applied?)
          </p>
        )}
        {!loadError && ces === null && <p className="text-sm text-gray-400">Loading…</p>}
        {ces !== null && ces.length === 0 && (
          <div className="space-y-3 rounded-xl bg-white/[0.03] p-4">
            <p className="text-sm text-gray-300">No bond CEs yet. Add the seven the old app had, or one by its number.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={addStarters} className="h-10 rounded-xl bg-amber-400/20 px-4 text-sm font-semibold text-amber-100 ring-1 ring-amber-300/60 hover:bg-amber-400/30">
                Add the old app's seven
              </button>
              <button type="button" onClick={() => setEditing("new")} className="h-10 rounded-xl bg-white/[0.06] px-4 text-sm text-gray-100 hover:bg-white/[0.1]">
                Add a CE
              </button>
            </div>
          </div>
        )}
        {/* Phones: the CEs' art only, in equal squares (names as tooltips). */}
        {ces !== null && ces.length > 0 && cesOpen && phone && (
          <div className="flex flex-wrap gap-2">
            {ces.map(ce => (
              <button key={ce.id} type="button" onClick={() => setEditing(ce)} title={ce.name_en} aria-label={`Change ${ce.name_en}`} className="rounded-lg">
                <CeIcon ce={ce} className="h-12 w-12" />
              </button>
            ))}
            <button
              type="button"
              onClick={() => setEditing("new")}
              aria-label="Add a CE"
              className="flex h-12 w-12 items-center justify-center rounded-lg border border-dashed border-amber-300/40 text-xl text-amber-200 hover:bg-white/[0.06]"
            >
              +
            </button>
          </div>
        )}
        {ces !== null && ces.length > 0 && cesOpen && !phone && (
          <div className="flex flex-wrap gap-2">
            {ces.map(ce => (
              <button
                key={ce.id}
                type="button"
                onClick={() => setEditing(ce)}
                title={`Change ${ce.name_en}`}
                className="flex items-center gap-2 rounded-xl bg-white/[0.04] py-1 pr-3 pl-1 text-left text-sm text-gray-200 hover:bg-white/[0.08]"
              >
                <CeIcon ce={ce} className="h-8 w-8" />
                <span className="max-w-40 truncate"><L en={ce.name_en} jp={ce.name_jp} /></span>
                {ce.cost !== null && <span className="text-xs text-gray-500 tabular-nums">{ce.cost}</span>}
              </button>
            ))}
            <button type="button" onClick={() => setEditing("new")} className="h-10 rounded-xl px-3 text-sm text-amber-200 hover:bg-white/[0.06]">
              + Add a CE
            </button>
          </div>
        )}
      </section>

      {ces !== null && ces.length > 0 && (
        <>
          {/* Setup: the cost limit, and who's left out. */}
          {/* Side by side from 640px; on phones the excluded ones under the limit, at full width. */}
          <section className="flex flex-col gap-3 rounded-xl bg-white/[0.03] p-3 sm:flex-row sm:items-start sm:gap-8">
            <div className="sm:w-56 sm:shrink-0">
              <NumberField
                label="Cost limit"
                value={settings.cost_limit}
                min={0}
                max={999}
                onChange={cost_limit => changeSettings({ ...settings, cost_limit }, SAVE_DELAY_MS)}
              />
              <label className="mt-2 flex items-center gap-2 text-sm text-gray-300">
                <input
                  type="checkbox"
                  checked={settings.grand_battle}
                  onChange={e => changeSettings({ ...settings, grand_battle: e.target.checked })}
                  className="h-4 w-4 accent-sky-400"
                />
                Grand Battle
              </label>
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-sm text-gray-300">Excluded</p>
              {excludedServants.length === 0 ? (
                <p className="text-xs text-gray-500">None</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {excludedServants.map(s => (
                    <button key={s.id} type="button" onClick={() => bringBack(s.id)} title={`Bring back ${displayName(s, lang)}`} aria-label={`Bring back ${displayName(s, lang)}`} className="rounded-lg opacity-60 hover:opacity-100">
                      <Face servant={s} faceUrl={faceUrl} className="h-10 w-10" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* The best party. */}
          {traitData && (
            <section className="space-y-2">
              <h2 className="flex flex-wrap items-baseline gap-x-3 text-xs font-semibold tracking-wide text-gray-400 uppercase">
                Best party
                {party && party.score > 0 && (
                  <span className="font-normal tracking-normal normal-case">
                    <span className="text-gray-200">+{party.score}% bond</span>
                    <span className="text-gray-500"> ({bonusCount(party, rows)})</span>
                    {party.support && <span className="text-gray-500"> · +{party.own}% and +{party.support.bonus}% from a support</span>}
                    <span className="text-gray-500"> · cost </span>
                    <span className="text-gray-200 tabular-nums">{party.cost}</span>
                    <span className="text-gray-500 tabular-nums">/{settings.cost_limit}</span>
                  </span>
                )}
              </h2>
              {!party ? (
                <p className="text-sm text-amber-200/80">The pinned servants alone are over the cost limit (or more than five are pinned).</p>
              ) : party.score === 0 ? (
                <p className="text-sm text-gray-400">No party gets a bond CE bonus with these servants and this cost limit.</p>
              ) : (
                <PartyView
                  party={party}
                  rows={rows}
                  ceById={ceById}
                  faceUrl={faceUrl}
                  lang={lang}
                  onSelect={onSelect}
                  forSupport={forSupport.map(s => ({ ce: ceById.get(s.id)!, fits: s.fits, bonus: s.bonus })).filter(s => s.ce)}
                  grandBattle={settings.grand_battle}
                />
              )}
            </section>
          )}

          {/* The list. */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-gray-300">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={hide.max} onChange={e => setHide({ ...hide, max: e.target.checked })} className="h-4 w-4 accent-amber-400" />
                Hide bond {MAX_BOND}
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={hide.capped} onChange={e => setHide({ ...hide, capped: e.target.checked })} className="h-4 w-4 accent-amber-400" />
                Hide those waiting for a material
              </label>
              <span className="text-gray-500 tabular-nums">
                {rows.length} shown{hiddenCount > 0 ? `, ${hiddenCount} hidden` : ""}
              </span>
            </div>

            {owned.size === 0 ? (
              <p className="text-sm text-gray-400">Add the servants you own in the Servants tab (open one, then "Add to my servants").</p>
            ) : traitError ? (
              <p className="text-sm text-rose-300">Couldn't load the traits: {traitError}</p>
            ) : !traitData ? (
              <p className="text-sm text-gray-400">Loading traits…</p>
            ) : rows.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-400">No servants left to farm with these switches and filters.</p>
            ) : (
              <ul className="divide-y divide-white/[0.05] rounded-xl border border-white/[0.06]">
                {rows.map(({ servant, owned: o, fit, pinned }) => (
                  <li key={servant.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-2 py-2">
                    <button type="button" onClick={() => onSelect(servant)} className="flex min-w-0 flex-1 items-center gap-3 text-left" title={`Open ${displayName(servant, lang)}`}>
                      <Face servant={servant} faceUrl={faceUrl} grand={o.grand} className={`h-11 w-11 ${pinned ? PINNED_RING : ""}`} />
                      <span className="min-w-0">
                        <span className="flex items-baseline gap-2">
                          <span className="truncate text-sm text-gray-100">{displayName(servant, lang)}</span>
                          {inParty.has(servant.id) && <span className="shrink-0 rounded bg-sky-400/15 px-1.5 text-[11px] text-sky-200">In party</span>}
                        </span>
                        <span className="block text-xs text-gray-400 tabular-nums">
                          Bond {o.bond_level}
                          {isCapped(o) ? " · needs a material" : o.bond_level < MAX_BOND && o.bond_points_left > 0 ? ` · ${o.bond_points_left.toLocaleString()} to go` : ""}
                          <span className="text-gray-600"> · cost {servant.cost}</span>
                        </span>
                      </span>
                    </button>
                    {/* The CEs it fits, by their art; their names on hover. */}
                    <span className={`flex items-center gap-1 ${phone ? "order-last basis-full pl-14" : ""}`}>
                      {(ces ?? []).filter(ce => fit.has(ce.id)).map(ce => (
                        <span key={ce.id} title={ce.name_en}><CeIcon ce={ce} className="h-7 w-7" /></span>
                      ))}
                      {fit.size === 0 && <span className="text-xs text-gray-600">No bond CE fits</span>}
                    </span>
                    <span className="flex items-center gap-1">
                      <RowButton label={pinned ? "Unpin: no longer always in the party" : "Pin: always in the party"} pressed={pinned} onClick={() => pin(servant.id)}>
                        <path d="M12 17v5M9 10.8V4h6v6.8l3 3.2v2H6v-2Z" />
                      </RowButton>
                      <RowButton label="Exclude: never in the party" onClick={() => exclude(servant.id)}>
                        <path d="M6 6l12 12M18 6 6 18" />
                      </RowButton>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {editing && (
        <CeEditor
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

/**
 * The party: each servant with the CE it holds (one per CE, on a servant it fits where possible;
 * where it sits doesn't change the bonus, only the cost), then what to look for on a support.
 */
function PartyView({ party, rows, ceById, faceUrl, lang, onSelect, forSupport, grandBattle }: {
  party: NonNullable<ReturnType<typeof bestParty>>;
  rows: { servant: ServantSummary; owned: OwnedServant; fit: Set<number>; pinned: boolean }[];
  grandBattle: boolean;
  ceById: Map<number, BondCe>;
  faceUrl: (path: string) => string;
  lang: "en" | "jp";
  onSelect: (servant: ServantSummary) => void;
  forSupport: { ce: BondCe; fits: number; bonus: number }[];
}) {
  const members = party.servants.map(id => rows.find(r => r.servant.id === id)!).filter(Boolean);
  // Who holds which CE: one each, a member it fits first; then the rest in Grands' second (free) slots.
  const held = new Map<number, number[]>(members.map(m => [m.servant.id, []]));
  for (const ceId of party.ces) {
    const empty = members.filter(m => held.get(m.servant.id)!.length === 0);
    const grandWithRoom = members.filter(m => m.owned.grand && grandBattle && held.get(m.servant.id)!.length === 1);
    const pick = empty.find(m => m.fit.has(ceId)) ?? empty[0] ?? grandWithRoom.find(m => m.fit.has(ceId)) ?? grandWithRoom[0];
    if (pick) held.get(pick.servant.id)!.push(ceId);
  }
  const fitsInParty = (ceId: number) => members.filter(m => m.fit.has(ceId)).length;
  const chosen = party.support?.ces ?? [];
  return (
    <div className="space-y-3 rounded-xl border border-sky-300/20 bg-sky-400/[0.04] p-3">
      <ul className="grid gap-2 sm:grid-cols-5">
        {members.map(({ servant, fit, pinned, owned: o }) => {
          const mine = held.get(servant.id)!.map(id => ceById.get(id)).filter((c): c is BondCe => !!c);
          const bonuses = party.ces.filter(id => fit.has(id));
          const percent = bonuses.reduce((n, id) => n + (ceById.get(id)?.bonus ?? 0), 0);
          return (
            <li key={servant.id} className="flex items-center gap-2 sm:flex-col sm:items-start">
              <button type="button" onClick={() => onSelect(servant)} title={`Open ${displayName(servant, lang)}`} className="shrink-0">
                <Face servant={servant} faceUrl={faceUrl} grand={o.grand} className={`h-12 w-12 ${pinned ? PINNED_RING : ""}`} />
              </button>
              <span className="min-w-0 space-y-0.5">
                <span className="block truncate text-sm text-gray-100">{displayName(servant, lang)}</span>
                <span className="block text-xs text-gray-400">
                  +{percent}% ({bonuses.length}) · cost {servant.cost + (mine[0]?.cost ?? 0)}
                </span>
                {mine.length === 0 && <span className="block text-xs text-gray-600">No CE</span>}
                {mine.map((ce, i) => (
                  <span key={ce.id} className="flex items-center gap-1.5 text-xs text-gray-300" title={`Holds ${ce.name_en}: fits ${fitsInParty(ce.id)} in the party`}>
                    <CeIcon ce={ce} className="h-6 w-6" />
                    <span className="truncate">{ce.name_en}</span>
                    {i === 1 && <span className="shrink-0 rounded bg-sky-400/15 px-1 text-[10px] text-sky-200">free</span>}
                  </span>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      {/* The support: the CEs to look for (counted in the score: one, or two on a Grand in a Grand
          Battle; a duplicate of one here counts again), then other choices by what they'd add. */}
      {party.support && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/[0.06] pt-2 text-xs text-gray-400">
          <span>{chosen.length > 1 ? "On a Grand support:" : "On a support:"}</span>
          {[...chosen, ...forSupport.filter(s => !chosen.some(c => c.id === s.ce.id)).map(s => ({ id: s.ce.id, fits: s.fits, bonus: s.bonus }))].slice(0, chosen.length + 4).map(({ id, fits: n, bonus }, i) => {
            const ce = ceById.get(id);
            if (!ce) return null;
            const counted = i < chosen.length;
            return (
              <span
                key={id}
                title={counted ? "Counted in the party's bonuses" : undefined}
                className={`inline-flex items-center gap-1 rounded-md py-0.5 pr-2 pl-0.5 ${counted ? "bg-emerald-400/15 text-emerald-100 ring-1 ring-emerald-300/40" : "bg-white/[0.05] text-gray-300"}`}
              >
                <CeIcon ce={ce} className="h-5 w-5" />
                {ce.name_en} <span className={counted ? "text-emerald-300" : "text-gray-500"}>+{bonus}% ({n})</span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** How many bonuses make a party's percent: each fitting (servant, CE), the support's too. */
function bonusCount(party: NonNullable<ReturnType<typeof bestParty>>, rows: { servant: ServantSummary; fit: Set<number> }[]): number {
  const members = rows.filter(r => party.servants.includes(r.servant.id));
  return members.reduce((n, m) => n + party.ces.filter(id => m.fit.has(id)).length, 0) + (party.support?.ces.reduce((n, c) => n + c.fits, 0) ?? 0);
}

/** A servant's face; my Grand Servant's with a blue border (inside the face, so a pin's ring still shows around it). */
function Face({ servant, faceUrl, className, grand = false }: { servant: ServantSummary; faceUrl: (path: string) => string; className: string; grand?: boolean }) {
  const border = grand ? "outline-2 -outline-offset-2 outline-sky-400" : "";
  return servant.face_path
    ? <img src={faceUrl(servant.face_path)} alt="" loading="lazy" className={`${className} ${border} shrink-0 rounded-lg`} />
    : <span className={`${className} block shrink-0 rounded-lg bg-white/[0.05]`} />;
}

function RowButton({ label, pressed, onClick, children }: { label: string; pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors
        ${pressed ? "border-white/70 bg-white/15 text-white" : "border-white/10 text-gray-400 hover:border-white/30 hover:text-gray-100"}`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

function CeIcon({ ce, className }: { ce: BondCe; className: string }) {
  return ce.face_url
    ? <img src={ce.face_url} alt="" loading="lazy" className={`${className} shrink-0 rounded-md bg-white/[0.04]`} />
    : <span className={`${className} flex shrink-0 items-center justify-center rounded-md bg-white/[0.08] text-xs text-gray-300`}>{ce.name_en[0]}</span>;
}
