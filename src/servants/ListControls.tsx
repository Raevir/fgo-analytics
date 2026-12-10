// The servant list's search, filters, sort and language. On desktop they sit in a bar above the
// grid (traits in a dialog); on phones the search stays in the bar and the rest opens in a sheet.
import { useState, type ReactNode } from "react";
import type { Trait } from "../api/traits";
import { LangSwitch } from "../i18n/lang";
import { BottomSheet } from "../ui/BottomSheet";
import { Dialog } from "../ui/Dialog";
import { CLASSES } from "./classes";
import { DEFAULT_OPTIONS, filterCount, isFiltered, type ListOptions, type OwnedFilter, type SortKey } from "./filter";
import { TraitPicker } from "./TraitPicker";
import { DEAL_KINDS, PROTECT_KINDS, type EffectIndex, type EffectKind } from "../api/effects";
import { KIND_LABEL } from "./effects";

const RARITIES = [5, 4, 3, 2, 1, 0];

const OWNED: { value: OwnedFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "owned", label: "Owned" },
  { value: "missing", label: "Missing" },
];

const SORTS: { value: SortKey; label: string }[] = [
  { value: "number", label: "No." },
  { value: "rarity", label: "Rarity" },
  { value: "class", label: "Class" },
  { value: "name", label: "Name" },
  { value: "level", label: "Level" },
];

interface ControlsProps {
  options: ListOptions;
  onChange: (options: ListOptions) => void;
}

export interface ListControlsProps extends ControlsProps {
  count: number;
  /** The traits to choose from; null until loaded. */
  traits: Trait[] | null;
  traitError: string | null;
  /** Asks for the traits to be loaded (the first time the picker opens). */
  onWantTraits: () => void;
  /** The enemy traits servants have effects against; null until loaded. */
  targets: Trait[] | null;
  /** Which servants have which kinds of effect against each trait: for the kinds' counts. */
  effectIndex: EffectIndex | null;
  effectError: string | null;
  /** Asks for the effect data to be loaded (the first time its picker opens). */
  onWantEffects: () => void;
}

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter(v => v !== value) : [...list, value]);

