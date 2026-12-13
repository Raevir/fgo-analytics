// The party manager (/m/fgo/party): my named parties of six, the front line first, one slot of
// which may hold a friend's support (any servant: no cost, no bond). Each slot shows the servant's
// portrait with its level, NP, bond and cost, and the bond CE it holds. Portraits and CEs are
// dragged from slot to slot (mouse, or a long press on touch); a tap on a portrait changes it.
//
// Two things to do with a party: see its synergies (what each member's skills and Noble Phantasm
// give the others, and what each one gets: synergy.ts), and add a quest's bond to it (bondGain.ts:
// the formula is mine to set, live, in the panel). A best party from the Bond CEs tab comes here
// with its "To party" button.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Account, HostServices } from "@reavir/module-contract";
import { BottomSheet, CustomSelect, EditButton, Switch } from "@reavir/ui";
import type { OwnedServant, ServantSummary } from "../api/catalog";
import { listBondCes, loadBondSettings, type BondCe } from "../api/bondCes";
import {
  createParty, CURRENT_PARTY_KEY, deleteParty, emptySlots, listParties, loadBondRules, saveBondRules, updateParty,
  type SavedParty, type Slots,
} from "../api/parties";
import { loadServant, saveBond, type ServantDetail } from "../api/servant";
import { amountText, notesText, type SkillValue } from "../api/skillValues";
import type { TraitData } from "../api/traits";
import { fits, MAX_BOND } from "../bond/check";
import { useLang } from "../i18n/lang";
import { pointsForNext } from "../servants/bond";
import { classInfo } from "../servants/classes";
import { displayName, matchesSearch, type Lang } from "../servants/filter";
import { SearchField } from "../servants/ListControls";
import { ServantGrid } from "../servants/ServantGrid";
import { BondGem } from "../ui/BondCrystal";
import { CeIcon } from "../ui/CeIcon";
import { Dialog } from "../ui/Dialog";
import { NumberField } from "../ui/Stepper";
import {
  applyBond, bondGain, BONUS_KEYS, BONUS_LABEL, formulaText, withDefaults, DEFAULT_BOND_RULES,
  type BondResult, type BondRules, type BonusKey, type Gain, type GainMember,
} from "./bondGain";
import { buffsGiven, buffsReceived, type GivenBuff, type ReceivedBuff } from "./synergy";
import { useDrag } from "./useDrag";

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

/** A filled slot, with what it holds. */
interface Member {
  slot: number;
  servant: ServantSummary;
  owned: OwnedServant | undefined;
  ce: BondCe | null;
  support: boolean;
}

type DragItem = { kind: "servant" | "ce"; slot: number };

const HEADING = "text-xs font-semibold tracking-wide text-gray-400 uppercase sm:text-sm";
/** The bond rules are saved this long after the last change. */
const SAVE_DELAY_MS = 600;
/** Remembered on the device between quests: the quest's base bond, and my event bonus per servant. */
const BASE_KEY = "fgo:bond-base";
const EVENT_KEY = "fgo:bond-event";

const portraitOf = (s: ServantSummary, faceUrl: (path: string) => string) =>
  s.portrait_path ? faceUrl(s.portrait_path) : s.face_path ? faceUrl(s.face_path) : null;

