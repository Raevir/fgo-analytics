// The servant list's search, filters and sort. On desktop they sit in a bar above the grid; on
// phones the search stays in the bar and the rest opens in a bottom sheet.
import { useState, type ReactNode } from "react";
import { BottomSheet } from "../ui/BottomSheet";
import { CLASSES } from "./classes";
import { DEFAULT_OPTIONS, isFiltered, type ListOptions, type OwnedFilter, type SortKey } from "./filter";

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

/** Desktop: everything in view above the grid. */
export function DesktopControls({ options, onChange, count }: ControlsProps & { count: number }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <SearchField value={options.search} onChange={search => onChange({ ...options, search })} />
        <OwnedSwitch options={options} onChange={onChange} />
        <SortControl options={options} onChange={onChange} />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <ClassChips options={options} onChange={onChange} />
        <RarityChips options={options} onChange={onChange} />
        <span className="ml-auto text-sm text-gray-400 tabular-nums">{count} shown</span>
        {isFiltered(options) && <ResetButton options={options} onChange={onChange} />}
      </div>
    </div>
  );
}

/** Phones: the search and a Filters button; the filters and sort in a sheet. */
export function PhoneControls({ options, onChange, count }: ControlsProps & { count: number }) {
  const [open, setOpen] = useState(false);
  const active = options.classes.length + options.rarities.length + (options.owned !== "all" ? 1 : 0);
  return (
    <>
      <div className="flex items-center gap-2">
        <SearchField value={options.search} onChange={search => onChange({ ...options, search })} />
        <button
          type="button"
          onClick={() => setOpen(true)}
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
            <section className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-gray-400 uppercase">Owned</h3>
              <OwnedSwitch options={options} onChange={onChange} />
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
            {isFiltered(options) && <ResetButton options={options} onChange={onChange} />}
          </div>
        </BottomSheet>
      )}
    </>
  );
}
