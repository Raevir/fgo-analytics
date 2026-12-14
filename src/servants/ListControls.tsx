// The module's filters, sort and language, as the calendar's: dropdowns in a grid (CustomSelect).
// On desktop they're in a panel pulled down from the top of the page (PullDownPanel, F2); on phones
// in a sheet from a Filters button. Both pages use them: the servant grid, and the bond CE page
// (where they decide who may be in the party). Each page has its own search field (SearchField):
// it only finds, and isn't part of the filters.
import { useCallback, useState, type ReactNode } from "react";
import { BottomSheet, CustomSelect, PullDownPanel, type SelectOption } from "@reavir/ui";
import type { Trait } from "../api/traits";
import { useLang } from "../i18n/lang";
import { CLASSES } from "./classes";
import { DEFAULT_OPTIONS, filterCount, isFiltered, type ListOptions, type OwnedFilter, type SortKey } from "./filter";
import { DEAL_KINDS, PROTECT_KINDS, type EffectIndex, type EffectKind } from "../api/effects";
import { KIND_LABEL } from "./effects";

const CLASS_OPTIONS: SelectOption[] = CLASSES.map(c => ({ key: c.key, name: c.name, icon: c.icon }));
const RARITY_OPTIONS: SelectOption<number>[] = [5, 4, 3, 2, 1, 0].map(r => ({ key: r, name: `${r}★` }));
const OWNED_OPTIONS: SelectOption<OwnedFilter>[] = [
  { key: "all", name: "Owned or not" },
  { key: "owned", name: "Owned" },
  { key: "missing", name: "Missing" },
];
const MODE_OPTIONS: SelectOption<"all" | "any">[] = [
  { key: "all", name: "Has all of them" },
  { key: "any", name: "Has any of them" },
];
const SORT_OPTIONS: SelectOption<SortKey>[] = [
  { key: "number", name: "By No." },
  { key: "rarity", name: "By rarity" },
  { key: "class", name: "By class" },
  { key: "name", name: "By name" },
  { key: "level", name: "By level" },
  { key: "np", name: "By NP level" },
  { key: "bond", name: "By bond" },
];
const ORDER_OPTIONS: SelectOption<"asc" | "desc">[] = [
  { key: "asc", name: "Ascending" },
  { key: "desc", name: "Descending" },
];
const LANG_OPTIONS: SelectOption<"en" | "jp">[] = [
  { key: "en", name: "English" },
  { key: "jp", name: "Japanese" },
];

export interface FilterProps {
  options: ListOptions;
  onChange: (options: ListOptions) => void;
  /** What the filters let through, e.g. "475 servants". */
  countLabel: string;
  /** The traits to choose from; null until loaded. */
  traits: Trait[] | null;
  traitError: string | null;
  /** The enemy traits servants have effects against; null until loaded. */
  targets: Trait[] | null;
  /** Which servants have which kinds of effect against each trait: for the kinds' counts. */
  effectIndex: EffectIndex | null;
  effectError: string | null;
  /** Asks for the traits and effects to be loaded (the first time the filters open). */
  onWantData: () => void;
}

/**
 * The dropdowns in four groups (who, traits, effects, how they're listed): side by side in two
 * columns from 768px, one under another on phones.
 */
