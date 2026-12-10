// Adding or changing a bond CE: look it up on Atlas by its number (name, icon, and the conditions
// when Atlas lists them), then set who it's for as groups of traits. A dialog on desktop, a bottom
// sheet on phones.
import { useMemo, useState } from "react";
import { lookUpCe, type BondCe, type BondCeDraft, type ConditionGroup } from "../api/bondCes";
import type { Trait } from "../api/traits";
import { BottomSheet } from "../ui/BottomSheet";
import { Dialog } from "../ui/Dialog";
import { ModeSwitch, TraitPicker } from "../servants/TraitPicker";
import { fits } from "./check";

interface CeEditorProps {
  /** The CE to change; null to add one. */
  ce: BondCe | null;
  /** Where a new one goes in the list. */
  nextPosition: number;
  traits: Trait[] | null;
  traitError: string | null;
  /** Each servant's traits, and which servants are mine: for "fits N of your servants". */
  byServant: Map<number, Set<number>> | null;
  ownedIds: number[];
  phone: boolean;
  onSave: (draft: BondCeDraft, id: number | null) => void;
  onDelete?: (ce: BondCe) => void;
  onClose: () => void;
}

type Lookup = { status: "idle" | "loading" | "missing" } | { status: "found"; detail: string | null } | { status: "error"; message: string };

const input = "h-10 w-full min-w-0 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-gray-100 placeholder:text-gray-500 focus:border-amber-300/60 focus:outline-none";

