// The bond CE check (/m/fgo/bond): my bond CEs, and a table of my servants still worth farming
// against them: which CEs each one fits, and how many. Tap a servant for its sheet, a CE to change it.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Account, HostServices } from "@reavir/module-contract";
import type { OwnedServant, ServantSummary } from "../api/catalog";
import { createBondCes, deleteBondCe, listBondCes, updateBondCe, type BondCe, type BondCeDraft } from "../api/bondCes";
import type { TraitData } from "../api/traits";
import { L, useLang } from "../i18n/lang";
import { displayName } from "../servants/filter";
import { CeEditor } from "./CeEditor";
import { fits, isCapped, isMaxBond, MAX_BOND, STARTER_CES } from "./check";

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
  /** The servants the list's filters let through: the table shows only those. */
  shownIds: Set<number>;
}

type SortKey = "total" | "bond" | "name" | number;

/** Hiding servants at bond 16 / waiting for a material is remembered on the device. */
const HIDE_KEY = "fgo:bond-hide";

function loadHide(): { max: boolean; capped: boolean } {
  try { return { max: true, capped: true, ...JSON.parse(localStorage.getItem(HIDE_KEY) ?? "{}") }; } catch { return { max: true, capped: true }; }
}

export function BondPage({ account, host, phone, servants, owned, traitData, traitError, onWantTraits, faceUrl, onSelect, shownIds }: BondPageProps) {
  const { supabase } = account;
  const { lang } = useLang();
  const [ces, setCes] = useState<BondCe[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<BondCe | "new" | null>(null);
  const [hide, setHideState] = useState(loadHide);
  const [sort, setSort] = useState<{ key: SortKey; descending: boolean }>({ key: "total", descending: true });
  const [cesOpen, setCesOpen] = useState(false);

  useEffect(() => { onWantTraits(); }, [onWantTraits]);

  useEffect(() => {
    let active = true;
    listBondCes(supabase)
      .then(list => active && setCes(list))
      .catch(error => active && setLoadError(error.message));
    return () => { active = false; };
  }, [supabase]);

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

  // My servants still worth farming, each with the CEs it fits.
  const rows = useMemo(() => {
    if (!traitData || !ces) return [];
    const list = [...owned.values()]
      .filter(o => shownIds.has(o.servant_id) && !(hide.max && isMaxBond(o)) && !(hide.capped && isCapped(o)))
      .flatMap(o => {
        const servant = byId.get(o.servant_id);
        if (!servant) return [];
        const traits = traitData.byServant.get(o.servant_id);
        const fit = new Set(ces.filter(ce => fits(traits, ce.conditions)).map(ce => ce.id));
        return [{ servant, owned: o, fit }];
      });
    const value = (r: (typeof list)[number]): number | string =>
      sort.key === "total" ? r.fit.size
        : sort.key === "bond" ? r.owned.bond_level
          : sort.key === "name" ? displayName(r.servant, lang)
            : r.fit.has(sort.key) ? 1 : 0;
    const sign = sort.descending ? -1 : 1;
    return list.sort((a, b) => {
      const va = value(a), vb = value(b);
      const c = typeof va === "string" ? va.localeCompare(vb as string) : va - (vb as number);
      return sign * c || b.fit.size - a.fit.size || a.servant.collection_no - b.servant.collection_no;
    });
  }, [traitData, ces, owned, hide, byId, sort, lang, shownIds]);

  const sortBy = (key: SortKey) => setSort(s => ({ key, descending: s.key === key ? !s.descending : key !== "name" }));
  const arrow = (key: SortKey) => (sort.key === key ? (sort.descending ? " ↓" : " ↑") : "");

  const hiddenCount = owned.size - rows.length;

  return (
    <div className="space-y-5 pt-2 pb-6">
      <p className="text-sm text-gray-400">
        Bond CEs give more bond to servants with certain traits. Which of your servants each one fits, for the ones still
        worth farming.
      </p>

      {/* My CEs */}
      <section className="space-y-2">
        {/* Collapsed until wanted: the table is what's looked at most. Open when there are none yet. */}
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
            Couldn't load your bond CEs: {loadError}. (Is the migration <code>20261210120000_fgo_bond_ces.sql</code> applied?)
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
        {ces !== null && ces.length > 0 && cesOpen && (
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
              </button>
            ))}
            <button type="button" onClick={() => setEditing("new")} className="h-10 rounded-xl px-3 text-sm text-amber-200 hover:bg-white/[0.06]">
              + Add a CE
            </button>
          </div>
        )}
      </section>

      {/* The check */}
      {ces !== null && ces.length > 0 && (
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
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/[0.06]">
              <table className="w-full border-collapse text-sm">
                <thead className="bg-white/[0.03] text-gray-400">
                  <tr>
                    <th className="px-2 py-2 text-left font-medium">
                      <button type="button" onClick={() => sortBy("name")} className="hover:text-white">Servant{arrow("name")}</button>
                      {" · "}
                      <button type="button" onClick={() => sortBy("bond")} className="hover:text-white">Bond{arrow("bond")}</button>
                    </th>
                    {ces.map(ce => (
                      <th key={ce.id} className="w-10 px-1 py-2">
                        <button type="button" onClick={() => sortBy(ce.id)} title={`${ce.name_en}: sort by it`} aria-label={`Sort by ${ce.name_en}`} className="relative mx-auto block">
                          <CeIcon ce={ce} className={`h-8 w-8 ${sort.key === ce.id ? "ring-2 ring-amber-300" : ""}`} />
                        </button>
                      </th>
                    ))}
                    <th className="w-12 px-2 py-2 text-right font-medium">
                      <button type="button" onClick={() => sortBy("total")} className="hover:text-white">Σ{arrow("total")}</button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ servant, owned: o, fit }) => (
                    <tr key={servant.id} className="border-t border-white/[0.05]">
                      <td className="px-2 py-1.5">
                        <button type="button" onClick={() => onSelect(servant)} className="flex min-w-0 items-center gap-2 text-left hover:text-white">
                          {servant.face_path
                            ? <img src={faceUrl(servant.face_path)} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-lg" />
                            : <span className="h-10 w-10 shrink-0 rounded-lg bg-white/[0.05]" />}
                          <span className="min-w-0">
                            {!phone && <span className="block truncate text-gray-100">{displayName(servant, lang)}</span>}
                            <span className="block text-xs text-gray-400 tabular-nums">
                              {phone ? "" : "Bond "}{o.bond_level}
                              {isCapped(o) ? " · needs a material" : o.bond_level < MAX_BOND && o.bond_points_left > 0 ? ` · ${o.bond_points_left.toLocaleString()} to go` : ""}
                            </span>
                          </span>
                        </button>
                      </td>
                      {ces.map(ce => (
                        <td key={ce.id} className="px-1 py-1.5 text-center">
                          {fit.has(ce.id)
                            ? <span className="inline-block h-3 w-3 rounded-full bg-amber-300" aria-label={`${ce.name_en}: fits`} />
                            : <span className="text-gray-700" aria-label={`${ce.name_en}: doesn't fit`}>–</span>}
                        </td>
                      ))}
                      <td className="px-2 py-1.5 text-right font-semibold text-gray-100 tabular-nums">{fit.size}</td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr><td colSpan={ces.length + 2} className="px-3 py-6 text-center text-gray-400">No servants left to farm with these switches.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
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

function CeIcon({ ce, className }: { ce: BondCe; className: string }) {
  return ce.face_url
    ? <img src={ce.face_url} alt="" loading="lazy" className={`${className} shrink-0 rounded-md bg-white/[0.04]`} />
    : <span className={`${className} flex shrink-0 items-center justify-center rounded-md bg-white/[0.08] text-xs text-gray-300`}>{ce.name_en[0]}</span>;
}
