// The servants as face icons, like the game's own list: the class in a corner, a frame in the
// rarity's colour, my level on the ones I own; the ones I don't are dimmed.
import { memo } from "react";
import type { OwnedServant, ServantSummary } from "../api/catalog";
import { classInfo } from "./classes";
import { displayName, type Lang } from "./filter";

/** The game's frames: bronze for 0-2 stars, silver for 3, gold for 4 and 5. */
const FRAME = ["ring-amber-800/80", "ring-amber-800/80", "ring-amber-800/80", "ring-slate-300/70", "ring-amber-400/80", "ring-amber-400/80"];

interface ServantGridProps {
  servants: ServantSummary[];
  owned: Map<number, OwnedServant>;
  /** Dim the servants I don't own: only once I own some, or the whole grid would be grey. */
  dimMissing: boolean;
  faceUrl: (path: string) => string;
  onSelect?: (servant: ServantSummary) => void;
  /** For the names in tooltips. */
  lang?: Lang;
}

export const ServantGrid = memo(function ServantGrid({ servants, owned, dimMissing, faceUrl, onSelect, lang = "en" }: ServantGridProps) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] sm:gap-3">
      {servants.map(servant => {
        const mine = owned.get(servant.id);
        const cls = classInfo(servant.class_name);
        const name = displayName(servant, lang);
        const label = `#${servant.collection_no} ${name}, ${servant.rarity}★ ${cls.name}${mine ? `, level ${mine.level}` : ""}`;
        const Tile = onSelect ? "button" : "div";
        return (
          <li key={servant.id}>
            <Tile
              {...(onSelect ? { type: "button" as const, onClick: () => onSelect(servant) } : {})}
              title={label}
              aria-label={label}
              className={`relative block aspect-square w-full overflow-hidden rounded-xl bg-white/[0.04] ring-2 ${FRAME[servant.rarity] ?? FRAME[0]}
                ${onSelect ? "cursor-pointer transition-transform hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300" : ""}
                ${dimMissing && !mine ? "opacity-40 grayscale" : ""}`}
            >
              {servant.face_path ? (
                <img
                  src={faceUrl(servant.face_path)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full items-center justify-center text-xs text-gray-500">#{servant.collection_no}</span>
              )}
              <img src={cls.icon} alt="" className="absolute top-0.5 left-0.5 h-5 w-5 drop-shadow sm:h-6 sm:w-6" />
              {mine && (
                <span className="absolute right-0 bottom-0 rounded-tl-md bg-black/75 px-1 text-[11px] leading-4 font-semibold text-amber-200 tabular-nums sm:text-xs">
                  {mine.level}
                </span>
              )}
            </Tile>
          </li>
        );
      })}
    </ul>
  );
});
