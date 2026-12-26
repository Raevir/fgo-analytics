// The party manager (/m/fgo/party): my named parties of six, the front line first, one slot of
// which is the friend's support's (any servant, or none picked: no cost, no bond; where it stands and
// its CE count for the others' bond either way). Each slot shows the servant's
// portrait with its level, NP, bond and cost, and the bond CE it holds. Portraits and CEs are
// dragged from slot to slot (mouse, or a long press on touch); a tap on a portrait changes it.
//
// Two things to do with a party: see the buffs its members give it (PartyBuffs.tsx), and add
// bond to it, by quests played or the points left (AddBond.tsx). A best party from the Bond CEs tab comes here
// with its "To party" button.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Account, HostServices } from "@reavir/module-contract";
import { BottomSheet, CustomSelect, DANGER_BUTTON, Dialog, EditButton, FIELD_HEADING, PRIMARY_BUTTON, ThumbHashImage } from "@reavir/ui";
import { thumbHashUrl } from "@reavir/thumbhash";
import type { OwnedServant, ServantSummary } from "../api/catalog";
import { DEFAULT_BOND_SETTINGS, listBondCes, loadBondSettings, SAVE_DELAY_MS, saveQuestBond, type BondCe } from "../api/bondCes";
import {
  createParty, CURRENT_PARTY_KEY, deleteParty, emptySlots, listParties, updateParty, withSupport,
  type SavedParty, type Slots,
} from "../api/parties";
import { loadServant, saveBond, type ServantDetail } from "../api/servant";
import type { TraitData } from "../api/traits";
import { fits, MAX_BOND } from "../bond/check";
import { useCompleteCes } from "../bond/useCompleteCes";
import { useLang } from "../i18n/lang";
import { pointsForNext } from "../servants/bond";
import { classInfo } from "../servants/classes";
import { displayName, matchesSearch, type Lang } from "../servants/filter";
import { SearchField } from "../servants/ListControls";
import { ServantGrid } from "../servants/ServantGrid";
import { BondGem } from "../ui/BondCrystal";
import { CeIcon } from "../ui/CeIcon";
import { CePortrait } from "../ui/CePortrait";
import { AddBond } from "./AddBond";
import type { BondResult } from "./bondGain";
import type { CeShare, Member } from "./member";
import { PartyBuffs } from "./PartyBuffs";
import { DRAGGABLE, useDrag } from "./useDrag";

interface PartyPageProps {
  account: Account;
  host: HostServices;
  phone: boolean;
  servants: ServantSummary[];
  owned: Map<number, OwnedServant>;
  traitData: TraitData | null;
  onWantTraits: () => void;
  faceUrl: (path: string) => string;
  onSelect: (servant: ServantSummary) => void;
  onOwnedChange: (servantId: number, owned: OwnedServant | null) => void;
}

type DragItem = { kind: "servant" | "ce"; slot: number };


const portraitOf = (s: ServantSummary, faceUrl: (path: string) => string) =>
  s.portrait_path
    ? { src: faceUrl(s.portrait_path), placeholderUrl: thumbHashUrl(s.portrait_thumbhash) }
    : s.face_path
      ? { src: faceUrl(s.face_path), placeholderUrl: thumbHashUrl(s.face_thumbhash) }
      : null;