export function FilterBar({ options, onChange, countLabel, traits, traitError, targets, effectIndex, effectError }: Omit<FilterProps, "onWantData">) {
  const { lang, setLang } = useLang();
  const set = (patch: Partial<ListOptions>) => onChange({ ...options, ...patch });
  const traitOptions = (traits ?? []).map(t => ({ key: t.id, name: t.name }));
  const targetOptions = (targets ?? []).map(t => ({ key: t.id, name: t.name }));
  const kindCount = (kind: EffectKind) => {
    if (!effectIndex || options.effective.length === 0) return null;
    const servants = new Set<number>();
    for (const t of options.effective) for (const [id, kinds] of effectIndex.get(t) ?? []) if (kinds.has(kind)) servants.add(id);
    return servants.size;
  };
  const kindOptions: SelectOption<EffectKind>[] = [...DEAL_KINDS, ...PROTECT_KINDS].map(kind => {
    const n = kindCount(kind);
    return { key: kind, name: `${DEAL_KINDS.includes(kind) ? "Deals" : "Protects"}: ${KIND_LABEL[kind]}${n === null ? "" : ` · ${n}`}` };
  });
  const list = <T,>(v: T[] | T | null) => (v === null ? [] : Array.isArray(v) ? v : [v]);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="grid w-full gap-3 md:grid-cols-2">
        <FilterGroup title="Servants">
        <CustomSelect
          multiple
          label="Classes"
          placeholder="Every class"
          options={CLASS_OPTIONS}
          value={options.classes}
          onChange={v => set({ classes: list(v) })}
          className="col-span-2"
        />
        <CustomSelect<number>
          multiple
          label="Rarities"
          placeholder="Every rarity"
          options={RARITY_OPTIONS}
          value={options.rarities}
          onChange={v => set({ rarities: list(v) })}
          className="col-span-1"
        />
        <CustomSelect<OwnedFilter>
          label="Owned"
          options={OWNED_OPTIONS}
          value={options.owned}
          onChange={v => set({ owned: (v as OwnedFilter | null) ?? "all" })}
          className="col-span-1"
        />
        </FilterGroup>

        <FilterGroup title="Traits">
        <CustomSelect<number>
          multiple
          label="Traits"
          placeholder={traitError ? `Traits: ${traitError}` : traits ? "Traits" : "Traits (loading…)"}
          options={traitOptions}
          value={options.traits}
          onChange={v => set({ traits: list(v) })}
          className="col-span-2"
        />
        <CustomSelect<"all" | "any">
          label="Trait match"
          options={MODE_OPTIONS}
          value={options.traitMode}
          onChange={v => set({ traitMode: (v as "all" | "any" | null) ?? "all" })}
          className="col-span-1"
        />
        </FilterGroup>

        <FilterGroup title="Effects">
        <CustomSelect<number>
          multiple
          label="Effective against"
          placeholder={effectError ? `Effective against: ${effectError}` : targets ? "Effective against" : "Effective against (loading…)"}
          options={targetOptions}
          value={options.effective}
          onChange={v => set({ effective: list(v) })}
          className="col-span-2"
        />
        <CustomSelect<EffectKind>
          multiple
          label="Kinds of effect"
          placeholder="Every kind of effect"
          options={kindOptions}
          value={options.effectiveKinds}
          onChange={v => set({ effectiveKinds: list(v) })}
          className="col-span-2"
        />
        </FilterGroup>

        <FilterGroup title="Order and language">
        <CustomSelect<SortKey>
          label="Sort"
          options={SORT_OPTIONS}
          value={options.sort}
          onChange={v => v && set({ sort: v as SortKey })}
          className="col-span-1"
        />
        <CustomSelect<"asc" | "desc">
          label="Order"
          options={ORDER_OPTIONS}
          value={options.descending ? "desc" : "asc"}
          onChange={v => v && set({ descending: v === "desc" })}
          className="col-span-1"
        />
        <CustomSelect<"en" | "jp">
          label="Language"
          options={LANG_OPTIONS}
          value={lang}
          onChange={v => v && setLang(v as "en" | "jp")}
          className="col-span-1"
        />
        </FilterGroup>
      </div>

      {isFiltered(options) && (
        <button
          type="button"
          onClick={() => onChange({ ...DEFAULT_OPTIONS, search: options.search, sort: options.sort, descending: options.descending })}
          className="h-11 rounded-lg bg-rose-500/15 px-4 text-sm sm:text-base font-medium text-rose-200 ring-1 ring-rose-400/40 hover:bg-rose-500/25 sm:h-9"
        >
          Reset
        </button>
      )}
      <span className="ml-auto text-sm sm:text-base text-gray-200 tabular-nums">{countLabel}</span>
    </div>
  );
}

/** A titled box of filters, two dropdowns across. */
function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title} className="min-w-0 space-y-2 rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/[0.06]">
      <h3 className="text-xs sm:text-sm font-semibold tracking-wide text-gray-400 uppercase" aria-hidden>{title}</h3>
      <div className="grid grid-cols-2 gap-2">{children}</div>
    </div>
  );
}

/** Desktop: the filters in the panel pulled down from the top. */
export function DesktopFilters({ onWantData, ...props }: FilterProps) {
  const [open, setOpen] = useState(false);
  const change = useCallback((next: boolean) => { if (next) onWantData(); setOpen(next); }, [onWantData]);
  return (
    <PullDownPanel open={open} onOpenChange={change} className="top-(--hub-top) left-(--hub-left)" label="Filters">
      <div className="mx-auto max-w-6xl">
        <FilterBar {...props} />
      </div>
    </PullDownPanel>
  );
}

/** Phones: a Filters button; the filters in a sheet. */
export function PhoneFilters({ onWantData, ...props }: FilterProps) {
  const [open, setOpen] = useState(false);
  const active = filterCount(props.options);
  return (
    <>
      <button
        type="button"
        onClick={() => { onWantData(); setOpen(true); }}
        className={`flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-sm sm:text-base
          ${active ? "border-amber-300/60 text-amber-100" : "border-white/10 text-gray-200"}`}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-4 w-4" aria-hidden>
          <path d="M4 6h16M7 12h10M10 18h4" />
        </svg>
        Filters{active > 0 && <span className="tabular-nums">({active})</span>}
      </button>
      {open && (
        <BottomSheet title="Filters" onClose={() => setOpen(false)} tall>
          <FilterBar {...props} />
        </BottomSheet>
      )}
    </>
  );
}

/**
 * The count beside a page's search. It keeps the room of its longest text (`widest`), so the search
 * field doesn't change its width while typing.
 */
export function SearchCount({ widest, children }: { widest: ReactNode; children: ReactNode }) {
  return (
    <span className="grid shrink-0 text-right text-sm text-gray-400 tabular-nums sm:text-base">
      <span className="invisible col-start-1 row-start-1" aria-hidden>{widest}</span>
      <span className="col-start-1 row-start-1">{children}</span>
    </span>
  );
}

/** A page's search: finds servants by name or number. */
export function SearchField({ value, onChange, label = "Search" }: { value: string; onChange: (value: string) => void; label?: string }) {
  return (
    <label className="relative block min-w-0 flex-1">
      <span className="sr-only">{label}</span>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden>
        <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (e.key === "Escape" && value) { e.stopPropagation(); onChange(""); } }}
        placeholder={label}
        // 16px on phones: iOS Safari zooms into smaller text fields.
        className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] pr-3 pl-9 text-base text-gray-100 placeholder:text-gray-500 focus:border-amber-300/60 focus:outline-none"
      />
    </label>
  );
}