export function PartyPage({ account, host, phone, servants, owned, traitData, onWantTraits, faceUrl, onSelect, onOwnedChange }: PartyPageProps) {
  const { supabase } = account;
  const { lang } = useLang();
  const [parties, setParties] = useState<SavedParty[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentId, setCurrentId] = useState<number | null>(() => Number(localStorage.getItem(CURRENT_PARTY_KEY)) || null);
  const [ces, setCes] = useState<BondCe[]>([]);
  const [costLimit, setCostLimit] = useState(117);
  const [rules, setRules] = useState<BondRules>(DEFAULT_BOND_RULES);
  const [picking, setPicking] = useState<number | null>(null);
  const [cePicking, setCePicking] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [details, setDetails] = useState<Map<number, ServantDetail>>(new Map());

  useEffect(() => { onWantTraits(); }, [onWantTraits]);

  useEffect(() => {
    let active = true;
    Promise.all([listParties(supabase), listBondCes(supabase), loadBondSettings(supabase), loadBondRules(supabase)])
      .then(([p, c, s, r]) => {
        if (!active) return;
        setParties(p);
        setCes(c);
        setCostLimit(s.cost_limit);
        setRules(withDefaults(r));
      })
      .catch(error => active && setLoadError(error.message));
    return () => { active = false; };
  }, [supabase]);

  const party = parties?.find(p => p.id === currentId) ?? parties?.[0] ?? null;
  useEffect(() => { if (party) localStorage.setItem(CURRENT_PARTY_KEY, String(party.id)); }, [party]);

  const byId = useMemo(() => new Map(servants.map(s => [s.id, s])), [servants]);
  const ceById = useMemo(() => new Map(ces.map(c => [c.id, c])), [ces]);
  const members = useMemo((): (Member | null)[] => (party?.slots ?? emptySlots()).map((slot, i) => {
    const servant = slot && byId.get(slot.servant_id);
    if (!slot || !servant) return null;
    return { slot: i, servant, owned: owned.get(servant.id), ce: slot.ce_id != null ? ceById.get(slot.ce_id) ?? null : null, support: slot.support };
  }), [party, byId, owned, ceById]);
  const filled = members.filter((m): m is Member => m !== null);

  // What the party costs: my servants and their CEs (a support's costs nothing).
  const cost = filled.reduce((n, m) => n + (m.support ? 0 : m.servant.cost + (m.ce?.cost ?? 0)), 0);
  /** The bond the party's CEs give a member, in percent: each CE it fits; the support's at its support rate. */
  const ceFor = useCallback((m: Member) => {
    const traits = traitData?.byServant.get(m.servant.id);
    return filled.reduce((n, holder) => {
      if (!holder.ce || !fits(traits, holder.ce.conditions, holder.ce.for_all)) return n;
      return n + (holder.support ? holder.ce.support_bonus ?? holder.ce.bonus : holder.ce.bonus);
    }, 0);
  }, [filled, traitData]);

  // Each member in full, for the synergies (loaded once each).
  useEffect(() => {
    let active = true;
    for (const m of filled) {
      if (details.has(m.servant.id)) continue;
      loadServant(supabase, m.servant.collection_no)
        .then(d => active && d && setDetails(map => new Map(map).set(d.id, d)))
        .catch(() => { /* its synergies just don't show */ });
    }
    return () => { active = false; };
  }, [filled, details, supabase]);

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
  const { dragging, bind } = useDrag<DragItem>(onDrop);

  const pick = (slot: number, servant: ServantSummary, support: boolean) => {
    if (!party) return;
    // One support: picking another one here empties the old one's slot.
    const slots = party.slots.map((s, i) => (support && s?.support && i !== slot ? null : s));
    slots[slot] = { servant_id: servant.id, ce_id: party.slots[slot]?.ce_id ?? null, support };
    setSlots(slots);
    setPicking(null);
  };
  const clear = (slot: number) => {
    if (!party) return;
    setSlots(party.slots.map((s, i) => (i === slot ? null : s)));
    setPicking(null);
  };
  const setCe = (slot: number, ceId: number | null) => {
    if (!party) return;
    setSlots(party.slots.map((s, i) => (i === slot && s ? { ...s, ce_id: ceId } : s)));
    setCePicking(null);
  };

  // ---- Bond ------------------------------------------------------------------------------------

  // Saved when I change them (not when they're loaded).
  const rulesChanged = useRef(false);
  const changeRules = useCallback((next: BondRules) => { rulesChanged.current = true; setRules(next); }, []);
  useEffect(() => {
    if (!rulesChanged.current) return;
    const timer = setTimeout(() => saveBondRules(supabase, account.user.id, rules).catch(error => host.toast(`Couldn't save the formula: ${error.message}`, "error")), SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [rules, supabase, account.user.id, host]);

  const applyGains = useCallback((changes: { servantId: number; before: OwnedServant; after: BondResult }[]) => {
    setAdding(false);
    const real = changes.filter(c => c.after.added > 0);
    if (!real.length) return;
    const save = (list: { servantId: number; o: OwnedServant }[]) => Promise.all(list.map(({ servantId, o }) => {
      onOwnedChange(servantId, o);
      return saveBond(supabase, servantId, o);
    }));
    save(real.map(c => ({ servantId: c.servantId, o: { ...c.before, bond_level: c.after.bond_level, bond_points_left: c.after.bond_points_left } })))
      .then(() => host.toast(`Bond added to ${real.length} servant${real.length > 1 ? "s" : ""}`, {
        action: {
          label: "Undo",
          onClick: () => void save(real.map(c => ({ servantId: c.servantId, o: c.before })))
            .catch(error => host.toast(`Couldn't undo: ${error.message}`, "error")),
        },
      }))
      .catch(error => host.toast(`Couldn't save the bond: ${error.message}`, "error"));
  }, [supabase, host, onOwnedChange]);

  // ---- Page ------------------------------------------------------------------------------------

  if (loadError) return <p className="py-6 text-sm text-rose-300 sm:text-base">Couldn't load the parties: {loadError}</p>;
  if (!parties) return <p className="py-6 text-sm text-gray-400 sm:text-base">Loading…</p>;

  const options = parties.map(p => ({ key: p.id, name: p.name }));
  const takenIds = new Set(filled.filter(m => !m.support).map(m => m.servant.id));
  const slotCard = (i: number) => (
    <SlotCard
      key={i}
      index={i}
      member={members[i]}
      over={dragging?.over === `slot-${i}` && dragging.item.slot !== i}
      lifted={dragging?.item.slot === i ? dragging.item.kind : null}
      bind={bind}
      cePercent={members[i] && !members[i]!.support ? ceFor(members[i]!) : 0}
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
              className="h-11 rounded-xl bg-amber-400/20 px-4 text-sm font-semibold text-amber-100 ring-1 ring-amber-300/60 hover:bg-amber-400/30 disabled:opacity-40 sm:h-10 sm:text-base"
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
                <h2 className={HEADING}>{start === 0 ? "Front" : "Back"}</h2>
                <div className="grid grid-cols-3 gap-2 sm:gap-3">{[start, start + 1, start + 2].map(slotCard)}</div>
              </section>
            ))}
          </div>

          <Synergies members={filled} details={details} lang={lang} faceUrl={faceUrl} />
        </>
      )}

      {/* What's being dragged, under the finger or pointer. */}
      {dragging && party && (() => {
        const m = members[dragging.item.slot];
        if (!m) return null;
        const src = dragging.item.kind === "servant" ? portraitOf(m.servant, faceUrl) : m.ce?.face_url;
        return src ? (
          <img
            src={src}
            alt=""
            style={{ left: dragging.x, top: dragging.y }}
            className={`pointer-events-none fixed z-300 -translate-x-1/2 -translate-y-1/2 rounded-lg opacity-90 shadow-2xl ring-2 ring-sky-300 ${dragging.item.kind === "servant" ? "w-20 sm:w-28" : "size-12 sm:size-14"}`}
          />
        ) : null;
      })()}

      {picking !== null && party && (
        <ServantPicker
          phone={phone}
          slot={picking}
          current={members[picking]}
          servants={servants}
          owned={owned}
          taken={takenIds}
          faceUrl={faceUrl}
          lang={lang}
          onPick={(s, support) => pick(picking, s, support)}
          onClear={() => clear(picking)}
          onClose={() => setPicking(null)}
        />
      )}
      {cePicking !== null && members[cePicking] && (
        <CePicker phone={phone} ces={ces} current={members[cePicking]!.ce?.id ?? null} onPick={id => setCe(cePicking, id)} onClose={() => setCePicking(null)} />
      )}
      {adding && (
        <AddBond
          phone={phone}
          members={filled}
          rules={rules}
          onRules={changeRules}
          ceFor={ceFor}
          faceUrl={faceUrl}
          lang={lang}
          onApply={applyGains}
          onClose={() => setAdding(false)}
        />
      )}
    </div>
  );
}

