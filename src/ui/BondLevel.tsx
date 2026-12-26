// A servant's bond as its sheet shows it: "Bond 10/16" beside the gems, and the bar toward the next
// level. Also in the Party page's Add bond window.
import { MAX_BOND } from "../bond/check";
import { pointsForNext } from "../servants/bond";
import { BondGems } from "./BondCrystal";

/** Points between this level and the next; null at the highest. */
export const nextBond = (growth: number[], level: number) => (level >= MAX_BOND ? null : pointsForNext(growth, level));

/** How far to the next level, 0-100 (full at the highest). */
export function bondProgress(growth: number[], level: number, left: number): number {
  const next = nextBond(growth, level);
  if (next === null) return 100;
  return next > 0 ? (100 * (next - left)) / next : 0;
}

export function BondLevel({ level, progress, onPick, column = false, tone = "text-white" }: {
  level: number;
  progress: number;
  /** Tapping a gem sets that level (BondGems). */
  onPick?: (level: number) => void;
  /** For a narrow column: the gems below the number and the big gem, all a size smaller. */
  column?: boolean;
  /** The number's colour. */
  tone?: string;
}) {
  return (
    <div className={column ? "grid grid-cols-[1fr_auto] items-center gap-y-1" : "flex items-center gap-3"}>
      {/* Room for two digits either way, so the gems don't move when the level does. */}
      <p className={column ? "leading-none" : "w-14 shrink-0 leading-none sm:w-20"}>
        <span className="block text-xs font-semibold tracking-wide text-gray-500 uppercase sm:text-sm">Bond</span>
        <span className={`text-2xl font-bold tabular-nums ${column ? "min-[120rem]:text-3xl" : "sm:text-4xl"} ${tone}`}>{level}</span>
        <span className={`text-sm text-gray-500 tabular-nums ${column ? "" : "sm:text-base"}`}>/{MAX_BOND}</span>
      </p>
      <BondGems
        level={level}
        progress={progress}
        onPick={onPick}
        size={column ? "size-5 min-[120rem]:size-6" : "h-6 w-6 sm:h-8 sm:w-8"}
        bigSize={column ? "size-10 min-[120rem]:size-12" : "h-12 w-12 sm:h-16 sm:w-16"}
        column={column}
      />
    </div>
  );
}

export const BondBar = ({ progress }: { progress: number }) => (
  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06] sm:h-2">
    <div className="h-full rounded-full bg-amber-300/80" style={{ width: `${progress}%` }} />
  </div>
);
