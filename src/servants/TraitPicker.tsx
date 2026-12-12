// Choosing traits by typing and picking, as the old app did (fgo-analytics, ui/TraitSelect.tsx):
// the chosen ones are chips in the field (× removes one, Backspace the last), typing narrows a list
// under it with how many servants have each; arrows and Enter pick from the keyboard. For the
// list's trait and "Effective against" filters, and a bond CE's conditions.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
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
  /** Asks for the traits to be loaded, the first time the field is used. */
  onWant?: () => void;
  placeholder?: string;
  /** The chips' colour: amber for traits, rose for enemy traits. */
  tone?: "amber" | "rose";
}

/** At most this many in the list: typing narrows it. */
const LIST_MAX = 80;

const TONE = {
  amber: "bg-amber-400/15 text-amber-100 ring-amber-300/50 hover:bg-amber-400/25",
  rose: "bg-rose-400/15 text-rose-100 ring-rose-300/50 hover:bg-rose-400/25",
};

export function TraitPicker({ selected, onToggle, mode, onMode, traits, error, onWant, placeholder = "Trait", tone = "amber" }: TraitPickerProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const wrapper = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  const byId = useMemo(() => new Map((traits ?? []).map(t => [t.id, t])), [traits]);
  const shown = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return (traits ?? [])
      .filter(t => !selected.includes(t.id) && words.every(w => normalize(t.name).includes(w)))
      .slice(0, LIST_MAX);
  }, [traits, query, selected]);

  useEffect(() => setHighlight(0), [query]);

  // Closes when something outside it is clicked or tapped.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!wrapper.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const pick = (trait: Trait) => {
    onToggle(trait.id);
    setQuery("");
    input.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setHighlight(h => Math.min(h + 1, shown.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHighlight(h => Math.max(h - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (open && shown[highlight]) pick(shown[highlight]); }
    else if (e.key === "Escape" && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    else if (e.key === "Backspace" && query === "" && selected.length > 0) onToggle(selected[selected.length - 1]);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-start gap-2">
        <div ref={wrapper} className="relative min-w-0 flex-1">
          <div
            className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-2 py-1.5 focus-within:border-amber-300/60"
            onClick={() => input.current?.focus()}
          >
            {selected.map(id => (
              <button
                key={id}
                type="button"
                onClick={e => { e.stopPropagation(); onToggle(id); }}
                aria-label={`Remove ${byId.get(id)?.name ?? "trait"}`}
                className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-sm sm:text-base ring-1 ${TONE[tone]}`}
              >
                {byId.get(id)?.name ?? "…"} <span aria-hidden className="opacity-70">×</span>
              </button>
            ))}
            <input
              ref={input}
              type="text"
              value={query}
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-label={placeholder}
              placeholder={selected.length === 0 ? placeholder : ""}
              autoComplete="off"
              onFocus={() => { onWant?.(); setOpen(true); }}
              onChange={e => { setQuery(e.target.value); setOpen(true); }}
              onKeyDown={onKeyDown}
              className="h-7 min-w-24 flex-1 bg-transparent px-1 text-base text-gray-100 sm:text-sm placeholder:text-gray-500 focus:outline-none"
            />
          </div>

          {open && (
            <ul
              id={listId}
              role="listbox"
              className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto overscroll-contain rounded-xl border border-white/10 bg-gray-900 py-1 shadow-2xl"
            >
              {error && <li className="px-3 py-2 text-sm sm:text-base text-rose-300">Couldn't load the traits: {error}</li>}
              {!error && traits === null && <li className="px-3 py-2 text-sm sm:text-base text-gray-400">Loading traits…</li>}
              {traits !== null && shown.length === 0 && (
                <li className="px-3 py-2 text-sm sm:text-base text-gray-500">{query ? `No trait matches "${query}".` : "Every trait is chosen."}</li>
              )}
              {shown.map((t, i) => (
                <li
                  key={t.id}
                  role="option"
                  aria-selected={i === highlight}
                  onPointerDown={e => e.preventDefault()}
                  onClick={() => pick(t)}
                  onMouseEnter={() => setHighlight(i)}
                  className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-1.5 text-sm sm:text-base ${i === highlight ? "bg-white/[0.08] text-white" : "text-gray-300"}`}
                >
                  <span className="truncate">{t.name}</span>
                  <span className="text-xs sm:text-sm text-gray-500 tabular-nums">{t.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {mode && onMode && <ModeSwitch mode={mode} onMode={onMode} />}
      </div>
    </div>
  );
}

/** "All of them" / "Any of them". */
export function ModeSwitch({ mode, onMode }: { mode: "all" | "any"; onMode: (mode: "all" | "any") => void }) {
  return (
    <div className="inline-flex shrink-0 rounded-xl bg-white/[0.04] p-1" role="group" aria-label="Needs">
      {(["all", "any"] as const).map(m => (
        <button
          key={m}
          type="button"
          aria-pressed={mode === m}
          onClick={() => onMode(m)}
          className={`h-8 rounded-lg px-2.5 text-sm sm:text-base ${mode === m ? "bg-white/[0.12] text-white" : "text-gray-400 hover:text-gray-200"}`}
        >
          {m === "all" ? "All" : "Any"}
        </button>
      ))}
    </div>
  );
}