// ---- A slot -------------------------------------------------------------------------------------

function SlotCard({ index, member, over, lifted, bind, cePercent, faceUrl, lang, onPick, onCe, onOpen }: {
  index: number;
  member: Member | null;
  /** Something dragged is over it. */
  over: boolean;
  /** What of it is being dragged. */
  lifted: DragItem["kind"] | null;
  bind: ReturnType<typeof useDrag<DragItem>>["bind"];
  cePercent: number;
  faceUrl: (path: string) => string;
  lang: Lang;
  onPick: () => void;
  onCe: () => void;
  onOpen: (servant: ServantSummary) => void;
}) {
  const frame = `flex min-w-0 flex-col overflow-hidden rounded-xl bg-white/[0.03] ring-1 transition-shadow ${over ? "ring-2 ring-sky-300" : "ring-white/[0.08]"}`;
  if (!member) {
    return (
      <div data-drop={`slot-${index}`} className={frame}>
        <button type="button" onClick={onPick} aria-label={`Slot ${index + 1}`} className="flex aspect-[512/724] w-full items-center justify-center text-4xl text-gray-600 hover:bg-white/[0.04] hover:text-gray-300">
          +
        </button>
      </div>
    );
  }
  const { servant, owned: mine, ce, support } = member;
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
        className={`relative block aspect-[512/724] w-full touch-manipulation overflow-hidden bg-white/[0.04] select-none ${lifted === "servant" ? "opacity-40" : ""}`}
      >
        {portrait && <img src={portrait} alt="" draggable={false} className="size-full object-cover object-top" />}
        <img src={mine?.grand ? cls.grandIcon : cls.icon} alt="" draggable={false} className="absolute top-1 left-1 size-7 drop-shadow sm:size-10" />
        {support && <span className="absolute bottom-1 left-1 rounded-md bg-sky-500/90 px-1.5 text-xs font-semibold text-white sm:text-sm">Support</span>}
      </button>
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
        <div className="mt-auto flex items-center gap-2 pt-1">
          {ce ? (
            <button
              type="button"
              {...bind({ kind: "ce", slot: index })}
              onClick={onCe}
              title={ce.name_en}
              aria-label={`CE: ${ce.name_en}`}
              className={`touch-manipulation rounded-md select-none ${lifted === "ce" ? "opacity-40" : ""}`}
            >
              <CeIcon ce={ce} className="size-10 sm:size-12" />
            </button>
          ) : (
            <button type="button" onClick={onCe} aria-label="CE" className="flex size-10 items-center justify-center rounded-md border border-dashed border-white/20 text-lg text-gray-500 hover:border-white/40 hover:text-gray-300 sm:size-12">
              +
            </button>
          )}
          {cePercent > 0 && <span className="truncate text-xs font-semibold text-emerald-300 tabular-nums sm:text-sm">+{cePercent}%</span>}
        </div>
      </div>
    </div>
  );
}

