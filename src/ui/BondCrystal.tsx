// Bond as the game shows it: a gem for each level, faceted. Up to 10, ten gems in two rows of five,
// each its own colour. Past 10, one big prismatic gem stands for the ten, and 11-16 follow in the
// same colours as 1-6, a row of five and one more. The big gem lights up once past 10: at 11-16, or
// at 10 with points toward 11 (not with all of them still to go). Reached levels are lit, the next one fills with
// its points, the rest are dark. In edit mode the gems are buttons: tap one to set the level.
import { useEffect, useId, useRef, useState } from "react";
import { MAX_BOND } from "../bond/check";

/** The game's gem colours for bond 1-10; 11-16 take 1-6's again. */
const GEM_COLOURS = ["#3b82f6", "#10b981", "#a3e635", "#facc15", "#f472b6", "#c084fc", "#22d3ee", "#4ade80", "#fbbf24", "#e2e8f0"];

const DIAMOND = "50,2 98,50 50,98 2,50";
/** The four facets, from the centre: light top-left, lighter top-right, dark bottom-right, darker bottom-left. */
const FACETS: [string, string, number][] = [
  ["50,2 50,50 2,50", "#fff", 0.42],
  ["50,2 98,50 50,50", "#fff", 0.18],
  ["98,50 50,98 50,50", "#000", 0.28],
  ["50,98 2,50 50,50", "#000", 0.12],
];

interface BondGemProps {
  /** Which level's gem, for its colour. */
  level: number;
  /** The big gem past 10, standing for levels 1-10: white with a rainbow sheen and a sparkle. */
  prismatic?: boolean;
  /** How lit it is: 100 reached, 0 dark, between: the points toward it. */
  fill: number;
  className?: string;
}