export function PartyPage({ account, host, phone, servants, owned, traitData, onWantTraits, faceUrl, onSelect, onOwnedChange }: PartyPageProps) {
  const { supabase } = account;
  const { lang } = useLang();
  const [parties, setParties] = useState<SavedParty[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentId, setCurrentId] = useState<number | null>(() => Number(localStorage.getItem(CURRENT_PARTY_KEY)) || null);
  const [ces, setCes] = useState<BondCe[]>([]);
  const [costLimit, setCostLimit] = useState(DEFAULT_BOND_SETTINGS.cost_limit);
  const [questBond, setQuestBond] = useState(DEFAULT_BOND_SETTINGS.quest_bond);
  const [picking, setPicking] = useState<number | null>(null);
  const [cePicking, setCePicking] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState(false);
  /** Each member in full; null: it couldn't be loaded. */
  const [details, setDetails] = useState<Map<number, ServantDetail | null>>(new Map());

  useEffect(() => { onWantTraits(); }, [onWantTraits]);

  useEffect(() => {
    let active = true;
    Promise.all([listParties(supabase), listBondCes(supabase), loadBondSettings(supabase)])
      .then(([p, c, s]) => {
        if (!active) return;
        setParties(p);
        setCes(c);
        setCostLimit(s.cost_limit);
        setQuestBond(s.quest_bond);
      })
      .catch(error => active && setLoadError(error.message));
    return () => { active = false; };
  }, [supabase]);

  useCompleteCes(ces, setCes, supabase);

  const party = parties?.find(p => p.id === currentId) ?? parties?.[0] ?? null;
  useEffect(() => { if (party) localStorage.setItem(CURRENT_PARTY_KEY, String(party.id)); }, [party]);

  const byId = useMemo(() => new Map(servants.map(s => [s.id, s])), [servants]);
  const ceById = useMemo(() => new Map(ces.map(c => [c.id, c])), [ces]);
  const members = useMemo((): (Member | null)[] => (party?.slots ?? emptySlots()).map((slot, i) => {
    const servant = slot?.servant_id != null && byId.get(slot.servant_id);
    if (!slot || !servant) return null;
    return { slot: i, servant, owned: owned.get(servant.id), ce: slot.ce_id != null ? ceById.get(slot.ce_id) ?? null : null, support: slot.support };
  }), [party, byId, owned, ceById]);
  const filled = members.filter((m): m is Member => m !== null);

  // What the party costs: my servants and their CEs (a support's costs nothing).
  const cost = filled.reduce((n, m) => n + (m.support ? 0 : m.servant.cost + (m.ce?.cost ?? 0)), 0);
  const supportAt = party?.slots.findIndex(s => s?.support) ?? -1;
  // The CEs the party holds, the support's too (with or without a servant), each once, with what
  // they add together (a percent, or points).
  const held = useMemo(() => {
    const map = new Map<number, { ce: BondCe; amount: number }>();
    for (const slot of party?.slots ?? []) {
      const ce = slot?.ce_id != null && ceById.get(slot.ce_id);
      if (!slot || !ce) continue;
      const amount = slot.support ? ce.support_bonus ?? ce.bonus : ce.bonus;
      map.set(ce.id, { ce, amount: (map.get(ce.id)?.amount ?? 0) + amount });
    }
    return [...map.values()].sort((a, b) => a.ce.position - b.ce.position);
  }, [party, ceById]);
  /** The bond each of them gives a member. */
  const cesFor = useCallback((m: Member): CeShare[] => {
    const traits = traitData?.byServant.get(m.servant.id);
    return held.map(({ ce, amount }) => {
      const given = fits(traits, ce.conditions, ce.for_all) ? amount : 0;
      return ce.bonus_type === "points" ? { ce, percent: 0, points: given } : { ce, percent: given, points: 0 };
    });
  }, [held, traitData]);
  const ceFor = (m: Member) => cesFor(m).reduce((n, c) => ({ percent: n.percent + c.percent, points: n.points + c.points }), { percent: 0, points: 0 });

  // Each member in full, for the buffs (loaded once each).
  useEffect(() => {
    let active = true;
    for (const m of filled) {
      if (details.has(m.servant.id)) continue;
      loadServant(supabase, m.servant.collection_no)
        .then(d => active && setDetails(map => new Map(map).set(m.servant.id, d)))
        .catch(error => {
          if (!active) return;
          setDetails(map => new Map(map).set(m.servant.id, null));
          host.toast(`Couldn't load ${displayName(m.servant, "en")}'s buffs: ${error.message}`, "error");
        });
    }
    return () => { active = false; };
  }, [filled, details, supabase, host]);

  // ---- Changing parties ------------------------------------------------------------------------

  const setSlots = useCallback((slots: Slots) => {
    if (!party) return;
    const id = party.id;
    setParties(ps => ps && ps.map(p => (p.id === id ? { ...p, slots } : p)));
    updateParty(supabase, id, { slots }).catch(error => host.toast(`Couldn't save the party: ${error.message}`, "error"));
  }, [party, supabase, host]);

  const newParty = useCallback(async (name?: string, slots: Slots = emptySlots()) => {
    try {
      const made = await createParty(supabase, name ?? `Party ${(parties?.length ?? 0) + 1}`, slots, 0);
      setParties(ps => [...(ps ?? []), made]);
      setCurrentId(made.id);
    } catch (error) {
      host.toast(`Couldn't add a party: ${(error as Error).message}`, "error");
    }
  }, [supabase, parties, host]);

  const removeParty = useCallback(() => {
    if (!party) return;
    const gone = party;
    setParties(ps => ps && ps.filter(p => p.id !== gone.id));
    setCurrentId(null);
    deleteParty(supabase, gone.id)
      .then(() => host.toast(`${gone.name} deleted`, { action: { label: "Undo", onClick: () => void newParty(gone.name, gone.slots) } }))
      .catch(error => {
        setParties(ps => ps && [...ps, gone]);
        host.toast(`Couldn't delete ${gone.name}: ${error.message}`, "error");
      });
  }, [party, supabase, host, newParty]);

  const rename = useCallback((name: string) => {
    setRenaming(false);
    const trimmed = name.trim();
    if (!party || !trimmed || trimmed === party.name) return;
    const id = party.id;
    setParties(ps => ps && ps.map(p => (p.id === id ? { ...p, name: trimmed } : p)));
    updateParty(supabase, id, { name: trimmed }).catch(error => host.toast(`Couldn't rename the party: ${error.message}`, "error"));
  }, [party, supabase, host]);

  // ---- Slots -----------------------------------------------------------------------------------

  const onDrop = useCallback((item: DragItem, target: string) => {
    if (!party) return;
    const to = Number(target.replace("slot-", ""));
    if (!Number.isInteger(to) || to === item.slot) return;
    const slots = [...party.slots];
    if (item.kind === "servant") {
      [slots[item.slot], slots[to]] = [slots[to], slots[item.slot]];
    } else {
      const from = slots[item.slot];
      const onto = slots[to];
      if (!from || !onto) return;
      slots[item.slot] = { ...from, ce_id: onto.ce_id };
      slots[to] = { ...onto, ce_id: from.ce_id };
    }
    setSlots(slots);
  }, [party, setSlots]);
  const { dragging, bind, ghost } = useDrag<DragItem>(onDrop);

  const pick = (slot: number, servant: ServantSummary) => {
    if (!party) return;
    const had = party.slots[slot];
    setSlots(party.slots.map((s, i) => (i === slot ? { servant_id: servant.id, ce_id: had?.ce_id ?? null, support: !!had?.support } : s)));
    setPicking(null);
  };
  const clear = (slot: number) => {
    if (!party) return;
    // The support's place stays, without a servant; a party of six of mine gets one where there's room now.
    setSlots(withSupport(party.slots.map((s, i) => (i !== slot ? s : s?.support ? { ...s, servant_id: null } : null))));
    setPicking(null);
  };
  const setCe = (slot: number, ceId: number | null) => {
    if (!party) return;
    setSlots(party.slots.map((s, i) => (i === slot && s ? { ...s, ce_id: ceId } : s)));
    setCePicking(null);
  };

  // ---- Bond ------------------------------------------------------------------------------------

  /** The quest's bond, kept with my bond settings (so on every device). */
  const questBondTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const changeQuestBond = (value: number) => {
    setQuestBond(value);
    if (questBondTimer.current) clearTimeout(questBondTimer.current);
    questBondTimer.current = setTimeout(() => {
      saveQuestBond(supabase, account.user.id, value)
        .catch(error => host.toast(`Couldn't save the quest bond: ${error.message}`, "error"));
    }, SAVE_DELAY_MS);
  };

  /** What the servants' bond was before each Add since the window was opened, for its Undo. */
  const [bondSteps, setBondSteps] = useState<OwnedServant[][]>([]);
  /** One save after the other: the same servant's may follow at once. */
  const bondSaves = useRef(Promise.resolve());
  const saveBonds = useCallback((list: OwnedServant[]) => {
    for (const o of list) onOwnedChange(o.servant_id, o);
    bondSaves.current = bondSaves.current
      .then(async () => { await Promise.all(list.map(o => saveBond(supabase, o.servant_id, { bond_level: o.bond_level, bond_points_left: o.bond_points_left }))); })
      .catch(error => host.toast(`Couldn't save the bond: ${error.message}`, "error"));
  }, [supabase, host, onOwnedChange]);

  const applyGains = (changes: { servantId: number; before: OwnedServant; after: BondResult }[]) => {
    const real = changes.filter(c => c.after.added !== 0);
    if (!real.length) return;
    setBondSteps(steps => [...steps, real.map(c => c.before)]);
    saveBonds(real.map(c => ({ ...c.before, bond_level: c.after.bond_level, bond_points_left: c.after.bond_points_left })));
  };
  const undoGains = () => {
    const last = bondSteps.at(-1);
    if (!last) return;
    setBondSteps(bondSteps.slice(0, -1));
    saveBonds(last);
  };
  /** Closed: one toast for all that was added, whose Undo takes all of it back. */
  const closeAdding = () => {
    setAdding(false);
    setBondSteps([]);
    const before = new Map<number, OwnedServant>();
    for (const o of bondSteps.flat()) if (!before.has(o.servant_id)) before.set(o.servant_id, o);
    if (!before.size) return;
    host.toast(`Bond added to ${before.size} servant${before.size > 1 ? "s" : ""}`, { action: { label: "Undo", onClick: () => saveBonds([...before.values()]) } });
  };

  // ---- Page ------------------------------------------------------------------------------------

  if (loadError) return <p className="py-6 text-sm text-rose-300 sm:text-base">Couldn't load the parties: {loadError}</p>;
  if (!parties) return <p className="py-6 text-sm text-gray-400 sm:text-base">Loading…</p>;

  const options = parties.map(p => ({ key: p.id, name: p.name }));
  const takenIds = new Set(filled.filter(m => !m.support).map(m => m.servant.id));
  const ceOf = (i: number) => { const id = party?.slots[i]?.ce_id; return id != null ? ceById.get(id) ?? null : null; };
  const slotCard = (i: number) => (
    <SlotCard
      key={i}
      index={i}
      member={members[i]}
      support={i === supportAt}
      ce={ceOf(i)}
      over={dragging?.over === `slot-${i}` && dragging.item.slot !== i}
      lifted={dragging?.item.slot === i ? dragging.item.kind : null}
      bind={bind}
      ceBonus={members[i] && !members[i]!.support ? ceFor(members[i]!) : null}
      faceUrl={faceUrl}
      lang={lang}
      onPick={() => setPicking(i)}
      onCe={() => setCePicking(i)}
      onOpen={onSelect}
    />
  );

  return (
    <div className="space-y-5 pt-4 pb-8">
      <h1 className="sr-only">FGO party</h1>

      {/* Which party, and what to do with it. */}
      <div className="flex flex-wrap items-center gap-2">
        {parties.length > 0 && (renaming && party ? (
          <input
            autoFocus
            defaultValue={party.name}
            aria-label="Party name"
            onBlur={e => rename(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter") rename(e.currentTarget.value);
              if (e.key === "Escape") { e.stopPropagation(); setRenaming(false); }
            }}
            className="h-12 min-w-0 flex-1 rounded-lg border border-gray-600 bg-gray-800 px-3 text-base text-gray-100 focus:ring-2 focus:ring-amber-500 focus:outline-none sm:max-w-sm"
          />
        ) : (
          <CustomSelect<number>
            label="Party"
            options={options}
            value={party?.id ?? null}
            onChange={v => typeof v === "number" && setCurrentId(v)}
            className="min-w-0 flex-1 sm:max-w-sm"
          />
        ))}
        {party && !renaming && <EditButton look="square" label="Rename" onClick={() => setRenaming(true)} className="h-11 w-11 sm:h-10 sm:w-10" />}
        {party && (
          <button type="button" onClick={removeParty} title="Delete" aria-label="Delete" className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/20 bg-black/50 text-gray-200 hover:border-rose-300/60 hover:text-rose-200 sm:h-10 sm:w-10">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
              <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
            </svg>
          </button>
        )}
        <button type="button" onClick={() => void newParty()} className="h-11 rounded-xl bg-white/[0.06] px-4 text-sm text-gray-100 hover:bg-white/[0.1] sm:h-10 sm:text-base">
          New party
        </button>
        {party && (
          <div className="ml-auto flex items-center gap-3">
            <span className="text-sm text-gray-400 tabular-nums sm:text-base">
              Cost <span className={`font-semibold ${cost > costLimit ? "text-rose-300" : "text-gray-100"}`}>{cost}</span>/{costLimit}
            </span>
            <button
              type="button"
              disabled={!filled.some(m => !m.support && m.owned)}
              onClick={() => setAdding(true)}
              className={PRIMARY_BUTTON}
            >
              Add bond
            </button>
          </div>
        )}
      </div>

      {!party ? (
        <p className="text-sm text-gray-400 sm:text-base">No parties yet.</p>
      ) : (
        <>
          {/* The front line and the back, side by side from 1024px. */}
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
            {[0, 3].map(start => (
              <section key={start} className="space-y-2" aria-label={start === 0 ? "Front line" : "Back line"}>
                <h2 className={FIELD_HEADING}>{start === 0 ? "Front" : "Back"}</h2>
                <div className="grid grid-cols-3 gap-2 sm:gap-3">{[start, start + 1, start + 2].map(slotCard)}</div>
              </section>
            ))}
          </div>

          <PartyBuffs members={filled} details={details} lang={lang} faceUrl={faceUrl} />
        </>
      )}

      {/* What's being dragged, under the finger or pointer. */}
      {dragging && party && (() => {
        const { slot, kind } = dragging.item;
        const m = members[slot];
        const ce = kind === "ce" ? ceOf(slot) : null;
        const src = ce ? ce.face_url : m && portraitOf(m.servant, faceUrl)?.src;
        if (kind === "servant" && !m) {
          return <span ref={ghost} className="pointer-events-none fixed top-0 left-0 z-300 rounded-lg bg-sky-500/90 px-3 py-2 text-sm font-semibold text-white shadow-2xl will-change-transform sm:text-base">Support</span>;
        }
        return src ? (
          <img
            ref={ghost}
            src={src}
            alt=""
            className={`pointer-events-none fixed top-0 left-0 z-300 rounded-lg opacity-90 shadow-2xl ring-2 ring-sky-300 will-change-transform ${dragging.item.kind === "servant" ? "w-20 sm:w-28" : "size-12 sm:size-14"}`}
          />
        ) : null;
      })()}

      {picking !== null && party && (
        <ServantPicker
          phone={phone}
          slot={picking}
          support={picking === supportAt}
          current={members[picking]}
          servants={servants}
          owned={owned}
          taken={takenIds}
          faceUrl={faceUrl}
          lang={lang}
          onPick={s => pick(picking, s)}
          onClear={() => clear(picking)}
          onClose={() => setPicking(null)}
        />
      )}
      {cePicking !== null && party?.slots[cePicking] && (
        <CePicker phone={phone} ces={ces} current={ceOf(cePicking)?.id ?? null} onPick={id => setCe(cePicking, id)} onClose={() => setCePicking(null)} />
      )}
      {adding && (
        <AddBond
          phone={phone}
          members={filled}
          supportSlot={supportAt < 0 ? null : supportAt}
          cesFor={cesFor}
          faceUrl={faceUrl}
          lang={lang}
          questBond={questBond}
          onQuestBond={changeQuestBond}
          onApply={applyGains}
          added={bondSteps.length}
          onUndo={undoGains}
          onClose={closeAdding}
        />
      )}
    </div>
  );
}