export function CeEditor({ ce, nextPosition, traits, traitError, byServant, ownedIds, phone, onSave, onDelete, onClose }: CeEditorProps) {
  const [number, setNumber] = useState(ce?.collection_no ? String(ce.collection_no) : "");
  const [collectionNo, setCollectionNo] = useState<number | null>(ce?.collection_no ?? null);
  const [nameEn, setNameEn] = useState(ce?.name_en ?? "");
  const [nameJp, setNameJp] = useState<string | null>(ce?.name_jp ?? null);
  const [faceUrl, setFaceUrl] = useState<string | null>(ce?.face_url ?? null);
  const [groups, setGroups] = useState<ConditionGroup[]>(ce?.conditions ?? []);
  const [lookup, setLookup] = useState<Lookup>({ status: "idle" });
  /** The group whose trait picker is open. */
  const [picking, setPicking] = useState<number | null>(ce ? null : 0);

  const look = async () => {
    const n = Number.parseInt(number, 10);
    if (!Number.isFinite(n) || n <= 0) return;
    setLookup({ status: "loading" });
    try {
      const found = await lookUpCe(n);
      if (!found) { setLookup({ status: "missing" }); return; }
      setCollectionNo(found.collection_no);
      setNameEn(found.name_en);
      setNameJp(found.name_jp);
      setFaceUrl(found.face_url);
      // Atlas's conditions only where none are set yet: never over mine.
      if (groups.every(g => g.traits.length === 0) && found.conditions.length > 0) {
        setGroups(found.conditions);
        setPicking(null);
      }
      setLookup({ status: "found", detail: found.detail });
    } catch (error) {
      setLookup({ status: "error", message: error instanceof Error ? error.message : String(error) });
    }
  };

  const shownGroups = groups.length > 0 ? groups : [{ mode: "any" as const, traits: [] }];
  const setGroup = (i: number, group: ConditionGroup) => setGroups(shownGroups.map((g, j) => (j === i ? group : g)));
  const removeGroup = (i: number) => { setGroups(shownGroups.filter((_, j) => j !== i)); setPicking(null); };
  const addGroup = () => { setGroups([...shownGroups, { mode: "any", traits: [] }]); setPicking(shownGroups.length); };
  const traitName = (id: number) => traits?.find(t => t.id === id)?.name ?? `Trait ${id}`;

  const conditions = shownGroups.filter(g => g.traits.length > 0);
  const fitting = useMemo(
    () => (byServant ? ownedIds.filter(id => fits(byServant.get(id), conditions)).length : null),
    [byServant, ownedIds, conditions],
  );

  const save = () => {
    if (!nameEn.trim()) return;
    onSave({
      collection_no: collectionNo,
      name_en: nameEn.trim(),
      name_jp: nameJp,
      face_url: faceUrl,
      conditions,
      position: ce?.position ?? nextPosition,
    }, ce?.id ?? null);
  };

  const title = ce ? `Change ${ce.name_en}` : "Add a bond CE";
  const body = (
    <div className={`space-y-5 ${phone ? "" : "p-6"}`}>
      {!phone && <h2 className="pr-10 text-lg font-semibold">{title}</h2>}

      <section className="space-y-2">
        <label className="text-xs font-semibold tracking-wide text-gray-400 uppercase" htmlFor="ce-number">CE number</label>
        <div className="flex gap-2">
          <input
            id="ce-number"
            inputMode="numeric"
            value={number}
            onChange={e => setNumber(e.target.value.replace(/\D/g, ""))}
            onKeyDown={e => { if (e.key === "Enter") look(); }}
            placeholder="e.g. 2052"
            className={`${input} max-w-36`}
          />
          <button
            type="button"
            onClick={look}
            disabled={!number || lookup.status === "loading"}
            className="h-10 shrink-0 rounded-xl bg-white/[0.08] px-4 text-sm text-gray-100 hover:bg-white/[0.12] disabled:opacity-40"
          >
            {lookup.status === "loading" ? "Looking up…" : "Look up on Atlas"}
          </button>
        </div>
        {lookup.status === "missing" && <p className="text-sm text-rose-300">Atlas has no CE {number}.</p>}
        {lookup.status === "error" && <p className="text-sm text-rose-300">Couldn't reach Atlas: {lookup.message}</p>}
        {lookup.status === "found" && lookup.detail && <p className="text-sm text-gray-400" lang="ja">{lookup.detail}</p>}
      </section>

      <section className="flex items-center gap-3">
        {faceUrl
          ? <img src={faceUrl} alt="" className="h-14 w-14 shrink-0 rounded-lg bg-white/[0.04]" />
          : <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-lg text-gray-400">{nameEn.trim()[0] ?? "?"}</div>}
        <div className="min-w-0 flex-1 space-y-1">
          <label className="sr-only" htmlFor="ce-name">Name</label>
          <input id="ce-name" value={nameEn} onChange={e => setNameEn(e.target.value)} placeholder="Name" className={input} />
          {nameJp && <p className="truncate text-xs text-gray-500" lang="ja">{nameJp}</p>}
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold tracking-wide text-gray-400 uppercase">For servants with</h3>
        {shownGroups.map((group, i) => (
          <div key={i}>
            {i > 0 && <p className="py-1 text-center text-xs font-semibold text-gray-500 uppercase">and</p>}
            <div className="space-y-2 rounded-xl bg-white/[0.03] p-3">
              <div className="flex flex-wrap items-center gap-2">
                <ModeSwitch mode={group.mode} onMode={mode => setGroup(i, { ...group, mode })} />
                <button
                  type="button"
                  onClick={() => setPicking(picking === i ? null : i)}
                  className="h-9 rounded-lg px-3 text-sm text-amber-200 hover:bg-white/[0.06]"
                >
                  {picking === i ? "Done" : "Choose traits"}
                </button>
                {shownGroups.length > 1 && (
                  <button type="button" onClick={() => removeGroup(i)} className="ml-auto h-9 rounded-lg px-3 text-sm text-rose-300 hover:bg-rose-500/10">
                    Remove group
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {group.traits.length === 0 && <span className="text-sm text-gray-500">No traits yet.</span>}
                {group.traits.map(id => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setGroup(i, { ...group, traits: group.traits.filter(t => t !== id) })}
                    aria-label={`Remove ${traitName(id)}`}
                    className="flex items-center gap-1 rounded-lg bg-amber-400/15 px-2 py-1 text-sm text-amber-100 ring-1 ring-amber-300/50 hover:bg-amber-400/25"
                  >
                    {traitName(id)} <span aria-hidden className="text-amber-300/80">×</span>
                  </button>
                ))}
              </div>
              {picking === i && (
                <div className="max-h-72 overflow-y-auto rounded-lg border border-white/[0.06] p-2">
                  <TraitPicker
                    selected={group.traits}
                    onToggle={id => setGroup(i, {
                      ...group,
                      traits: group.traits.includes(id) ? group.traits.filter(t => t !== id) : [...group.traits, id],
                    })}
                    mode={group.mode}
                    onMode={mode => setGroup(i, { ...group, mode })}
                    traits={traits}
                    error={traitError}
                  />
                </div>
              )}
            </div>
          </div>
        ))}
        <button type="button" onClick={addGroup} className="h-9 rounded-lg px-3 text-sm text-amber-200 hover:bg-white/[0.06]">
          + And another group
        </button>
        <p className="text-sm text-gray-400">
          {conditions.length === 0
            ? "Choose at least one trait."
            : fitting === null ? "Counting…" : `Fits ${fitting} of your ${ownedIds.length} servants.`}
        </p>
      </section>

      <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
        {ce && onDelete && (
          <button type="button" onClick={() => onDelete(ce)} className="h-10 rounded-xl px-3 text-sm text-rose-300 hover:bg-rose-500/10">
            Delete
          </button>
        )}
        <button type="button" onClick={onClose} className="ml-auto h-10 rounded-xl px-4 text-sm text-gray-300 hover:bg-white/[0.06]">
          Cancel
        </button>
        <button
          type="button"
          onClick={save}
          disabled={!nameEn.trim()}
          className="h-10 rounded-xl bg-amber-400/20 px-5 text-sm font-semibold text-amber-100 ring-1 ring-amber-300/60 hover:bg-amber-400/30 disabled:opacity-40"
        >
          Save
        </button>
      </div>
    </div>
  );

  return phone
    ? <BottomSheet title={title} onClose={onClose}>{body}</BottomSheet>
    : <Dialog title={title} onClose={onClose}>{body}</Dialog>;
}
