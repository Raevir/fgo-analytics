// A number with − and + buttons, for levels: tap the buttons, or type the number.
import { useEffect, useState } from "react";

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

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** A typed number without buttons, for big numbers (bond points). Settled when the field is left. */
/** A number to type; `disabled` keeps it in place (showing "–") when there's nothing to type. */
export function NumberField({ label, hint, value, min, max, onChange, disabled = false }: Omit<StepperProps, "format"> & { disabled?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => setDraft(null), [value]);
  const commit = () => {
    if (draft === null) return;
    const n = Number.parseInt(draft, 10);
    setDraft(null);
    if (Number.isFinite(n) && clamp(n, min, max) !== value) onChange(clamp(n, min, max));
  };
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="min-w-0">
        <span className="block truncate text-sm text-gray-300 sm:text-base">{label}</span>
        {hint && <span className="block truncate text-xs text-gray-500" title={hint}>{hint}</span>}
      </span>
      <input
        inputMode="numeric"
        aria-label={label}
        value={disabled ? "–" : draft ?? value.toLocaleString()}
        disabled={disabled}
        onFocus={e => { setDraft(String(value)); requestAnimationFrame(() => e.target.select()); }}
        onChange={e => setDraft(e.target.value.replace(/\D/g, ""))}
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
        {hint && <span className="block truncate text-xs text-gray-500" title={hint}>{hint}</span>}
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