// ---- A slot -------------------------------------------------------------------------------------

function SlotCard({ index, member, support, ce, over, lifted, bind, ceBonus, faceUrl, lang, onPick, onCe, onOpen }: {
  index: number;
  member: Member | null;
  /** The support's place. */
  support: boolean;
  ce: BondCe | null;
  /** Something dragged is over it. */
  over: boolean;
  /** What of it is being dragged. */
  lifted: DragItem["kind"] | null;
  bind: ReturnType<typeof useDrag<DragItem>>["bind"];
  /** What the party's CEs give it (null: the support's place). */
  ceBonus: { percent: number; points: number } | null;
  faceUrl: (path: string) => string;
  lang: Lang;
  onPick: () => void;
  onCe: () => void;
  onOpen: (servant: ServantSummary) => void;
}) {
  const frame = `flex min-w-0 flex-col overflow-hidden rounded-xl bg-white/[0.03] ring-1 transition-shadow ${over ? "ring-2 ring-sky-300" : "ring-white/[0.08]"}`;
  const badge = support && <span className="absolute bottom-1 left-1 rounded-md bg-sky-500/90 px-1.5 text-xs font-semibold text-white sm:text-sm">Support</span>;
  const bonusText = ceBonus && [ceBonus.percent > 0 && `+${ceBonus.percent}%`, ceBonus.points > 0 && `+${ceBonus.points} pts`].filter(Boolean).join(" ");
  const ceButton = ce ? (
    <button
      type="button"
      {...bind({ kind: "ce", slot: index })}
      onClick={onCe}
      title={ce.name_en}
      aria-label={`CE: ${ce.name_en}`}
      className={`relative block w-full overflow-hidden ${DRAGGABLE} ${lifted === "ce" ? "opacity-40" : ""}`}
    >
      <CePortrait ce={ce} />
      {bonusText && <span className="absolute right-1 bottom-1 rounded-md bg-black/75 px-1.5 text-xs font-semibold text-emerald-300 tabular-nums sm:text-sm">{bonusText}</span>}
    </button>
  ) : (
    <button type="button" onClick={onCe} aria-label="CE" className="flex size-10 items-center justify-center rounded-md border border-dashed border-white/20 text-lg text-gray-500 hover:border-white/40 hover:text-gray-300 sm:size-12">
      +
    </button>
  );
  if (!member) {
    return (
      <div data-drop={`slot-${index}`} className={frame}>
        <button
          type="button"
          {...(support ? bind({ kind: "servant", slot: index }, onPick) : {})}
          // The support's place opens on a tap (bind's onTap) and from the keyboard here; an empty
          // place of mine isn't draggable, so any click opens it.
          onClick={support ? e => { if (e.detail === 0) onPick(); } : onPick}
          aria-label={support ? "Support" : `Slot ${index + 1}`}
          className={`relative flex aspect-[512/724] w-full items-center justify-center text-4xl text-gray-600 ${DRAGGABLE} hover:bg-white/[0.04] hover:text-gray-300 ${support ? "bg-sky-400/[0.06]" : ""} ${lifted === "servant" ? "opacity-40" : ""}`}
        >
          +{badge}
        </button>
        {support && (ce ? ceButton : <div className="mt-auto p-2 sm:p-3">{ceButton}</div>)}
      </div>
    );
  }
  const { servant, owned: mine } = member;
  const cls = classInfo(servant.class_name);
  const name = displayName(servant, lang);
  const portrait = portraitOf(servant, faceUrl);
  const next = mine && mine.bond_level < MAX_BOND ? pointsForNext(servant.bond_growth, mine.bond_level) : null;
  return (
    <div data-drop={`slot-${index}`} className={frame}>
      <button
        type="button"
        {...bind({ kind: "servant", slot: index })}
        onClick={onPick}
        aria-label={`Change ${name}`}
        className={`relative block aspect-[512/724] w-full overflow-hidden bg-white/[0.04] ${DRAGGABLE} ${lifted === "servant" ? "opacity-40" : ""}`}
      >
        {portrait && <ThumbHashImage src={portrait.src} placeholderUrl={portrait.placeholderUrl} alt="" draggable={false} className="size-full" imageClassName="size-full object-cover object-top" />}
        <img src={mine?.grand ? cls.grandIcon : cls.icon} alt="" draggable={false} className="absolute top-1 left-1 size-7 drop-shadow sm:size-10" />
        {badge}
      </button>
      {ceButton}
      <div className="flex min-w-0 flex-1 flex-col gap-1 p-2 sm:p-3">
        <button type="button" onClick={() => onOpen(servant)} className="truncate text-left text-sm font-medium text-white hover:underline sm:text-base">{name}</button>
        {mine && (
          <p className="truncate text-xs text-gray-400 tabular-nums sm:text-sm">Lv {mine.level} · NP{mine.np_level}</p>
        )}
        {mine && !support && (
          <p className="flex min-w-0 items-center gap-1 text-xs text-gray-300 tabular-nums sm:text-sm">
            <BondGem level={Math.max(1, mine.bond_level)} fill={mine.bond_level > 0 ? 100 : 0} prismatic={mine.bond_level > 10} className="size-4 shrink-0 sm:size-5" />
            <span className="shrink-0">{mine.bond_level}</span>
            {next !== null && <span className="truncate text-gray-500">· {mine.bond_points_left.toLocaleString()}</span>}
          </p>
        )}
        <p className="text-xs text-gray-500 tabular-nums sm:text-sm">Cost {support ? 0 : servant.cost + (ce?.cost ?? 0)}</p>
      </div>
    </div>
  );
}

