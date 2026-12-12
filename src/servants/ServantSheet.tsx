// One servant: my progress on it (editable, saved as I go), then its skills, append skills, Noble
// Phantasm and traits. A dialog on desktop, a bottom sheet on phones; its address is
// /m/fgo/servant/<number>, so Back closes it and it can be linked to.
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Account, HostServices } from "@reavir/module-contract";
import { artUrl, type OwnedServant } from "../api/catalog";
import {
  DEFAULT_SKILLS, effectText, loadServant, loadSkillLevels, npEntries, removeOwned, saveOwned,
  type NoblePhantasm, type ServantDetail, type Skill, type SkillLevels, type SkillSlot,
} from "../api/servant";
import { amountText, notesText, textWithNumbers, triggeredText, type Placement, type SkillValue } from "../api/skillValues";
import {
  applyTextEdits, changedFields, saveTextEdit, TEXT_FIELDS, textEditKey,
  type TextEdit, type TextFields, type TextKind,
} from "../api/textEdits";
import placements from "../data/skillTextPlacement.json";
import { BottomSheet, EditButton, Switch } from "@reavir/ui";
import { Dialog } from "../ui/Dialog";
import { NumberField, Stepper } from "../ui/Stepper";
import { BondGems } from "../ui/BondCrystal";
import { createPortal } from "react-dom";
import { JpName, L, useLang } from "../i18n/lang";
import { pointsForNext, totalPoints } from "./bond";
import { MAX_BOND } from "../bond/check";
import { classInfo } from "./classes";
import { grandChange, type GrandServant } from "./grand";
import { displayName } from "./filter";
import { loadServantBondCe, loadServantEffects, type BondCeInfo, type Effect } from "../api/effects";
import { groupEffects, KIND_LABEL, SOURCE_LABEL } from "./effects";

/** The highest level, with Holy Grails (every servant). */
const MAX_LEVEL = 120;

interface ServantSheetProps {
  collectionNo: number;
  account: Account;
  host: HostServices;
  phone: boolean;
  /** My progress on this servant, from the list (undefined: not mine). */
  owned: OwnedServant | undefined;
  /** Tells the list, so its level badges stay right. */
  onOwnedChange: (servantId: number, owned: OwnedServant | null) => void;
  /** My Grand Servants now (for the class rules), with their names. */
  grands: (GrandServant & { name: string })[];
  /** Others that stop being Grand when this one becomes it (the Grand of its class). */
  onUngrand: (servantIds: number[]) => void;
  /** My corrections to names and texts, loaded by the module (the list shows corrected names too). */
  textEdits: Map<string, TextEdit>;
  onTextEditsChange: (update: (edits: Map<string, TextEdit>) => Map<string, TextEdit>) => void;
  onClose: () => void;
}

/** Edits are saved this long after the last change, so a run of + taps is one save. */
const SAVE_DELAY_MS = 600;

