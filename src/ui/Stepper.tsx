// A number with − and + buttons, for levels: tap the buttons, or type the number.
import { useEffect, useLayoutEffect, useRef, useState } from "react";

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** How to show a value, e.g. 0 as "–" for an append skill not unlocked. */
  format?: (value: number) => string;
  /** A second, smaller line under the label, e.g. the skill's name. */
  hint?: string;
}

/** How long after a change a `live` field settles. */
const LIVE_MS = 150;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** "1090000" as "1 090 000": a space every three digits. */
const grouped = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");

/**
 * A typed number without buttons, for big numbers (bond points), in groups of three digits while
 * typing too. Settled when the field is left, or with `live` a moment after each change; `disabled`
 * keeps it in place (showing "–").
 */
export function NumberField({ label, hint, value, min, max, onChange, disabled = false, live = false }: Omit<StepperProps, "format"> & { disabled?: boolean; live?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => setDraft(null), [value]);
  const commit = () => {
    if (draft === null) return;
    const n = Number.parseInt(draft, 10);
    setDraft(null);
    if (Number.isFinite(n) && clamp(n, min, max) !== value) onChange(clamp(n, min, max));
  };
  const settle = useRef(commit);
  settle.current = commit;
  useEffect(() => {
    if (!live || !draft) return; // emptied: not a number yet
    const timer = setTimeout(() => settle.current(), LIVE_MS);
    return () => clearTimeout(timer);
  }, [live, draft]);
  // The spaces move as digits come and go: the caret stays after the same digit.
  const input = useRef<HTMLInputElement>(null);
  const caretDigits = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = input.current;
    if (caretDigits.current === null || !el) return;
    let pos = 0;
    for (let seen = 0; pos < el.value.length && seen < caretDigits.current; pos++) if (/\d/.test(el.value[pos])) seen++;
    el.setSelectionRange(pos, pos);
    caretDigits.current = null;
  });
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="min-w-0">
        <span className="block truncate text-sm text-gray-300 sm:text-base">{label}</span>
        {hint && <span className="block truncate text-xs sm:text-sm text-gray-500" title={hint}>{hint}</span>}
      </span>
      <input
        inputMode="numeric"
        aria-label={label}
        ref={input}
        value={disabled ? "–" : grouped(draft ?? String(value))}
        disabled={disabled}
        onFocus={e => { setDraft(String(value)); requestAnimationFrame(() => e.target.select()); }}
        onChange={e => {
          const text = e.target.value;
          caretDigits.current = text.slice(0, e.target.selectionStart ?? text.length).replace(/\D/g, "").length;
          setDraft(text.replace(/\D/g, ""));
        }}
        onBlur={commit}
        onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
        className="h-9 w-[7.25rem] rounded-xl bg-white/[0.04] px-3 text-right text-base font-semibold sm:text-sm text-white tabular-nums focus:ring-1 focus:ring-amber-300/60 focus:outline-none disabled:text-gray-500"
      />
    </div>
  );
}

export function Stepper({ label, value, min, max, onChange, format, hint }: StepperProps) {
  // What's typed, while typing; settled (clamped) when the field is left.
  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => setDraft(null), [value]);

  const commit = () => {
    if (draft === null) return;
    const n = Number.parseInt(draft, 10);
    setDraft(null);
    if (Number.isFinite(n) && clamp(n, min, max) !== value) onChange(clamp(n, min, max));
  };

  const button = "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-lg text-gray-300 hover:bg-white/[0.08] disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="min-w-0">
        <span className="block truncate text-sm text-gray-300 sm:text-base">{label}</span>
        {hint && <span className="block truncate text-xs sm:text-sm text-gray-500" title={hint}>{hint}</span>}
      </span>
      <div className="flex items-center rounded-xl bg-white/[0.04]">
        <button type="button" className={button} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`${label}: less`}>−</button>
        <input
          inputMode="numeric"
          aria-label={label}
          value={draft ?? (format ? format(value) : String(value))}
          onFocus={e => { setDraft(String(value)); e.currentTarget.select(); }}
          onChange={e => setDraft(e.target.value.replace(/\D/g, ""))}
          onBlur={commit}
          onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
          className="h-9 w-10 bg-transparent text-center text-base font-semibold sm:text-sm text-white tabular-nums focus:outline-none"
        />
        <button type="button" className={button} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`${label}: more`}>+</button>
      </div>
    </div>
  );
}