// ---- Pickers ------------------------------------------------------------------------------------

function ServantPicker({ phone, slot, support, current, servants, owned, taken, faceUrl, lang, onPick, onClear, onClose }: {
  phone: boolean;
  slot: number;
  /** For the support's place: any servant, not only mine. */
  support: boolean;
  current: Member | null;
  servants: ServantSummary[];
  owned: Map<number, OwnedServant>;
  /** My servants already in the party. */
  taken: Set<number>;
  faceUrl: (path: string) => string;
  lang: Lang;
  onPick: (servant: ServantSummary) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const list = useMemo(
    () => servants.filter(s => (support || owned.has(s.id)) && (support || !taken.has(s.id) || s.id === current?.servant.id) && matchesSearch(s, search)),
    [servants, owned, taken, support, search, current],
  );
  const title = support ? "Support" : `${slot < 3 ? "Front" : "Back"} ${(slot % 3) + 1}`;
  const body = (
    <div className={`space-y-3 ${phone ? "" : "p-6"}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-64"><SearchField value={search} onChange={setSearch} label="Find a servant" /></div>
        {current && (
          <button type="button" onClick={onClear} className={DANGER_BUTTON}>Empty the slot</button>
        )}
      </div>
      {list.length > 0
        ? <ServantGrid servants={list} owned={owned} dimMissing={false} faceUrl={faceUrl} onSelect={onPick} lang={lang} firstTiles={48} />
        : <p className="py-6 text-center text-sm text-gray-400 sm:text-base">No servants match.</p>}
    </div>
  );
  return phone
    ? <BottomSheet title={title} onClose={onClose} tall>{body}</BottomSheet>
    : <Dialog title={title} onClose={onClose} wide tall>{body}</Dialog>;
}

function CePicker({ phone, ces, current, onPick, onClose }: {
  phone: boolean;
  ces: BondCe[];
  current: number | null;
  onPick: (id: number | null) => void;
  onClose: () => void;
}) {
  const item = "flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-white/[0.06]";
  const body = (
    <ul className={`grid gap-1 sm:grid-cols-2 ${phone ? "" : "p-6"}`}>
      {[...ces].sort((a, b) => a.position - b.position).map(ce => (
        <li key={ce.id}>
          <button type="button" onClick={() => onPick(ce.id)} aria-pressed={ce.id === current} className={`${item} ${ce.id === current ? "bg-sky-400/15 ring-1 ring-sky-300/50" : ""}`}>
            <CeIcon ce={ce} className="size-11 sm:size-12" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm text-gray-100 sm:text-base">{ce.name_en}</span>
              <span className="block text-xs text-gray-400 tabular-nums sm:text-sm">+{ce.bonus}{ce.bonus_type === "points" ? " pts" : "%"}{ce.for_all ? " · everyone" : ""}</span>
            </span>
          </button>
        </li>
      ))}
      {current !== null && (
        <li>
          <button type="button" onClick={() => onPick(null)} className={`${item} text-sm text-rose-300 sm:text-base`}>No CE</button>
        </li>
      )}
    </ul>
  );
  return phone
    ? <BottomSheet title="Bond CE" onClose={onClose}>{body}</BottomSheet>
    : <Dialog title="Bond CE" onClose={onClose}>{body}</Dialog>;
}