// ---- Pickers ------------------------------------------------------------------------------------

function ServantPicker({ phone, slot, current, servants, owned, taken, faceUrl, lang, onPick, onClear, onClose }: {
  phone: boolean;
  slot: number;
  current: Member | null;
  servants: ServantSummary[];
  owned: Map<number, OwnedServant>;
  /** My servants already in the party. */
  taken: Set<number>;
  faceUrl: (path: string) => string;
  lang: Lang;
  onPick: (servant: ServantSummary, support: boolean) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [support, setSupport] = useState(current?.support ?? false);
  const list = useMemo(
    () => servants.filter(s => (support || owned.has(s.id)) && (support || !taken.has(s.id) || s.id === current?.servant.id) && matchesSearch(s, search)),
    [servants, owned, taken, support, search, current],
  );
  const title = `${slot < 3 ? "Front" : "Back"} ${(slot % 3) + 1}`;
  const body = (
    <div className={`space-y-3 ${phone ? "" : "p-6"}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-64"><SearchField value={search} onChange={setSearch} label="Find a servant" /></div>
        <Switch tone="sky" checked={support} onChange={setSupport}>Support</Switch>
        {current && (
          <button type="button" onClick={onClear} className="h-11 rounded-xl px-3 text-sm text-rose-300 hover:bg-rose-500/10 sm:h-10 sm:text-base">Empty the slot</button>
        )}
      </div>
      {list.length > 0
        ? <ServantGrid servants={list} owned={owned} dimMissing={false} faceUrl={faceUrl} onSelect={s => onPick(s, support)} lang={lang} />
        : <p className="py-6 text-center text-sm text-gray-400 sm:text-base">No servants match.</p>}
    </div>
  );
  return phone
    ? <BottomSheet title={title} onClose={onClose}>{body}</BottomSheet>
    : <Dialog title={title} onClose={onClose} wide>{body}</Dialog>;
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
              <span className="block text-xs text-gray-400 tabular-nums sm:text-sm">+{ce.bonus}%{ce.for_all ? " · everyone" : ""}</span>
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

// ---- Adding a quest's bond ----------------------------------------------------------------------

function readJson<T>(key: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? "null") as T) ?? fallback; } catch { return fallback; }
}

function AddBond({ phone, members, rules, onRules, ceFor, faceUrl, lang, onApply, onClose }: {
  phone: boolean;
  members: Member[];
  rules: BondRules;
  onRules: (rules: BondRules) => void;
  ceFor: (m: Member) => number;
  faceUrl: (path: string) => string;
  lang: Lang;
  onApply: (changes: { servantId: number; before: OwnedServant; after: BondResult }[]) => void;
  onClose: () => void;
}) {
  const [base, setBase] = useState(() => readJson<number>(BASE_KEY, 0));
  const [item, setItem] = useState(false);
  const [events, setEvents] = useState<Record<number, number>>(() => readJson(EVENT_KEY, {}));
  const [lantern, setLantern] = useState<Set<number>>(new Set());
  const [formulaOpen, setFormulaOpen] = useState(false);

  const party: GainMember[] = members.map(m => ({
    slot: m.slot, servantId: m.servant.id, support: m.support, bondLevel: m.owned?.bond_level ?? 0, ce: m.support ? 0 : ceFor(m), event: events[m.servant.id] ?? 0,
  }));
  const rows = members.filter(m => !m.support && m.owned).map(m => {
    const gain = bondGain(base, party.find(p => p.servantId === m.servant.id)!, party, rules, item)!;
    const result = applyBond(m.owned!, m.servant.bond_growth, gain.points, lantern.has(m.servant.id));
    return { m, gain, result };
  });

  const apply = () => {
    localStorage.setItem(BASE_KEY, JSON.stringify(base));
    localStorage.setItem(EVENT_KEY, JSON.stringify(events));
    onApply(rows.map(r => ({ servantId: r.m.servant.id, before: r.m.owned!, after: r.result })));
  };
  const setRule = (key: BonusKey, patch: Partial<BondRules["bonuses"][BonusKey]>) =>
    onRules({ ...rules, bonuses: { ...rules.bonuses, [key]: { ...rules.bonuses[key], ...patch } } });

  const body = (
    <div className={`space-y-5 ${phone ? "" : "p-6"}`}>
      <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        <NumberField label="Quest bond" value={base} min={0} max={99999} onChange={setBase} />
        <Switch checked={item} onChange={setItem}>Item +{rules.bonuses.item.rate}%</Switch>
      </div>

      <ul className="divide-y divide-white/[0.06]">
        {rows.map(({ m, gain, result }) => (
          <GainRow
            key={m.servant.id}
            member={m}
            gain={gain}
            result={result}
            event={events[m.servant.id] ?? 0}
            onEvent={v => setEvents(e => ({ ...e, [m.servant.id]: v }))}
            lanternUsed={lantern.has(m.servant.id)}
            onLantern={on => setLantern(s => { const next = new Set(s); if (on) next.add(m.servant.id); else next.delete(m.servant.id); return next; })}
            faceUrl={faceUrl}
            lang={lang}
          />
        ))}
      </ul>

      {/* The formula, mine to change while looking at the results above. */}
      <section className="rounded-xl bg-white/[0.03] p-3 sm:p-4">
        <button type="button" aria-expanded={formulaOpen} onClick={() => setFormulaOpen(o => !o)} className="flex w-full items-center gap-2 text-left">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={`h-3.5 w-3.5 shrink-0 text-gray-400 transition-transform ${formulaOpen ? "rotate-90" : ""}`} aria-hidden>
            <path d="m9 6 6 6-6 6" />
          </svg>
          <span className={HEADING}>Formula</span>
        </button>
        <p className="mt-2 text-sm text-gray-300 sm:text-base">{formulaText(rules)}</p>
        {formulaOpen && (
          <div className="mt-3 space-y-2">
            {BONUS_KEYS.map(key => (
              <div key={key} className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="w-36 text-sm text-gray-300 sm:text-base">{BONUS_LABEL[key]}</span>
                {key === "ce" || key === "event" ? (
                  <span className="w-[7.25rem] text-right text-sm text-gray-500 sm:text-base">{key === "ce" ? "the CEs'" : "per servant"}</span>
                ) : (
                  <input
                    inputMode="numeric"
                    aria-label={`${BONUS_LABEL[key]} %`}
                    value={rules.bonuses[key].rate}
                    onChange={e => setRule(key, { rate: Number(e.target.value.replace(/[^\d.]/g, "")) || 0 })}
                    className="h-9 w-[7.25rem] rounded-xl bg-white/[0.04] px-3 text-right text-base font-semibold text-white tabular-nums focus:ring-1 focus:ring-amber-300/60 focus:outline-none sm:text-sm"
                  />
                )}
                <span className="flex items-center gap-1" role="group" aria-label={`${BONUS_LABEL[key]}: group`}>
                  {[1, 2, 3, 4].map(g => (
                    <button
                      key={g}
                      type="button"
                      aria-pressed={rules.bonuses[key].group === g}
                      onClick={() => setRule(key, { group: g })}
                      className={`size-9 rounded-lg text-sm tabular-nums sm:text-base ${rules.bonuses[key].group === g ? "bg-sky-400/25 text-sky-100 ring-1 ring-sky-300/60" : "bg-white/[0.04] text-gray-400 hover:bg-white/[0.08]"}`}
                    >
                      {g}
                    </button>
                  ))}
                </span>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
              <span className="w-36 text-sm text-gray-300 sm:text-base">Rounding</span>
              <span className="flex items-center gap-1" role="group" aria-label="Rounding">
                {(["floor", "round", "ceil"] as const).map(r => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={rules.rounding === r}
                    onClick={() => onRules({ ...rules, rounding: r })}
                    className={`h-9 rounded-lg px-3 text-sm sm:text-base ${rules.rounding === r ? "bg-sky-400/25 text-sky-100 ring-1 ring-sky-300/60" : "bg-white/[0.04] text-gray-400 hover:bg-white/[0.08]"}`}
                  >
                    {r === "floor" ? "Down" : r === "round" ? "Nearest" : "Up"}
                  </button>
                ))}
              </span>
              <button type="button" onClick={() => onRules(DEFAULT_BOND_RULES)} className="ml-auto h-9 rounded-lg px-3 text-sm text-gray-400 hover:bg-white/[0.06] hover:text-gray-200 sm:text-base">Defaults</button>
            </div>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.06] pt-4">
        <button type="button" onClick={onClose} className="h-10 rounded-xl px-4 text-sm text-gray-300 hover:bg-white/[0.06] sm:text-base">Cancel</button>
        <button
          type="button"
          onClick={apply}
          disabled={base <= 0 || !rows.some(r => r.result.added > 0)}
          className="h-10 rounded-xl bg-amber-400/20 px-5 text-sm font-semibold text-amber-100 ring-1 ring-amber-300/60 hover:bg-amber-400/30 disabled:opacity-40 sm:text-base"
        >
          Add
        </button>
      </div>
    </div>
  );
  return phone
    ? <BottomSheet title="Add bond" onClose={onClose}>{body}</BottomSheet>
    : <Dialog title="Add bond" onClose={onClose} wide>{body}</Dialog>;
}

function GainRow({ member, gain, result, event, onEvent, lanternUsed, onLantern, faceUrl, lang }: {
  member: Member;
  gain: Gain;
  result: BondResult;
  event: number;
  onEvent: (value: number) => void;
  lanternUsed: boolean;
  onLantern: (on: boolean) => void;
  faceUrl: (path: string) => string;
  lang: Lang;
}) {
  const { servant, owned: o } = member;
  const before = o!;
  const counted = BONUS_KEYS.filter(k => gain.terms[k]).map(k => `${BONUS_LABEL[k]} ${gain.terms[k]}%`);
  const blockedByLantern = result.blocked === "lantern" || (lanternUsed && before.bond_level >= 10);
  return (
    // Phones: wrapped; from 640px, columns that line up from row to row (the Lantern's kept free).
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_12rem_10.5rem]">
      <span className="flex min-w-0 flex-1 basis-56 items-center gap-3">
        {servant.face_path && <img src={faceUrl(servant.face_path)} alt="" className="size-11 shrink-0 rounded-lg sm:size-12" />}
        <span className="min-w-0">
          <span className="block truncate text-sm text-gray-100 sm:text-base">{displayName(servant, lang)}</span>
          <span className="block truncate text-xs text-gray-500 sm:text-sm">{member.slot < 3 ? "Front" : "Back"}{counted.length ? ` · ${counted.join(" · ")}` : ""}</span>
        </span>
      </span>
      <label className="flex items-center gap-2 text-sm text-gray-400 sm:text-base">
        Event
        <input
          inputMode="numeric"
          value={event}
          onChange={e => onEvent(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)}
          className="h-9 w-16 rounded-xl bg-white/[0.04] px-2 text-right text-base font-semibold text-white tabular-nums focus:ring-1 focus:ring-amber-300/60 focus:outline-none sm:text-sm"
        />
        %
      </label>
      <span className="w-48 text-right tabular-nums sm:w-auto">
        <span className="block text-sm font-semibold text-emerald-300 sm:text-base">+{result.added.toLocaleString()}</span>
        <span className="block text-xs text-gray-400 sm:text-sm">
          {result.blocked === "max" ? "Bond 16"
            : result.blocked === "lantern" ? "Needs a Lantern"
            : result.blocked === "no data" ? "No bond data"
            : `Bond ${before.bond_level}${result.levels ? ` → ${result.bond_level}` : ""} · ${result.bond_points_left.toLocaleString()} to go`}
        </span>
        {result.added < gain.points && !result.blocked && <span className="block text-xs text-gray-500 sm:text-sm">of {gain.points.toLocaleString()}</span>}
      </span>
      {blockedByLantern ? <Switch checked={lanternUsed} onChange={onLantern} className="w-full sm:w-auto sm:justify-self-end">Lantern used</Switch> : <span className="hidden sm:block" />}
    </li>
  );
}

// ---- Synergies ----------------------------------------------------------------------------------

function Synergies({ members, details, lang, faceUrl }: {
  members: Member[];
  details: Map<number, ServantDetail>;
  lang: Lang;
  faceUrl: (path: string) => string;
}) {
  if (!members.length) return null;
  const given: GivenBuff[] = members.flatMap(m => {
    const d = details.get(m.servant.id);
    return d ? buffsGiven(d) : [];
  });
  const nameOf = (id: number) => {
    const s = members.find(m => m.servant.id === id)?.servant;
    return s ? displayName(s, lang) : "";
  };
  return (
    <section className="space-y-3" aria-label="Synergies">
      <h2 className={HEADING}>Synergies</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {members.map(m => {
          const d = details.get(m.servant.id);
          const gives = given.filter(g => g.giver === m.servant.id);
          const gets = d ? buffsReceived(m.servant.id, d.traits.map(t => t.name), given) : [];
          return (
            <article key={m.slot} className="min-w-0 space-y-3 rounded-xl bg-white/[0.03] p-3 sm:p-4">
              <header className="flex items-center gap-3">
                {m.servant.face_path && <img src={faceUrl(m.servant.face_path)} alt="" className="size-10 shrink-0 rounded-lg sm:size-12" />}
                <span className="min-w-0 truncate text-sm font-medium text-white sm:text-base">{displayName(m.servant, lang)}</span>
                {m.support && <span className="shrink-0 rounded-md bg-sky-500/20 px-1.5 text-xs text-sky-200 sm:text-sm">Support</span>}
              </header>
              {!d ? <p className="text-sm text-gray-500 sm:text-base">Loading…</p> : (
                <>
                  <BuffList title="Gives" empty="Nothing for the others">
                    {gives.map((g, i) => <BuffLine key={i} row={g.row} who={g.row.target ?? ""} source={g.source} />)}
                  </BuffList>
                  <BuffList title="Gets" empty="Nothing from the others">
                    {receivedTotals(gets).map(t => (
                      <BuffLine key={t.key} row={t.row} who={t.givers.map(nameOf).join(", ")} chosen={t.chosen} source={null} />
                    ))}
                  </BuffList>
                </>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

/** What a member gets, the same buff from several added up ("ATK Up 50%" from two), one-ally ones apart. */
function receivedTotals(gets: ReceivedBuff[]): { key: string; row: SkillValue; givers: number[]; chosen: boolean }[] {
  const out = new Map<string, { key: string; row: SkillValue; givers: number[]; chosen: boolean }>();
  for (const g of gets) {
    const key = `${g.row.label}|${g.row.unit}|${g.chosen}|${g.row.only.join(",")}`;
    const had = out.get(key);
    if (!had) { out.set(key, { key, row: { ...g.row }, givers: [g.giver], chosen: g.chosen }); continue; }
    if (!had.givers.includes(g.giver)) had.givers.push(g.giver);
    // Amounts add up when both have one (and no range); turns: the shorter.
    if (had.row.value !== null && g.row.value !== null && had.row.max == null && g.row.max == null) had.row.value += g.row.value;
    else had.row.value = null;
    had.row.turns = had.row.turns && g.row.turns ? Math.min(had.row.turns, g.row.turns) : had.row.turns ?? g.row.turns;
  }
  return [...out.values()];
}

function BuffList({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
  return (
    <div className="space-y-1">
      <h3 className="text-xs font-semibold tracking-wide text-gray-500 uppercase sm:text-sm">{title}</h3>
      {children.length ? <ul className="space-y-1">{children}</ul> : <p className="text-sm text-gray-500 sm:text-base">{empty}</p>}
    </div>
  );
}

function BuffLine({ row, who, source, chosen = false }: { row: SkillValue; who: string; source: string | null; chosen?: boolean }) {
  const amount = amountText(row);
  const notes = notesText(row);
  return (
    <li className="text-sm leading-snug sm:text-base">
      <span className="text-gray-100">{row.label}</span>
      {amount && <span className="font-semibold text-white"> {amount}</span>}
      <span className="text-gray-500">
        {" · "}{who}{chosen ? " (one ally)" : ""}{notes ? `, ${notes}` : ""}{source ? ` · ${source}` : ""}
      </span>
    </li>
  );
}