function Chip({ active, onClick, children, label }: { active: boolean; onClick: () => void; children: ReactNode; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm transition-colors
        ${active ? "bg-amber-400/20 text-amber-100 ring-1 ring-amber-300/60" : "bg-white/[0.04] text-gray-300 hover:bg-white/[0.08]"}`}
    >
      {children}
    </button>
  );
}

function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="relative block min-w-0 flex-1">
      <span className="sr-only">Search servants</span>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden>
        <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder="Name or No."
        className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] pr-3 pl-9 text-sm text-gray-100 placeholder:text-gray-500 focus:border-amber-300/60 focus:outline-none"
      />
    </label>
  );
}

function ClassChips({ options, onChange }: ControlsProps) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {CLASSES.map(c => (
        <Chip key={c.key} label={c.name} active={options.classes.includes(c.key)} onClick={() => onChange({ ...options, classes: toggle(options.classes, c.key) })}>
          <img src={c.icon} alt="" className="h-6 w-6" />
        </Chip>
      ))}
    </div>
  );
}

function RarityChips({ options, onChange }: ControlsProps) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {RARITIES.map(r => (
        <Chip key={r} label={`${r} star`} active={options.rarities.includes(r)} onClick={() => onChange({ ...options, rarities: toggle(options.rarities, r) })}>
          <span className="tabular-nums">{r}</span><span className="ml-0.5 text-amber-300">★</span>
        </Chip>
      ))}
    </div>
  );
}

function OwnedSwitch({ options, onChange }: ControlsProps) {
  return (
    <div className="inline-flex rounded-xl bg-white/[0.04] p-1" role="group" aria-label="Owned">
      {OWNED.map(o => (
        <button
          key={o.value}
          type="button"
          aria-pressed={options.owned === o.value}
          onClick={() => onChange({ ...options, owned: o.value })}
          className={`h-8 rounded-lg px-3 text-sm transition-colors ${options.owned === o.value ? "bg-white/[0.12] text-white" : "text-gray-400 hover:text-gray-200"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SortControl({ options, onChange }: ControlsProps) {
  return (
    <div className="flex items-center gap-1">
      <label className="sr-only" htmlFor="fgo-sort">Sort by</label>
      <select
        id="fgo-sort"
        value={options.sort}
        onChange={e => onChange({ ...options, sort: e.target.value as SortKey })}
        className="h-10 rounded-xl border border-white/10 bg-gray-900 px-3 text-sm text-gray-100 focus:border-amber-300/60 focus:outline-none"
      >
        {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
      </select>
      <button
        type="button"
        onClick={() => onChange({ ...options, descending: !options.descending })}
        aria-label={options.descending ? "Descending; switch to ascending" : "Ascending; switch to descending"}
        title={options.descending ? "Descending" : "Ascending"}
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-gray-300 hover:bg-white/[0.06]"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`h-4 w-4 transition-transform ${options.descending ? "rotate-180" : ""}`} aria-hidden>
          <path d="M12 19V5M6 11l6-6 6 6" />
        </svg>
      </button>
    </div>
  );
}

const ResetButton = ({ options, onChange }: ControlsProps) => (
  <button
    type="button"
    onClick={() => onChange({ ...DEFAULT_OPTIONS, search: options.search, sort: options.sort, descending: options.descending })}
    className="h-9 rounded-lg px-3 text-sm text-amber-200 hover:bg-white/[0.06]"
  >
    Clear filters
  </button>
);

/** The chosen traits, each removable, with the all/any rule. */
function ChosenTraits({ options, onChange, traits }: ControlsProps & { traits: Trait[] | null }) {
  if (options.traits.length === 0) return null;
  const name = (id: number) => traits?.find(t => t.id === id)?.name ?? "…";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-gray-500">{options.traitMode === "all" ? "All of:" : "Any of:"}</span>
      {options.traits.map(id => (
        <button
          key={id}
          type="button"
          onClick={() => onChange({ ...options, traits: options.traits.filter(t => t !== id) })}
          aria-label={`Remove trait ${name(id)}`}
          className="flex items-center gap-1 rounded-lg bg-amber-400/15 px-2 py-1 text-sm text-amber-100 ring-1 ring-amber-300/50 hover:bg-amber-400/25"
        >
          {name(id)} <span aria-hidden className="text-amber-300/80">×</span>
        </button>
      ))}
    </div>
  );
}

/** Desktop: everything in view above the grid; traits chosen in a dialog. */
export function DesktopControls({ options, onChange, count, traits, traitError, onWantTraits, targets, effectIndex, effectError, onWantEffects }: ListControlsProps) {
  const [picking, setPicking] = useState(false);
  const [pickingEffective, setPickingEffective] = useState(false);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <SearchField value={options.search} onChange={search => onChange({ ...options, search })} />
        <OwnedSwitch options={options} onChange={onChange} />
        <SortControl options={options} onChange={onChange} />
        <LangSwitch />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <ClassChips options={options} onChange={onChange} />
        <RarityChips options={options} onChange={onChange} />
        <Chip active={options.traits.length > 0} onClick={() => { onWantTraits(); setPicking(true); }}>
          Traits{options.traits.length > 0 && <span className="ml-1 tabular-nums">({options.traits.length})</span>}
        </Chip>
        <Chip active={options.effective.length > 0} onClick={() => { onWantEffects(); setPickingEffective(true); }}>
          Effective against{options.effective.length > 0 && <span className="ml-1 tabular-nums">({options.effective.length})</span>}
        </Chip>
        <span className="ml-auto text-sm text-gray-400 tabular-nums">{count} shown</span>
        {isFiltered(options) && <ResetButton options={options} onChange={onChange} />}
      </div>
      <ChosenTraits options={options} onChange={onChange} traits={traits} />
      <ChosenEffective options={options} onChange={onChange} targets={targets} />
      {pickingEffective && (
        <Dialog title="Effective against" onClose={() => setPickingEffective(false)}>
          <div className="space-y-4 p-6">
            <h2 className="pr-10 text-lg font-semibold">Effective against <span className="text-sm font-normal text-gray-400">· {count} servants shown</span></h2>
            <EffectivePicker options={options} onChange={onChange} targets={targets} index={effectIndex} error={effectError} />
          </div>
        </Dialog>
      )}
      {picking && (
        <Dialog title="Traits" onClose={() => setPicking(false)}>
          <div className="space-y-4 p-6">
            <h2 className="pr-10 text-lg font-semibold">Traits <span className="text-sm font-normal text-gray-400">· {count} servants shown</span></h2>
            <ListTraitPicker options={options} onChange={onChange} traits={traits} error={traitError} />
          </div>
        </Dialog>
      )}
    </div>
  );
}

/** Phones: the search and a Filters button; the filters, traits, sort and language in a sheet. */
export function PhoneControls({ options, onChange, count, traits, traitError, onWantTraits, targets, effectIndex, effectError, onWantEffects }: ListControlsProps) {
  const [open, setOpen] = useState(false);
  const active = filterCount(options);
  return (
    <>
      <div className="flex items-center gap-2">
        <SearchField value={options.search} onChange={search => onChange({ ...options, search })} />
        <button
          type="button"
          onClick={() => { onWantTraits(); onWantEffects(); setOpen(true); }}
          className={`relative flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm
            ${active ? "border-amber-300/60 text-amber-100" : "border-white/10 text-gray-200"}`}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-4 w-4" aria-hidden>
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          Filters{active > 0 && <span className="tabular-nums">({active})</span>}
        </button>
      </div>
      {open && (
        <BottomSheet title={`Filters · ${count} shown`} onClose={() => setOpen(false)}>
          <div className="space-y-5">
            <section className="flex items-end justify-between gap-3">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wide text-gray-400 uppercase">Owned</h3>
                <OwnedSwitch options={options} onChange={onChange} />
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wide text-gray-400 uppercase">Language</h3>
                <LangSwitch />
              </div>
            </section>
            <section className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-gray-400 uppercase">Class</h3>
              <ClassChips options={options} onChange={onChange} />
            </section>
            <section className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-gray-400 uppercase">Rarity</h3>
              <RarityChips options={options} onChange={onChange} />
            </section>
            <section className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-gray-400 uppercase">Sort</h3>
              <SortControl options={options} onChange={onChange} />
            </section>
            <section className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-gray-400 uppercase">Effective against</h3>
              <EffectivePicker options={options} onChange={onChange} targets={targets} index={effectIndex} error={effectError} />
            </section>
            <section className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-gray-400 uppercase">Traits</h3>
              <ListTraitPicker options={options} onChange={onChange} traits={traits} error={traitError} />
            </section>
            {isFiltered(options) && <ResetButton options={options} onChange={onChange} />}
          </div>
        </BottomSheet>
      )}
    </>
  );
}

/** The trait picker, bound to the list's options. */
function ListTraitPicker({ options, onChange, traits, error }: ControlsProps & { traits: Trait[] | null; error: string | null }) {
  return (
    <TraitPicker
      selected={options.traits}
      onToggle={id => onChange({ ...options, traits: toggle(options.traits, id) })}
      mode={options.traitMode}
      onMode={traitMode => onChange({ ...options, traitMode })}
      traits={traits}
      error={error}
    />
  );
}

/** "Effective against": enemy traits; servants with an effect against any of them. */
function EffectivePicker({ options, onChange, targets, index, error }: ControlsProps & { targets: Trait[] | null; index: EffectIndex | null; error: string | null }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-400">
        Servants with something against any of these, from their Noble Phantasm, skills, append skills, passives or bond
        CE: more damage (a special attack, damage, attack or critical buffs), or protection (defence up, immunity or
        resistance to a debuff such as Charm or Burn). States (Buff Charm, Buff Burn...) work both ways: more damage to
        enemies in that state, or protection from it.
      </p>
      <KindChips options={options} onChange={onChange} index={index} />
      <TraitPicker
        selected={options.effective}
        onToggle={id => onChange({ ...options, effective: toggle(options.effective, id) })}
        traits={targets}
        error={error}
      />
    </div>
  );
}

function ChosenEffective({ options, onChange, targets }: ControlsProps & { targets: Trait[] | null }) {
  if (options.effective.length === 0) return null;
  const name = (id: number) => targets?.find(t => t.id === id)?.name ?? "…";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-gray-500">
        {options.effectiveKinds.length > 0 ? `${options.effectiveKinds.map(k => KIND_LABEL[k]).join(", ")} against any of:` : "Effective against any of:"}
      </span>
      {options.effective.map(id => (
        <button
          key={id}
          type="button"
          onClick={() => onChange({ ...options, effective: options.effective.filter(t => t !== id) })}
          aria-label={`Remove ${name(id)}`}
          className="flex items-center gap-1 rounded-lg bg-rose-400/15 px-2 py-1 text-sm text-rose-100 ring-1 ring-rose-300/50 hover:bg-rose-400/25"
        >
          {name(id)} <span aria-hidden className="text-rose-300/80">×</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Which kinds of effect count: none chosen, every kind. With traits chosen, each shows how many
 * servants it would match.
 */
function KindChips({ options, onChange, index }: ControlsProps & { index: EffectIndex | null }) {
  const count = (kind: EffectKind) => {
    if (!index || options.effective.length === 0) return null;
    const servants = new Set<number>();
    for (const t of options.effective) for (const [id, kinds] of index.get(t) ?? []) if (kinds.has(kind)) servants.add(id);
    return servants.size;
  };
  const row = (label: string, kinds: EffectKind[]) => (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-20 shrink-0 text-xs text-gray-500">{label}</span>
      {kinds.map(kind => {
        const n = count(kind);
        const on = options.effectiveKinds.includes(kind);
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={on}
            onClick={() => onChange({ ...options, effectiveKinds: toggle(options.effectiveKinds, kind) })}
            className={`rounded-lg px-2 py-1 text-sm transition-colors
              ${on ? "bg-rose-400/20 text-rose-100 ring-1 ring-rose-300/60" : "bg-white/[0.04] text-gray-300 hover:bg-white/[0.08]"}
              ${n === 0 && !on ? "opacity-40" : ""}`}
          >
            {KIND_LABEL[kind]}{n !== null && <span className="ml-1 text-xs text-gray-500 tabular-nums">{" "}{n}</span>}
          </button>
        );
      })}
    </div>
  );
  return (
    <div className="space-y-1.5">
      {row("Deal more", DEAL_KINDS)}
      {row("Protect", PROTECT_KINDS)}
      <p className="text-xs text-gray-500">
        {options.effectiveKinds.length === 0 ? "Every kind counts; choose some to narrow it." : (
          <button type="button" onClick={() => onChange({ ...options, effectiveKinds: [] })} className="text-rose-200 hover:underline">
            Every kind again
          </button>
        )}
      </p>
    </div>
  );
}