const CARD_STYLE: Record<string, string> = {
  quick: "bg-emerald-500/20 text-emerald-200 ring-emerald-400/40",
  arts: "bg-sky-500/20 text-sky-200 ring-sky-400/40",
  buster: "bg-rose-500/20 text-rose-200 ring-rose-400/40",
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Load =
  | { status: "loading" }
  | { status: "ready"; servant: ServantDetail }
  | { status: "missing" }
  | { status: "error"; message: string };

export function ServantSheet({ collectionNo, account, host, phone, owned, onOwnedChange, grands, onUngrand, textEdits, onTextEditsChange, onClose }: ServantSheetProps) {
  const { supabase } = account;
  const { lang } = useLang();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [skills, setSkills] = useState<SkillLevels | null>(null);
  const [editMode, setEditMode] = useState(false);

  // Correction forms open in edit mode: each saves itself when the sheet closes or edit mode ends.
  const [openForms] = useState(() => new Set<() => void>());
  /** Settles what's being typed (a number field commits when left) and saves the open correction forms. */
  const settle = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    for (const save of [...openForms]) save();
  }, [openForms]);
  const toggleEdit = useCallback(() => {
    if (editMode) settle();
    setEditMode(m => !m);
  }, [editMode, settle]);
  const close = useCallback(() => { settle(); onClose(); }, [settle, onClose]);

  useEffect(() => {
    let active = true;
    setLoad({ status: "loading" });
    loadServant(supabase, collectionNo)
      .then(servant => active && setLoad(servant ? { status: "ready", servant } : { status: "missing" }))
      .catch(error => active && setLoad({ status: "error", message: error.message }));
    return () => { active = false; };
  }, [supabase, collectionNo]);

  // My corrections to names and texts (fgo_text_edits), from the module: applied to the servant shown.
  const setTextEdits = onTextEditsChange;

  const textEditing = useMemo<TextEditing>(() => ({
    save: async (kind, item, fields) => {
      const edit: TextEdit = { kind, source_id: item.id, ...fields };
      try {
        await saveTextEdit(supabase, account.user.id, edit);
      } catch (error) {
        host.toast(`Couldn't save the correction: ${(error as Error).message}`, "error");
        throw error;
      }
      setTextEdits(edits => {
        const next = new Map(edits);
        if (TEXT_FIELDS.some(f => fields[f])) next.set(textEditKey(kind, item.id), edit);
        else next.delete(textEditKey(kind, item.id));
        return next;
      });
    },
  }), [supabase, account.user.id, host, setTextEdits]);

  const servantId = load.status === "ready" ? load.servant.id : null;

  // T switches edit mode, except while typing in a field.
  const ready = load.status === "ready";
  useEffect(() => {
    if (!ready) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "t" || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable='true']")) return;
      e.preventDefault();
      toggleEdit();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [ready, toggleEdit]);

  // What it's effective against, and its bond CE: shown once they arrive (empty before the sync
  // has filled them).
  const [extras, setExtras] = useState<{ effects: (Effect & { trait: string })[]; bondCe: BondCeInfo | null } | null>(null);
  useEffect(() => {
    if (servantId === null) return;
    let active = true;
    Promise.all([loadServantEffects(supabase, servantId), loadServantBondCe(supabase, servantId)])
      .then(([effects, bondCe]) => active && setExtras({ effects, bondCe }))
      .catch(() => active && setExtras({ effects: [], bondCe: null }));
    return () => { active = false; };
  }, [supabase, servantId]);
  const isOwned = owned !== undefined;

  // My skill levels, once the servant is known and is mine. Not when they were set here (adding it,
  // or an edit made before they arrived): the database would only have older ones.
  const skillsSetHere = useRef(false);
  useEffect(() => {
    if (servantId === null || !isOwned) { setSkills(null); skillsSetHere.current = false; return; }
    if (skillsSetHere.current) return;
    let active = true;
    loadSkillLevels(supabase, servantId)
      .then(levels => active && !skillsSetHere.current && setSkills(levels))
      .catch(error => active && host.toast(`Couldn't load the skill levels: ${error.message}`, "error"));
    return () => { active = false; };
  }, [supabase, servantId, isOwned, host]);

  // Saving: the latest edit waits SAVE_DELAY_MS, and goes at once when the sheet closes.
  const pending = useRef<{ owned: OwnedServant; skills: SkillLevels } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const edit = pending.current;
    pending.current = null;
    if (!edit) return;
    saveOwned(supabase, account.user.id, edit.owned, edit.skills)
      .catch(error => host.toast(`Couldn't save: ${error.message}`, "error"));
  }, [supabase, account, host]);

  useEffect(() => flush, [flush]);

  const edit = (nextOwned: OwnedServant, nextSkills: SkillLevels) => {
    onOwnedChange(nextOwned.servant_id, nextOwned);
    skillsSetHere.current = true;
    setSkills(nextSkills);
    pending.current = { owned: nextOwned, skills: nextSkills };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  };

  const add = (servant: ServantDetail) => {
    const fresh: OwnedServant = {
      servant_id: servant.id, level: 1, ascension: 0, np_level: 1, bond_level: 0,
      bond_points_left: pointsForNext(servant.bond_growth, 0) ?? 0,
      grand: false,
    };
    skillsSetHere.current = true;
    setSkills(DEFAULT_SKILLS);
    onOwnedChange(servant.id, fresh);
    saveOwned(supabase, account.user.id, fresh, DEFAULT_SKILLS).catch(error => {
      onOwnedChange(servant.id, null);
      host.toast(`Couldn't add ${servant.name_en ?? servant.name_jp}: ${error.message}`, "error");
    });
  };

  const remove = (servant: ServantDetail) => {
    if (!owned) return;
    const before = { owned, skills: skills ?? DEFAULT_SKILLS };
    pending.current = null;
    if (timer.current) clearTimeout(timer.current);
    const name = servant.name_en ?? servant.name_jp;
    onOwnedChange(servant.id, null);
    removeOwned(supabase, servant.id)
      .then(() => host.toast(`${name} removed from your servants`, {
        action: {
          label: "Undo",
          onClick: () => {
            onOwnedChange(servant.id, before.owned);
            saveOwned(supabase, account.user.id, before.owned, before.skills)
              .catch(error => {
                onOwnedChange(servant.id, null);
                host.toast(`Couldn't put ${name} back: ${error.message}`, "error");
              });
          },
        },
      }))
      .catch(error => {
        onOwnedChange(servant.id, before.owned);
        host.toast(`Couldn't remove ${name}: ${error.message}`, "error");
      });
  };

  // With my corrections in (a servant's name too, so the title shows it).
  const shown = useMemo(() => (load.status === "ready" ? applyTextEdits(load.servant, textEdits) : null), [load, textEdits]);
  const title = shown ? displayName(shown, lang) : `Servant #${collectionNo}`;
  // Both names in the title bar, the chosen language's first, with furigana over the Japanese one.
  const english = shown?.name_en ? <span key="en" className="font-semibold text-white">{shown.name_en}</span> : null;
  const japanese = shown && <JpName key="jp" text={shown.name_jp} parts={shown.name_furigana} className="font-medium text-gray-100" />;
  const heading = shown && (
    <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xl leading-snug sm:text-2xl min-[120rem]:text-3xl">
      {lang === "jp" ? [japanese, english] : [english, japanese]}
    </span>
  );

  const levels = owned ? skills : null;
  const sheetMode: SheetMode = {
    editMode,
    levels,
    setLevel: (kind, index, level) => {
      if (!owned || !skills) return;
      edit(owned, { ...skills, [kind]: skills[kind].map((l, j) => (j === index ? level : l)) });
    },
  };
  const change = (patch: Partial<OwnedServant>) => { if (owned) edit({ ...owned, ...patch }, skills ?? DEFAULT_SKILLS); };

  const body = (
    <>
      {load.status === "loading" && <p className="p-6 text-sm sm:text-base text-gray-400">Loading…</p>}
      {load.status === "missing" && <p className="p-6 text-sm sm:text-base text-gray-400">There's no servant #{collectionNo}.</p>}
      {load.status === "error" && <p className="p-6 text-sm sm:text-base text-rose-300">Couldn't load this servant: {load.message}</p>}
      {load.status === "ready" && (
        <TextEditingContext.Provider value={textEditing}>
        <OpenFormsContext.Provider value={openForms}>
        <SheetModeContext.Provider value={sheetMode}>
        <ServantBody
          servant={shown!}
          phone={phone}
          art={path => artUrl(supabase, path)}
          extras={extras}
          bond={owned && <BondView servant={load.servant} owned={owned} onChange={change} />}
          grand={owned?.grand ?? false}
          grandSwitch={owned && (
            <GrandSwitch
              servant={load.servant}
              grand={owned.grand}
              grands={grands}
              onChange={on => {
                if (!on) { change({ grand: false }); return; }
                const result = grandChange({ servantId: load.servant.id, className: load.servant.class_name }, grands);
                if (!result.ok) return;
                change({ grand: true });
                if (result.replaces.length) onUngrand(result.replaces);
              }}
            />
          )}
          progress={
            owned ? (
              <Progress
                owned={owned}
                onChange={change}
                onRemove={() => remove(load.servant)}
              />
            ) : (
              <button
                type="button"
                onClick={() => add(load.servant)}
                className="w-full rounded-xl bg-amber-400/15 py-3 text-sm sm:text-base font-semibold text-amber-100 ring-1 ring-amber-300/50 hover:bg-amber-400/25"
              >
                Add to my servants
              </button>
            )
          }
        />
        </SheetModeContext.Provider>
        </OpenFormsContext.Provider>
        </TextEditingContext.Provider>
      )}
    </>
  );

  // The edit switch: in the header, so it's in view wherever the sheet is scrolled to.
  const editSwitch = load.status === "ready" && (
    <EditButton look="square" pressed={editMode} onClick={toggleEdit} label={editMode ? "Done editing" : "Edit"} />
  );

  return phone
    ? <BottomSheet title={title} heading={heading} onClose={close} headerAction={editSwitch}>{body}</BottomSheet>
    : <Dialog title={title} heading={heading} onClose={close} wide headerAction={editSwitch}>{body}</Dialog>;
}

/**
 * The sheet's edit mode, switched by the square edit button in its header (always in view), and my
 * skill levels for the skills shown. Off, the sheet is read-only; on, the bond, progress and skill
 * levels can be changed and each skill's or Noble Phantasm's text corrected.
 */
interface SheetMode {
  editMode: boolean;
  /** My levels, when the servant is mine and they've loaded; null otherwise. */
  levels: SkillLevels | null;
  setLevel: (kind: keyof SkillLevels, index: number, level: number) => void;
}

const SheetModeContext = createContext<SheetMode>({ editMode: false, levels: null, setLevel: () => {} });

/** The sheet's sections, for the desktop's navigation (ids unique in the page). */
const SECTIONS = [
  { id: "progress", label: "Progress" },
  { id: "effective", label: "Effective against" },
  { id: "skills", label: "Skills" },
  { id: "np", label: "Noble Phantasm" },
  { id: "appends", label: "Append skills" },
  { id: "passives", label: "Passive skills" },
  { id: "bond-ce", label: "Bond CE" },
  { id: "traits", label: "Traits" },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];
const sectionDomId = (id: SectionId) => `fgo-sheet-${id}`;

/** Phones: the portrait over everything, full width; any tap puts it away. */
function PortraitViewer({ src, onClose }: { src: string; onClose: () => void }) {
  return createPortal(
    <div
      role="dialog"
      aria-label="Portrait"
      onClick={onClose}
      className="fixed inset-0 z-300 flex items-center justify-center bg-black/90"
    >
      <img src={src} alt="" className="max-h-full w-full object-contain" />
    </div>,
    document.body,
  );
}

function ServantBody({ servant, phone, art, bond, progress, extras, grand, grandSwitch }: {
  servant: ServantDetail;
  /** My Grand Servant of its class: the grand class icon. */
  grand: boolean;
  /** Edit mode: making it my Grand, or not. */
  grandSwitch: ReactNode;
  phone: boolean;
  art: (path: string) => string;
  /** My bond with it, when it's mine: shown even with the progress folded. */
  bond: ReactNode;
  progress: ReactNode;
  extras: { effects: (Effect & { trait: string })[]; bondCe: BondCeInfo | null } | null;
}) {
  const { lang } = useLang();
  const cls = classInfo(servant.class_name);
  const nps = npEntries(servant.noblePhantasms);
  const [viewing, setViewing] = useState(false);
  const { editMode } = useContext(SheetModeContext);
  const [namingOpen, setNamingOpen] = useState(false);
  useEffect(() => { if (!editMode) setNamingOpen(false); }, [editMode]);
  // The servant as a correctable item: its names (Atlas's kept as the original when corrected).
  const servantItem: TextItem = {
    id: servant.id,
    name_jp: servant.name_jp,
    name_en: servant.name_en,
    detail_jp: null,
    detail_en: null,
    effect_values: [],
    original: servant.originalNames && { ...servant.originalNames, detail_jp: null, detail_en: null },
  };

  // The sections there are, for the navigation.
  const present: Record<SectionId, boolean> = {
    progress: true,
    effective: !!extras && extras.effects.length > 0,
    skills: true,
    np: nps.length > 0,
    appends: servant.append.length > 0,
    passives: servant.passive.length > 0,
    "bond-ce": !!extras?.bondCe,
    traits: true,
  };
  const go = (id: SectionId) => document.getElementById(sectionDomId(id))?.scrollIntoView({ behavior: "smooth", block: "start" });

  const identity = (
    <div className="min-w-0 space-y-1">
      {/* The name is in the title bar (the dialog's or the sheet's). */}
      {servant.originalNames && <EditedBadge />}
      <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-gray-300 sm:gap-x-2 sm:text-lg">
        <img src={grand ? cls.grandIcon : cls.icon} alt="" className={grand ? "h-7 w-7 sm:h-11 sm:w-11" : "h-6 w-6 sm:h-10 sm:w-10"} />
        <span>{grand ? `Grand ${cls.name}` : cls.name}</span>
        <span className="text-amber-300">{"★".repeat(servant.rarity) || "0★"}</span>
        <span className="text-gray-500">#{servant.collection_no}</span>
      </p>
      <p className="text-xs text-gray-500 sm:text-base">
        {capitalize(servant.attribute)} · {capitalize(servant.gender)}{servant.na_released ? "" : " · JP only"}
      </p>
      <div className="flex gap-1 pt-1">
        {servant.cards.map((card, i) => (
          <span key={i} className={`rounded px-1.5 text-xs leading-5 font-semibold uppercase ring-1 sm:px-2 sm:text-base sm:leading-7 ${CARD_STYLE[card] ?? "bg-white/10"}`}>
            {card[0]}
          </span>
        ))}
      </div>
    </div>
  );

  // Edit mode: correcting the servant's names (only those: a servant has no text of its own).
  const grandRow = editMode && grandSwitch;
  const names = editMode && (
    namingOpen
      ? <EditForm kind="servant" item={servantItem} fields={NAME_FIELDS} onDone={() => setNamingOpen(false)} />
      : <CorrectTextLink label="Correct name" onClick={() => setNamingOpen(true)} />
  );

  const sections = (
    <div className="min-w-0 space-y-7">
      <SheetSection id="progress">
        {bond}
        {progress}
      </SheetSection>

      {present.effective && extras && (
        <SheetSection id="effective" title="Effective against">
          <EffectsView servant={servant} effects={extras.effects} bondCe={extras.bondCe} />
        </SheetSection>
      )}

      <SheetSection id="skills" title="Skills">
        <div className="space-y-4">{servant.active.map((slot, i) => <SlotView key={slot.slot} slot={slot} art={art} kind="active" index={i} />)}</div>
      </SheetSection>

      {nps.length > 0 && (
        <SheetSection id="np" title={nps.length > 1 ? "Noble Phantasms" : "Noble Phantasm"}>
          <div className="space-y-4">{nps.map(e => <NpView key={e.np.id} np={e.np} upgrade={e.upgrade} numbered={servant.collection_no !== MASH} />)}</div>
        </SheetSection>
      )}

      {servant.append.length > 0 && (
        <SheetSection id="appends" title="Append skills">
          <div className="space-y-4">{servant.append.map((slot, i) => <SlotView key={slot.slot} slot={slot} art={art} kind="append" index={i} />)}</div>
        </SheetSection>
      )}

      {servant.passive.length > 0 && (
        <SheetSection id="passives" title="Passive skills">
          <div className="space-y-4">{servant.passive.map(skill => <SkillView key={skill.id} skill={skill} art={art} />)}</div>
        </SheetSection>
      )}

      {extras?.bondCe && (
        <SheetSection id="bond-ce" title="Bond CE">
          <BondCeView ce={extras.bondCe} art={art} servantName={displayName(servant, lang)} />
        </SheetSection>
      )}

      <SheetSection id="traits" title="Traits">
        <div className="flex flex-wrap gap-1.5">
          {servant.traits.map(t => (
            <span key={t.id} className="rounded-md bg-white/[0.05] px-2 py-0.5 text-xs sm:text-sm text-gray-300">{t.name}</span>
          ))}
        </div>
      </SheetSection>
    </div>
  );

  if (phone) {
    return (
      <div className="space-y-6">
        <div className="flex items-start gap-3">
          {servant.face_path && (
            <button type="button" onClick={() => setViewing(true)} aria-label="Show the portrait" className="shrink-0">
              <img src={art(servant.face_path)} alt="" className="h-16 w-16 rounded-xl" />
            </button>
          )}
          <div className="min-w-0 flex-1">{identity}</div>
        </div>
        {grandRow}
        {names}
        {sections}
        {viewing && servant.portrait_path && <PortraitViewer src={art(servant.portrait_path)} onClose={() => setViewing(false)} />}
      </div>
    );
  }

  return (
    // The portrait at its own width (512px) where there's room: from 1280px wide; at 1920 and up the
    // sheet is zoomed 1.15×, so its column is 512px ÷ 1.15.
    <div className="grid grid-cols-[20rem_1fr] gap-8 px-6 py-6 min-[80rem]:grid-cols-[32rem_1fr] min-[120rem]:grid-cols-[27.8rem_1fr] min-[120rem]:gap-12 min-[120rem]:px-10">
      {/* Who, and where to go: stays in view while the sections scroll. */}
      <aside className="sticky top-6 max-h-[calc(min(92dvh,60rem)-7rem)] space-y-4 self-start overflow-y-auto min-[90rem]:max-h-[calc(92dvh-7rem)]">
        {servant.portrait_path && <img src={art(servant.portrait_path)} alt="" className="w-full rounded-xl bg-white/[0.03]" />}
        {identity}
        {grandRow}
        {names}
        <nav aria-label="Sections" className="grid grid-cols-2 gap-1">
          {SECTIONS.filter(s => present[s.id]).map(s => (
            <button
              key={s.id}
              type="button"
              onClick={() => go(s.id)}
              className="truncate rounded-lg bg-white/[0.03] px-2 py-1.5 text-left text-xs text-gray-300 hover:bg-white/[0.08] hover:text-white sm:px-3 sm:py-2 sm:text-base"
            >
              {s.id === "np" && nps.length > 1 ? "Noble Phantasms" : s.label}
            </button>
          ))}
        </nav>
      </aside>
      {sections}
    </div>
  );
}

function SheetSection({ id, title, children }: { id: SectionId; title?: string; children: ReactNode }) {
  return (
    <section id={sectionDomId(id)} className="scroll-mt-4 space-y-2">
      {title && <h3 className="text-xs sm:text-sm font-semibold tracking-wide text-gray-400 uppercase">{title}</h3>}
      {children}
    </section>
  );
}

/** Bond as the game shows it: the level of the cap, its gems, and how far to the next. */
function BondView({ servant, owned, onChange }: {
  servant: ServantDetail;
  owned: OwnedServant;
  onChange: (patch: Partial<OwnedServant>) => void;
}) {
  const { editMode: editing } = useContext(SheetModeContext);
  const nextFor = (level: number) => (level >= MAX_BOND ? null : pointsForNext(servant.bond_growth, level));
  const next = nextFor(owned.bond_level);
  const done = next === null ? null : next - owned.bond_points_left;
  const progress = next === null ? 100 : next > 0 ? (100 * (done ?? 0)) / next : 0;
  const total = totalPoints(servant.bond_growth, owned.bond_level, next === null ? 0 : owned.bond_points_left);
  // A new level starts with all its points to go, as in the game.
  const pick = (level: number) => onChange({ bond_level: level, bond_points_left: nextFor(level) ?? 0 });
  return (
    <div className="space-y-3 rounded-xl bg-white/[0.03] p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {/* "Lv. 10 / 16" and the gems, as the game shows them; in edit mode, tap a gem to set the level. */}
        <div className="flex items-center gap-3">
          {/* Room for two digits either way, so the gems don't move when the level does. */}
          <p className="w-14 shrink-0 leading-none sm:w-20">
            <span className="block text-xs font-semibold tracking-wide text-gray-500 uppercase sm:text-sm">Bond</span>
            <span className="text-2xl font-bold text-white tabular-nums sm:text-4xl">{owned.bond_level}</span>
            <span className="text-sm text-gray-500 tabular-nums sm:text-base">/{MAX_BOND}</span>
          </p>
          <BondGems level={owned.bond_level} progress={progress} onPick={editing ? pick : undefined} size="h-6 w-6 sm:h-8 sm:w-8" bigSize="h-12 w-12 sm:h-16 sm:w-16" />
        </div>
        <div className="min-w-40 flex-1 space-y-1">
          {/* The same lines at every level (full at the highest), so the card keeps its height. */}
          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06] sm:h-2">
            <div className="h-full rounded-full bg-amber-300/80" style={{ width: `${progress}%` }} />
          </div>
          {next !== null ? (
            <p className="text-xs text-gray-400 tabular-nums sm:text-base">
              {owned.bond_points_left.toLocaleString()} to bond {owned.bond_level + 1} <span className="text-gray-600">of {next.toLocaleString()}</span>
            </p>
          ) : (
            <p className="text-xs text-amber-200/80 sm:text-base">Highest bond</p>
          )}
          {total !== null && <p className="text-xs text-gray-500 tabular-nums sm:text-base">{total.toLocaleString()} points in all</p>}
        </div>
      </div>
      {editing && (
        <div className="border-t border-white/[0.06] pt-3">
          {next !== null ? (
            <NumberField
              label="Next"
              hint={`of ${next.toLocaleString()}`}
              value={owned.bond_points_left}
              min={0}
              max={next}
              onChange={bond_points_left => onChange({ bond_points_left })}
            />
          ) : (
            // At the highest bond there's nothing to go: the field stays, empty, so nothing moves.
            <NumberField label="Next" hint="highest bond" value={0} min={0} max={0} onChange={() => {}} disabled />
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The rest of my progress (level, ascension, NP level), folded by default under a one-line
 * summary; editable in edit mode (and unfolded for it), with removing the servant there too.
 */
function Progress({ owned, onChange, onRemove }: {
  owned: OwnedServant;
  onChange: (patch: Partial<OwnedServant>) => void;
  onRemove: () => void;
}) {
  const { editMode: editing } = useContext(SheetModeContext);
  const [folded, setFolded] = useState(true);
  // Unfolded while editing: that's when it's wanted.
  const open = editing || !folded;
  const setOpen = (f: (o: boolean) => boolean) => setFolded(!f(open));
  const summary = `Level ${owned.level} · Ascension ${owned.ascension} · NP ${owned.np_level}`;
  return (
    <div className="rounded-xl bg-white/[0.03]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={`h-3.5 w-3.5 shrink-0 text-gray-400 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden>
          <path d="m9 6 6 6-6 6" />
        </svg>
        <span className="text-xs sm:text-sm font-semibold tracking-wide text-gray-400 uppercase">My progress</span>
        <span className="min-w-0 truncate text-sm sm:text-base text-gray-300 tabular-nums">{summary}</span>
      </button>
      {open && (
        <div className="space-y-3 px-3 pb-3">
          {editing ? (
            <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              <Stepper label="Level" hint={`Max ${MAX_LEVEL}`} value={owned.level} min={1} max={MAX_LEVEL} onChange={level => onChange({ level })} />
              <Stepper label="Ascension" value={owned.ascension} min={0} max={4} onChange={ascension => onChange({ ascension })} />
              <Stepper label="NP level" value={owned.np_level} min={1} max={5} onChange={np_level => onChange({ np_level })} />
            </div>
          ) : (
            <dl className="grid grid-cols-3 gap-2 text-sm sm:text-base">
              <div><dt className="text-xs sm:text-sm text-gray-500">Level</dt><dd className="font-semibold text-white tabular-nums">{owned.level} <span className="text-xs sm:text-sm font-normal text-gray-500">/ {MAX_LEVEL}</span></dd></div>
              <div><dt className="text-xs sm:text-sm text-gray-500">Ascension</dt><dd className="font-semibold text-white tabular-nums">{owned.ascension}</dd></div>
              <div><dt className="text-xs sm:text-sm text-gray-500">NP level</dt><dd className="font-semibold text-white tabular-nums">{owned.np_level}</dd></div>
            </dl>
          )}
          {editing && (
            <div className="flex items-center justify-end">
              <button type="button" onClick={onRemove} className="rounded-lg px-3 py-1.5 text-sm sm:text-base text-rose-300 hover:bg-rose-500/10">
                Remove from my servants
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** "7 → 5": the cooldown at level 1 and 10. */
function cooldownText(cooldown: number[]) {
  if (cooldown.length === 0 || cooldown.every(c => c === 0)) return null;
  const first = cooldown[0];
  const last = cooldown.at(-1)!;
  return first === last ? `CD ${first}` : `CD ${first}→${last}`;
}

/**
 * Where each effect's number goes in a skill's or Noble Phantasm's text, written by hand for those
 * no rule fits (src/data/skillTextPlacement.json): by skill id ("np/<id>" for a Noble Phantasm), per
 * language, for each effect the part of the text (from 0, split at ＋ ＆ + &) or null to leave it
 * out of the text. See textWithNumbers.
 */
const PLACEMENTS = placements as Record<string, { jp?: Placement; en?: Placement }>;

/** What the skill and Noble Phantasm views need of either. */
interface TextItem {
  id: number;
  name_jp: string;
  name_en: string | null;
  detail_jp: string | null;
  detail_en: string | null;
  effect_values: SkillValue[];
  original?: TextFields;
}

/** Saving my corrections to names and texts, from anywhere in the sheet. */
interface TextEditing {
  save: (kind: TextKind, item: TextItem, fields: TextFields) => Promise<void>;
}

const TextEditingContext = createContext<TextEditing | null>(null);

/** The sheet's open correction forms, each a way to save it (when the sheet closes or edit mode ends). */
const OpenFormsContext = createContext<Set<() => void> | null>(null);

/** The texts with numbers in them (where their parts line up with the effects). */
function atlasTexts(kind: TextKind, item: TextItem): { en: string | null; jp: string | null } {
  const atlas = item.original ?? item;
  const placement = PLACEMENTS[kind === "np" ? `np/${item.id}` : String(item.id)];
  const en = textWithNumbers(atlas.detail_en, item.effect_values, placement?.en);
  const jp = textWithNumbers(atlas.detail_jp, item.effect_values, placement?.jp);
  return { en: effectText(en?.text ?? atlas.detail_en), jp: effectText(jp?.text ?? atlas.detail_jp) };
}

/**
 * The texts as the sheet shows them: Atlas's with the numbers put in, or my correction exactly as I
 * wrote it (numbers and all: it was made from what the sheet showed, so nothing is put in again).
 */
function numberedTexts(kind: TextKind, item: TextItem): { en: string | null; jp: string | null } {
  const atlas = atlasTexts(kind, item);
  const corrected = (field: "detail_en" | "detail_jp") => !!item.original && item[field] !== item.original[field];
  return {
    en: corrected("detail_en") ? effectText(item.detail_en) : atlas.en,
    jp: corrected("detail_jp") ? effectText(item.detail_jp) : atlas.jp,
  };
}

/** Line icons for whom an effect is for: one person, one ally, a group; an enemy, all of them. */
const TARGET_ICON = {
  self: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7" /></>,
  ally: <><circle cx="10" cy="8" r="3.5" /><path d="M3 20c0-3.9 3.1-7 7-7 1.6 0 3 .5 4.2 1.4M18 14v6M15 17h6" /></>,
  group: <><circle cx="12" cy="7.5" r="3" /><circle cx="5.5" cy="10" r="2.3" /><circle cx="18.5" cy="10" r="2.3" /><path d="M7 20c0-2.8 2.2-5 5-5s5 2.2 5 5M1.5 19c0-2.2 1.8-4 4-4 .8 0 1.5.2 2.1.6M22.5 19c0-2.2-1.8-4-4-4-.8 0-1.5.2-2.1.6" /></>,
  enemy: <><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></>,
  enemies: <><circle cx="9" cy="12" r="5.5" /><circle cx="9" cy="12" r="1.5" /><path d="M9 4v2.5M9 17.5V20M1 12h2.5M14.5 12H16M17 6.5a5.5 5.5 0 0 1 0 11M20 4.5a8.5 8.5 0 0 1 0 15" /></>,
};

/** Each target: its icon and colour (cool for my side, rose for enemies). */
const TARGET_STYLE: Record<string, [keyof typeof TARGET_ICON, string]> = {
  self: ["self", "text-sky-300"],
  "one ally": ["ally", "text-teal-300"],
  "one other ally": ["ally", "text-teal-300"],
  party: ["group", "text-emerald-300"],
  "other allies": ["group", "text-emerald-300"],
  "party incl. sub": ["group", "text-emerald-300"],
  "one enemy": ["enemy", "text-rose-300"],
  "all enemies": ["enemies", "text-rose-300"],
  "other enemies": ["enemies", "text-rose-300"],
};

/** Who gets an effect: an icon in its side's colour, then the word. */
function TargetLabel({ target }: { target: string | null }) {
  if (!target) return <span />;
  const [icon, colour] = TARGET_STYLE[target] ?? [null, "text-gray-500"];
  return (
    <span className={`inline-flex items-center gap-1 ${colour}`}>
      {icon && (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3 shrink-0" aria-hidden>
          {TARGET_ICON[icon]}
        </svg>
      )}
      <span className="opacity-80">{target}</span>
    </span>
  );
}

/** Every value, one effect a line, under the text: nothing lost to the text's wording. */
function ValuesView({ values }: { values: SkillValue[] }) {
  if (values.length === 0) return null;
  return (
    // Two columns: who gets it, as wide as this list's longest ("party", "self"), then the effect.
    <ul className="grid grid-cols-[max-content_1fr] gap-x-2.5 gap-y-0.5 pt-1 text-xs sm:text-sm leading-snug">
      {values.map((row, i) => {
        const amount = amountText(row);
        const notes = notesText(row);
        // A pick-an-ally skill: a heading before each pick's values ("If you choose yourself").
        const branchStart = row.branch && row.branch !== values[i - 1]?.branch;
        return (
          <Fragment key={i}>
          {branchStart && <li className="col-span-2 pt-1 text-xs sm:text-sm font-medium text-gray-400">{row.branch}</li>}
          <li className="contents text-gray-300">
            <TargetLabel target={row.target} />
            <span className="min-w-0 text-gray-300">
              {row.label}
              {amount && <span className="font-semibold text-white"> {amount}</span>}
              {row.from.length > 0 && <span> → {triggeredText(row)}</span>}
              {notes && <span className="text-gray-500"> ({notes})</span>}
              {row.unknown && <span className="text-amber-300/80"> ?</span>}
            </span>
          </li>
          </Fragment>
        );
      })}
    </ul>
  );
}

const EditedBadge = () => (
  <span className="rounded bg-sky-400/15 px-1.5 text-xs sm:text-sm text-sky-200">Edited</span>
);

const FIELD_LABEL: Record<(typeof TEXT_FIELDS)[number], string> = {
  name_en: "Name (EN)",
  name_jp: "Name (JP)",
  detail_en: "Text (EN)",
  detail_jp: "Text (JP)",
};

/**
 * Correcting a name or text in place. Blank keeps Atlas's; the original is shown under a field I've
 * changed. "Atlas's text" removes every correction of this one.
 */
function EditForm({ kind, item, onDone, fields = TEXT_FIELDS }: { kind: TextKind; item: TextItem; onDone: () => void; fields?: readonly (typeof TEXT_FIELDS)[number][] }) {
  const editing = useContext(TextEditingContext);
  // The texts as the sheet shows them, numbers and all, to correct; compared with Atlas's as the
  // sheet would show it, so only what I actually change is saved (and saved as I wrote it).
  const atlasNames = item.original ?? item;
  const atlas = atlasTexts(kind, item);
  const original: TextFields = { name_jp: atlasNames.name_jp, name_en: atlasNames.name_en, detail_jp: atlas.jp, detail_en: atlas.en };
  const [values, setValues] = useState<TextFields>(() => {
    const shown = numberedTexts(kind, item);
    return { name_jp: item.name_jp, name_en: item.name_en, detail_jp: shown.jp, detail_en: shown.en };
  });
  const [saving, setSaving] = useState(false);
  // Saved without Save when the sheet closes or edit mode ends, if anything was changed.
  const forms = useContext(OpenFormsContext);
  const [start] = useState(values);
  const saveOnLeave = useRef(() => {});
  useEffect(() => {
    saveOnLeave.current = () => {
      if (!editing || saving || !fields.some(f => (values[f] ?? "") !== (start[f] ?? ""))) return;
      editing.save(kind, item, changedFields(original, values)).catch(() => {});
    };
  });
  useEffect(() => {
    if (!forms) return;
    const run = () => saveOnLeave.current();
    forms.add(run);
    return () => { forms.delete(run); };
  }, [forms]);
  if (!editing) return null;
  const save = (fields: TextFields) => {
    setSaving(true);
    editing.save(kind, item, fields).then(onDone, () => setSaving(false));
  };
  return (
    <form
      className="space-y-2 rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/10"
      onSubmit={e => { e.preventDefault(); save(changedFields(original, values)); }}
    >
      {fields.map(field => {
        const changed = (values[field] ?? "") !== (original[field] ?? "");
        const long = field.startsWith("detail");
        const common = {
          value: values[field] ?? "",
          onChange: (e: { target: { value: string } }) => setValues(v => ({ ...v, [field]: e.target.value })),
          lang: field.endsWith("jp") ? "ja" : undefined,
          className: "w-full rounded-lg bg-black/30 px-2.5 py-1.5 text-base text-gray-100 ring-1 sm:text-sm ring-white/10 focus:ring-sky-400/60 focus:outline-none",
        };
        return (
          <label key={field} className="block space-y-1">
            <span className="text-xs sm:text-sm text-gray-400">{FIELD_LABEL[field]}</span>
            {long ? <textarea rows={3} {...common} /> : <input type="text" {...common} />}
            {/* Atlas's text untouched, always (the reference for where a number belongs), and as the
                sheet showed it with the numbers put in, once I've changed it. */}
            {long && atlasNames[field] && (
              <span className="block text-xs sm:text-sm text-gray-500" lang={common.lang}>
                <span className="text-gray-400">Original (Atlas): </span>{effectText(atlasNames[field])}
              </span>
            )}
            {changed && original[field] && (long ? original[field] !== effectText(atlasNames[field]) : true) && (
              <span className="block text-xs sm:text-sm text-gray-500" lang={common.lang}>
                <span className="text-gray-400">{long ? "Atlas with numbers: " : "Atlas: "}</span>{original[field]}
              </span>
            )}
          </label>
        );
      })}
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="submit" disabled={saving} className="rounded-lg bg-sky-400/20 px-3 py-1.5 text-sm sm:text-base font-medium text-sky-100 ring-1 ring-sky-300/40 hover:bg-sky-400/30 disabled:opacity-50">
          Save
        </button>
        <button type="button" onClick={onDone} disabled={saving} className="rounded-lg px-3 py-1.5 text-sm sm:text-base text-gray-300 hover:bg-white/10">
          Cancel
        </button>
        {item.original && (
          <button
            type="button"
            disabled={saving}
            onClick={() => save({ name_jp: null, name_en: null, detail_jp: null, detail_en: null })}
            className="ml-auto rounded-lg px-3 py-1.5 text-sm sm:text-base text-gray-400 hover:bg-white/10 hover:text-gray-200"
          >
            Atlas's text
          </button>
        )}
      </div>
    </form>
  );
}

function SkillView({ skill, art, badge, subtitle, level, levelPicker }: {
  skill: Skill;
  art: (path: string) => string;
  badge?: ReactNode;
  subtitle?: ReactNode;
  /** My level of it, shown in the title line. */
  level?: ReactNode;
  /** Edit mode: choosing my level of it, under its name. */
  levelPicker?: ReactNode;
}) {
  const { editMode } = useContext(SheetModeContext);
  const [editing, setEditing] = useState(false);
  // Leaving edit mode closes a correction left open.
  useEffect(() => { if (!editMode) setEditing(false); }, [editMode]);
  const { en: detailEn, jp: detailJp } = numberedTexts("skill", skill);
  const cd = cooldownText(skill.cooldown);
  return (
    <div className="flex gap-3">
      {skill.icon_path
        ? <img src={art(skill.icon_path)} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-lg" />
        : <div className="h-10 w-10 shrink-0 rounded-lg bg-white/[0.05]" />}
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm sm:text-base">
          <span className="font-medium text-white"><L en={skill.name_en} jp={skill.name_jp} /></span>
          {badge}
          {skill.original && <EditedBadge />}
          {cd && <span className="text-xs sm:text-sm text-gray-500">{cd}</span>}
          {!editMode && level && <span className="ml-auto self-center">{level}</span>}
        </p>
        {subtitle}
        {editMode && levelPicker}
        {editing
          ? <EditForm kind="skill" item={skill} onDone={() => setEditing(false)} />
          : (detailEn || detailJp) && <p className="text-sm sm:text-base leading-snug text-gray-400"><L en={detailEn} jp={detailJp} /></p>}
        {editMode && !editing && <CorrectTextLink onClick={() => setEditing(true)} />}
        {/* Shown while editing too: the reference for the numbers. */}
        <ValuesView values={skill.effect_values} />
      </div>
    </div>
  );
}

/** My level of a skill: "Lv 10", or "Locked" for an append skill not unlocked. */
function LevelBadge({ kind, index }: { kind: keyof SkillLevels; index: number }) {
  const { levels } = useContext(SheetModeContext);
  const level = levels?.[kind][index];
  if (level === undefined) return null;
  return kind === "append" && level === 0
    ? <span className="rounded-md bg-white/[0.04] px-1.5 text-xs sm:text-sm text-gray-500">Locked</span>
    : <span className={`rounded-md px-1.5 text-xs sm:text-sm font-semibold tabular-nums ${level === 10 ? "bg-amber-400/15 text-amber-200" : "bg-white/[0.06] text-gray-200"}`}>Lv {level}</span>;
}

/** Edit mode: my level of a skill, chosen from one row (– for an append skill not unlocked, 1-10). */
function LevelPicker({ kind, index }: { kind: keyof SkillLevels; index: number }) {
  const { levels, setLevel } = useContext(SheetModeContext);
  const level = levels?.[kind][index];
  if (level === undefined) return null;
  const choices = kind === "append" ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const name = `${kind === "append" ? "Append skill" : "Skill"} ${index + 1} level`;
  return (
    // One row of equal buttons, however narrow the screen: the numbers say what it is.
    <div className="flex max-w-md gap-1 py-1" role="radiogroup" aria-label={name}>
      {choices.map(l => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={level === l}
          aria-label={l === 0 ? "Not unlocked" : `Level ${l}`}
          onClick={() => setLevel(kind, index, l)}
          className={`h-7 min-w-0 flex-1 rounded-md text-xs sm:text-sm font-semibold tabular-nums transition-colors
            ${level === l
              ? l === 10 ? "bg-amber-400/25 text-amber-100 ring-1 ring-amber-300/60" : "bg-sky-400/25 text-sky-100 ring-1 ring-sky-300/60"
              : "bg-white/[0.04] text-gray-400 hover:bg-white/[0.1] hover:text-gray-100"}`}
        >
          {l === 0 ? "–" : l}
        </button>
      ))}
    </div>
  );
}

/**
 * Edit mode: making a servant of mine my Grand of its class. Taking it replaces the Grand of its
 * class; in an extra group already holding two Grands of other classes, it can't be taken (those two named).
 */
function GrandSwitch({ servant, grand, grands, onChange }: {
  servant: ServantDetail;
  grand: boolean;
  grands: (GrandServant & { name: string })[];
  onChange: (on: boolean) => void;
}) {
  const cls = classInfo(servant.class_name);
  const change = grand ? null : grandChange({ servantId: servant.id, className: servant.class_name }, grands);
  const blocked = change && !change.ok ? change : null;
  const replaces = change && change.ok ? grands.filter(g => change.replaces.includes(g.servantId)) : [];
  return (
    <div className="space-y-1">
      <Switch tone="sky" checked={grand} disabled={!!blocked} onChange={onChange}>
        <span className="flex items-center gap-1.5">
          <img src={cls.grandIcon} alt="" className="h-7 w-7 sm:h-10 sm:w-10" />
          My Grand {cls.name}
        </span>
      </Switch>
      {blocked && <p className="text-xs text-amber-200/80 sm:text-base">{blocked.group}: {grands.filter(g => blocked.grands.includes(g.servantId)).map(g => g.name).join(", ")}</p>}
      {replaces.length > 0 && <p className="text-xs text-gray-500 sm:text-base">Now: {replaces.map(g => g.name).join(", ")}</p>}
    </div>
  );
}

/** Edit mode: opens the correction of a skill's or Noble Phantasm's name and text. */
function CorrectTextLink({ onClick, label = "Correct name or text" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="text-xs text-sky-300 hover:text-sky-200 hover:underline sm:text-base">
      {label}
    </button>
  );
}

/** A servant's correction: its names only. */
const NAME_FIELDS = ["name_en", "name_jp"] as const;

function SlotView({ slot, art, kind, index }: { slot: SkillSlot; art: (path: string) => string; kind: keyof SkillLevels; index: number }) {
  const latest = slot.versions.at(-1)!;
  const earlier = slot.versions.slice(0, -1);
  return (
    <SkillView
      skill={latest}
      art={art}
      level={<LevelBadge kind={kind} index={index} />}
      levelPicker={<LevelPicker kind={kind} index={index} />}
      badge={earlier.length > 0 && <span className="rounded bg-amber-400/15 px-1.5 text-xs sm:text-sm text-amber-200">Rank-up {earlier.length}</span>}
      // What it was before its rank-ups ("Charisma B"), under its name in the rank-up badge's colour: part of the
      // title, not of what it does.
      subtitle={earlier.length > 0 && (
        <p className="text-xs sm:text-sm text-amber-200/60">
          {earlier.map((s, i) => <span key={s.id}>{i > 0 && " → "}<L en={s.name_en} jp={s.name_jp} /></span>)}
        </p>
      )}
    />
  );
}

/** Atlas's effect flags: whom a Noble Phantasm hits (or that it doesn't attack). */
const NP_TARGET: Record<string, string> = { attackEnemyAll: "AoE", attackEnemyOne: "Single target", support: "Support" };

/** Mash's Noble Phantasm is upgraded by the story, six times so far: "Upgraded", without the count. */
const MASH = 1;

function NpView({ np, upgrade, numbered }: { np: NoblePhantasm; upgrade: number; numbered: boolean }) {
  const { editMode } = useContext(SheetModeContext);
  const [editing, setEditing] = useState(false);
  useEffect(() => { if (!editMode) setEditing(false); }, [editMode]);
  const target = np.effect_flags.map(f => NP_TARGET[f]).find(Boolean);
  const { lang } = useLang();
  const { en: detailEn, jp: detailJp } = numberedTexts("np", np);
  return (
    <div className="flex gap-3">
      {/* Its card where a skill has its icon, so the texts line up with the skills'. */}
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[9px] font-bold tracking-wide uppercase ring-1 ${CARD_STYLE[np.card] ?? "bg-white/10"}`}>
        {np.card}
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
      <p className="flex flex-wrap items-baseline gap-x-2 text-sm sm:text-base">
        <span className="font-medium text-white"><L en={np.name_en} jp={np.name_jp} /></span>
        {np.rank && <span className="text-xs sm:text-sm text-gray-400">{np.rank}</span>}
        {target && <span className="text-xs sm:text-sm text-gray-400">{target}</span>}
        {upgrade > 0 && <span className="rounded bg-amber-400/15 px-1.5 text-xs sm:text-sm text-amber-200">{numbered ? `Upgrade ${upgrade}` : "Upgraded"}</span>}
        {np.original && <EditedBadge />}
      </p>
      {editing ? (
        <EditForm kind="np" item={np} onDone={() => setEditing(false)} />
      ) : (
        <>
          {/* Its reading (the game's ruby, e.g. エクスカリバー), and the Japanese name in English mode. */}
          {(np.ruby || np.name_en) && (
            <p className="text-xs sm:text-sm text-gray-500" lang="ja">
              {lang === "en" && np.name_en ? np.name_jp : ""}
              {np.ruby && np.ruby !== np.name_jp ? `${lang === "en" && np.name_en ? " " : ""}(${np.ruby})` : ""}
            </p>
          )}
          {(np.type_en || np.type_jp) && <p className="text-xs sm:text-sm text-gray-400"><L en={np.type_en} jp={np.type_jp} /></p>}
          {(detailEn || detailJp) && <p className="text-sm sm:text-base leading-snug text-gray-400"><L en={detailEn} jp={detailJp} /></p>}
          {editMode && <CorrectTextLink onClick={() => setEditing(true)} />}
        </>
      )}
      {/* Shown while editing too: the reference for the numbers. */}
      <ValuesView values={np.effect_values} />
      </div>
    </div>
  );
}

/** Per enemy trait, what works against it and where it comes from. */
function EffectsView({ servant, effects, bondCe }: { servant: ServantDetail; effects: (Effect & { trait: string })[]; bondCe: BondCeInfo | null }) {
  const { lang } = useLang();
  const pick = (x: { name_en: string | null; name_jp: string } | undefined) => (x ? displayName(x, lang) : null);
  const allSkills = (slots: SkillSlot[]) => slots.flatMap(s => s.versions);
  const nameOf = (source: Effect["source"], id: number): string => {
    const name = source === "np" ? pick(servant.noblePhantasms.find(n => n.id === id))
      : source === "skill" ? pick(allSkills(servant.active).find(s => s.id === id))
        : source === "append" ? pick(allSkills(servant.append).find(s => s.id === id))
          : source === "passive" ? pick(servant.passive.find(s => s.id === id))
            : bondCe ? pick(bondCe) : null;
    return name ?? SOURCE_LABEL[source];
  };
  const groups = groupEffects(effects, nameOf);
  // A table: the enemy trait on the left (above, on phones), then one line per source: where it
  // comes from in a column of its own, its name, and what it does as tags.
  return (
    <ul className="grid gap-x-4 gap-y-3 sm:grid-cols-[max-content_1fr]">
      {groups.map(g => (
        <li key={g.traitId} className="contents">
          <span className="self-start justify-self-start rounded-md bg-rose-400/15 px-2 py-0.5 text-sm sm:text-base font-medium text-rose-100">{g.trait}</span>
          <div className="min-w-0 space-y-1 border-b border-white/[0.04] pb-3 sm:border-0 sm:pb-0">
            {g.lines.map((line, i) => (
              <div key={i} className="flex items-baseline gap-2 text-sm sm:text-base">
                <span className="w-[6.5rem] shrink-0 text-xs sm:text-sm text-gray-500">{SOURCE_LABEL[line.source]}</span>
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-1">
                  <span className="text-gray-200">{line.name}</span>
                  {line.kinds.map(k => (
                    <span key={k} className="rounded bg-white/[0.06] px-1.5 text-xs sm:text-sm text-gray-300">{KIND_LABEL[k]}</span>
                  ))}
                  {line.forAllies && <span className="rounded bg-emerald-400/10 px-1.5 text-xs sm:text-sm text-emerald-200">allies too</span>}
                </span>
              </div>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

function BondCeView({ ce, art, servantName }: { ce: BondCeInfo; art: (path: string) => string; servantName: string }) {
  // Atlas writes the servant's name as a placeholder: "[servantName 103700]".
  const text = (t: string | null) => effectText(t)?.replace(/\[servantName \d+\]/g, servantName) ?? null;
  return (
    <div className="flex gap-3">
      {ce.face_path
        ? <img src={art(ce.face_path)} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-lg bg-white/[0.04]" />
        : <div className="h-14 w-14 shrink-0 rounded-lg bg-white/[0.05]" />}
      <div className="min-w-0 space-y-0.5">
        <p className="text-sm sm:text-base font-medium text-white"><L en={ce.name_en} jp={ce.name_jp} /> <span className="text-xs sm:text-sm font-normal text-gray-500">#{ce.collection_no}</span></p>
        {(ce.detail_en || ce.detail_jp) && <p className="text-sm sm:text-base leading-snug text-gray-400"><L en={text(ce.detail_en)} jp={text(ce.detail_jp)} /></p>}
      </div>
    </div>
  );
}
