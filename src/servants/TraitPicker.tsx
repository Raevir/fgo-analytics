// Choosing traits: search them, tap to choose, all or any of them. For the list's trait filter and
// a bond CE's conditions.
import { useMemo, useState } from "react";
import type { Trait } from "../api/traits";
import { normalize } from "./filter";

interface TraitPickerProps {
  selected: number[];
  onToggle: (id: number) => void;
  /** All / any of the chosen traits; without it, no switch. */
  mode?: "all" | "any";
  onMode?: (mode: "all" | "any") => void;
  /** Null while loading. */
  traits: Trait[] | null;
  error: string | null;
}

export function TraitPicker({ selected, onToggle, mode, onMode, traits, error }: TraitPickerProps) {
  const [search, setSearch] = useState("");
  const shown = useMemo(() => {
    const words = normalize(search).split(/\s+/).filter(Boolean);
    return (traits ?? []).filter(t => words.every(w => normalize(t.name).includes(w)));
  }, [traits, search]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Find a trait"
          aria-label="Find a trait"
          className="h-9 min-w-0 flex-1 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-sm text-gray-100 placeholder:text-gray-500 focus:border-amber-300/60 focus:outline-none"
        />
        {mode && onMode && <ModeSwitch mode={mode} onMode={onMode} />}
      </div>

      {error && <p className="text-sm text-rose-300">Couldn't load the traits: {error}</p>}
      {!error && traits === null && <p className="text-sm text-gray-400">Loading traits…</p>}
      {traits !== null && (
        <div className="flex flex-wrap gap-1.5">
          {shown.map(t => {
            const on = selected.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(t.id)}
                className={`rounded-lg px-2 py-1 text-sm transition-colors
                  ${on ? "bg-amber-400/20 text-amber-100 ring-1 ring-amber-300/60" : "bg-white/[0.04] text-gray-300 hover:bg-white/[0.08]"}`}
              >
                {t.name} <span className="text-xs text-gray-500 tabular-nums">{t.count}</span>
              </button>
            );
          })}
          {shown.length === 0 && <p className="text-sm text-gray-500">No trait matches.</p>}
        </div>
      )}
    </div>
  );
}

/** "All of them" / "Any of them". */
export function ModeSwitch({ mode, onMode }: { mode: "all" | "any"; onMode: (mode: "all" | "any") => void }) {
  return (
    <div className="inline-flex shrink-0 rounded-lg bg-white/[0.04] p-0.5" role="group" aria-label="Needs">
      {(["all", "any"] as const).map(m => (
        <button
          key={m}
          type="button"
          aria-pressed={mode === m}
          onClick={() => onMode(m)}
          className={`h-8 rounded-md px-2.5 text-sm ${mode === m ? "bg-white/[0.12] text-white" : "text-gray-400 hover:text-gray-200"}`}
        >
          {m === "all" ? "All of them" : "Any of them"}
        </button>
      ))}
    </div>
  );
}