/** One gem, faceted, filled from the left as far as `fill` goes; the rest of it dark. */
export function BondGem({ level, fill, prismatic = false, className = "h-5 w-5" }: BondGemProps) {
  const id = useId().replace(/:/g, "");
  const colour = prismatic ? "#f8fafc" : GEM_COLOURS[(level - 1) % 10];
  const lit = Math.max(0, Math.min(100, fill));
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <clipPath id={`d${id}`}><polygon points={DIAMOND} /></clipPath>
        <clipPath id={`f${id}`}><rect x="0" y="0" width={lit} height="100" /></clipPath>
        {prismatic && (
          <linearGradient id={`p${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fbcfe8" />
            <stop offset="35%" stopColor="#ffffff" />
            <stop offset="65%" stopColor="#a5f3fc" />
            <stop offset="100%" stopColor="#fde68a" />
          </linearGradient>
        )}
      </defs>
      {/* Dark: the gem not reached. */}
      <g clipPath={`url(#d${id})`}>
        <polygon points={DIAMOND} fill="#1f2937" />
        {FACETS.map(([points, shade, opacity], i) => <polygon key={i} points={points} fill={shade} opacity={opacity * 0.35} />)}
      </g>
      {/* Lit, as far as it's reached. */}
      {lit > 0 && (
        <g clipPath={`url(#f${id})`}>
          <g clipPath={`url(#d${id})`}>
            <polygon points={DIAMOND} fill={prismatic ? `url(#p${id})` : colour} />
            {FACETS.map(([points, shade, opacity], i) => <polygon key={i} points={points} fill={shade} opacity={opacity} />)}
            {/* The glint. */}
            <polygon points="34,22 44,14 40,30" fill="#fff" opacity={0.75} />
          </g>
        </g>
      )}
      <polygon points={DIAMOND} fill="none" stroke={lit >= 100 ? "rgba(255,255,255,0.35)" : "#374151"} strokeWidth={3} />
      {/* The big gem's sparkle. */}
      {prismatic && lit >= 100 && (
        <path d="M80 8 L83 17 L92 20 L83 23 L80 32 L77 23 L68 20 L77 17 Z" fill="#fff" />
      )}
    </svg>
  );
}

interface BondGemsProps {
  level: number;
  /** Toward the next level, 0-100. */
  progress: number;
  /** Edit mode: tapping a gem sets that level (the current top one again: one level down). */
  onPick?: (level: number) => void;
  /** Each gem's size (Tailwind classes). */
  size?: string;
  /** The big gem's size (Tailwind classes). */
  bigSize?: string;
  /** In a two-column grid of the parent's: the big gem its second cell, the others a row below both. */
  column?: boolean;
}

/**
 * Up to 10: 1-5 and 6-10 in two rows. Past 10: the big gem, then 11-15 and 16 beside it. While
 * picking, the big gem stays on the left as the switch between the two groups beside it (both five
 * wide and two rows tall, so nothing moves); a tap on it changes the view, not the level.
 */
export function BondGems({ level, progress, onPick, size = "h-5 w-5", bigSize = "h-12 w-12", column = false }: BondGemsProps) {
  // Past 10: at 11 or more, or at 10 with points toward 11.
  const pastTenReached = level > 10 || (level === 10 && progress > 0);
  const [showPastTen, setShowPastTen] = useState(pastTenReached);
  // A level that comes from elsewhere (points typed) shows its group; one picked here moves nothing.
  const picked = useRef<number | null>(null);
  useEffect(() => { if (picked.current !== level) setShowPastTen(pastTenReached); }, [level, pastTenReached]);
  const fillOf = (gem: number) => (gem <= level ? 100 : gem === level + 1 ? progress : 0);
  const pastTen = Array.from({ length: MAX_BOND - 10 }, (_, i) => 11 + i);
  const gem = (n: number) => {
    const icon = <BondGem level={n} fill={fillOf(n)} className={size} />;
    // The same room as a button's, so the gems sit where they do in edit mode.
    if (!onPick) return <span key={n} className="flex p-0.5">{icon}</span>;
    const current = n === level;
    return (
      <button
        key={n}
        type="button"
        onClick={() => { picked.current = current ? n - 1 : n; onPick(picked.current); }}
        aria-label={current ? `Bond ${n}: tap for bond ${n - 1}` : `Bond ${n}`}
        aria-pressed={n <= level}
        title={current ? `Bond ${n} (tap again for ${n - 1})` : `Bond ${n}`}
        className={`flex rounded-md p-0.5 transition-transform hover:scale-110 ${current ? "ring-1 ring-amber-300/70" : ""}`}
      >
        {icon}
      </button>
    );
  };
  /** Rows of five (the game's), as many as the gems need. */
  const rows = (gems: number[]) => (
    <div className="space-y-0.5">
      {Array.from({ length: Math.ceil(gems.length / 5) }, (_, i) => (
        <div key={i} className="flex gap-0.5">{gems.slice(i * 5, i * 5 + 5).map(gem)}</div>
      ))}
    </div>
  );
  // One layout everywhere, so nothing moves (between levels, or into and out of edit mode): the big
  // gem in a fixed spot on the left, standing for the ten (lit once past them), and one group of
  // gems beside it in a box two rows tall and five gems wide (11-16 leave room for 1-10's).
  const showing = onPick ? showPastTen : pastTenReached;
  const bigGem = <BondGem level={10} fill={pastTenReached ? 100 : 0} prismatic className={bigSize} />;
  // Where the big gem leads while picking; kept (invisible) otherwise, so the height stays.
  const caption = (
    <span className={`min-w-12 text-center text-xs sm:text-sm text-gray-400 tabular-nums ${onPick ? "" : "invisible"}`} aria-hidden={!onPick}>
      {showPastTen ? "1–10" : "11–16"}
    </span>
  );
  const big = onPick ? (
    <button
      type="button"
      onClick={() => setShowPastTen(v => !v)}
      aria-label={showPastTen ? "Show bond 1-10" : "Show bond 11-16"}
      title={showPastTen ? "Bond 1-10" : "Bond 11-16"}
      className="flex flex-col items-center rounded-lg transition-transform hover:scale-105"
    >
      {bigGem}{caption}
    </button>
  ) : (
    <span className="flex flex-col items-center">{bigGem}{caption}</span>
  );
  return (
    <div className={column ? "contents" : "flex items-center gap-1.5"}>
      {big}
      {/* Both groups in the same box: the one not shown keeps its size. */}
      <div className={`grid ${column ? "col-span-2 justify-start" : ""}`}>
        <div className={`[grid-area:1/1] ${showing ? "invisible" : ""}`} aria-hidden={showing}>{rows([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])}</div>
        <div className={`[grid-area:1/1] ${showing ? "" : "invisible"}`} aria-hidden={!showing}>{rows(pastTen)}</div>
      </div>
    </div>
  );
}
