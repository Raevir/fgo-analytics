// The bonuses' icons in the Add bond window: the game's own where it has one (Atlas: the skill every
// servant gets at bond 15, the icon its event bond bonuses carry), drawn here for the party's places.
import type { ReactNode } from "react";
import bond15 from "../assets/bond/bond15.png";
import event from "../assets/bond/event.png";

const SIZE = "size-6 shrink-0 sm:size-7";

export const Bond15Icon = () => <img src={bond15} alt="" className={`${SIZE} rounded-md`} />;
export const EventIcon = () => <img src={event} alt="" className={SIZE} />;

/** The party's two lines of three, the one it's in lit. */
export function LineIcon({ front }: { front: boolean }) {
  const line = (y: number, lit: boolean) => [2, 9.25, 16.5].map(x => (
    <rect key={x} x={x} y={y} width="5.5" height="8" rx="1.5" className={lit ? "fill-amber-300" : "fill-white/20"} />
  ));
  return <svg viewBox="0 0 24 24" className={SIZE} aria-hidden>{line(3, front)}{line(13, !front)}</svg>;
}

/** A friend beside me. */
export const SupportIcon = () => (
  <svg viewBox="0 0 24 24" className={SIZE} aria-hidden>
    <g className="fill-white/35"><circle cx="8" cy="8.5" r="3.5" /><path d="M1.5 20c0-4 2.9-6.5 6.5-6.5s6.5 2.5 6.5 6.5z" /></g>
    <g className="fill-sky-300"><circle cx="16" cy="7" r="4" /><path d="M8.5 20.5c0-4.7 3.3-7.5 7.5-7.5s7.5 2.8 7.5 7.5z" /></g>
  </svg>
);

/** My event bonus, typed, in the bonuses' list. */
export function EventBonus({ name, value, onChange }: { name: string; value: number; onChange: (value: number) => void }) {
  return (
    <label title="Event" className="flex items-center gap-1.5 text-sm text-gray-200 tabular-nums sm:text-base">
      <span className={`flex ${value > 0 ? "" : "opacity-45 grayscale"}`}><EventIcon /></span>
      <span className="flex items-center gap-0.5">
        +
        <input
          inputMode="numeric"
          aria-label={`Event bonus for ${name}`}
          value={value}
          onFocus={e => e.target.select()}
          onChange={e => onChange(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)}
          onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
          className="h-11 w-12 rounded-lg bg-white/[0.06] px-1 text-center text-base font-semibold text-white focus:ring-1 focus:ring-amber-300/60 focus:outline-none sm:h-8"
        />
        %
      </span>
    </label>
  );
}

/** An icon and its percent, always as wide, so they line up from row to row; dimmed at 0 (not
 * an icon that says something then too: `lit`). */
/** A bonus in percent; `points`: in bond points instead (a bond CE's). */
export function Bonus({ label, percent, points = false, lit = percent > 0, children }: { label: string; percent: number; points?: boolean; lit?: boolean; children: ReactNode }) {
  return (
    <span title={label} className={`flex w-[5.25rem] items-center gap-1.5 sm:w-24 ${percent ? "text-gray-200" : "text-gray-600"}`}>
      <span className={`flex ${lit ? "" : "opacity-45 grayscale"}`}>{children}</span>
      <span className="sr-only">{label}</span>
      <span className="text-sm tabular-nums sm:text-base">+{percent}{points ? <span className="text-xs sm:text-sm"> pts</span> : "%"}</span>
    </span>
  );
}
