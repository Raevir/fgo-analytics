// The servants as face icons, like the game's own list: the class in a corner, and on the ones I
// own my level, NP level (from 2) and bond (amber when it waits for a Lantern of Chaldea); the ones
// I don't are dimmed. On desktop, hovering a face shows the servant's portrait with both names
// under it, as the old app did.
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ThumbHashImage } from "@reavir/ui";
import { thumbHashUrl } from "@reavir/thumbhash";
import type { OwnedServant, ServantSummary } from "../api/catalog";
import { classInfo } from "./classes";
import { displayName, type Lang } from "./filter";
import { BondGem } from "../ui/BondCrystal";
import { isCapped, MAX_BOND } from "../bond/check";

/**
 * My Grand Servant's frame, as the game's (the others have none): a band of blues with a gold glint
 * in two corners, and a blue glow inside it. Drawn inside the tile, over the face: the tile's list
 * item clips what's painted outside it (`content-visibility`). The band is a gradient masked to the
 * tile's edge (its padding), so it follows the rounded corners.
 */
const GRAND_BAND = "pointer-events-none absolute inset-0 rounded-xl p-[3px] sm:p-1 " +
  "bg-[conic-gradient(from_45deg,#bae6fd,#0ea5e9_12%,#1d4ed8_25%,#fde68a_37%,#38bdf8_50%,#1e40af_62%,#fde68a_75%,#0284c7_87%,#bae6fd)] " +
  "[mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]";
const GRAND_GLOW = "pointer-events-none absolute inset-0 rounded-xl shadow-[inset_0_0_14px_3px_rgb(56_189_248/0.55)]";

/** The hover card's size, and the wait before it shows (so sweeping the mouse over the grid doesn't flash cards). */
const CARD_WIDTH = 288;
const CARD_HEIGHT = 480;
const HOVER_DELAY_MS = 180;

/** A badge in a corner of the tile; the corner's rounding and the background come with each one. */
const BADGE = "absolute rounded-md px-1 text-xs leading-4 font-semibold tabular-nums sm:px-1.5 sm:text-sm sm:leading-5";

interface ServantGridProps {
  servants: ServantSummary[];
  owned: Map<number, OwnedServant>;
  /** Dim the servants I don't own: only once I own some, or the whole grid would be grey. */
  dimMissing: boolean;
  faceUrl: (path: string) => string;
  onSelect?: (servant: ServantSummary) => void;
  /** For the names in tooltips. */
  lang?: Lang;
  /** Desktop: the portrait card on hover. */
  hoverCards?: boolean;
  /**
   * Only this many tiles at first, the rest a frame later: a list of hundreds in a sheet that's just
   * opening shows at once (its first screen), and fills in below. Unset: all at once.
   */
  firstTiles?: number;
}

export const ServantGrid = memo(function ServantGrid({ servants, owned, dimMissing, faceUrl, onSelect, lang = "en", hoverCards = false, firstTiles }: ServantGridProps) {
  const [allShown, setAllShown] = useState(firstTiles === undefined);
  useEffect(() => {
    if (allShown) return;
    // After the first paint: two frames on, so the browser has drawn the first tiles.
    let second = 0;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setAllShown(true)); });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, [allShown]);
  const shown = allShown ? servants : servants.slice(0, firstTiles);
  const [hovered, setHovered] = useState<{ servant: ServantSummary; rect: DOMRect } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const enter = useCallback((servant: ServantSummary, element: HTMLElement) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setHovered({ servant, rect: element.getBoundingClientRect() }), HOVER_DELAY_MS);
  }, []);
  const leave = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setHovered(null);
  }, []);
  // Scrolling moves the tile away from the card: it goes.
  useEffect(() => {
    if (!hovered) return;
    window.addEventListener("scroll", leave, { capture: true, passive: true });
    return () => window.removeEventListener("scroll", leave, { capture: true });
  }, [hovered, leave]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] sm:gap-3 min-[120rem]:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))]">
        {shown.map(servant => {
          const mine = owned.get(servant.id);
          const cls = classInfo(servant.class_name);
          const name = displayName(servant, lang);
          const label = `#${servant.collection_no} ${name}, ${servant.rarity}★ ${cls.name}${mine ? `, level ${mine.level}, NP ${mine.np_level}, bond ${mine.bond_level}` : ""}`;
          const Tile = onSelect ? "button" : "div";
          return (
            // Off screen, a tile isn't laid out nor painted until it's near (a list of hundreds opens at
            // once); square either way, so nothing shifts when it is.
            <li key={servant.id} className="aspect-square [content-visibility:auto]">
              <Tile
                {...(onSelect ? { type: "button" as const, onClick: () => { leave(); onSelect(servant); } } : {})}
                // The card says who it is on desktop; the tooltip would sit on top of it.
                title={hoverCards ? undefined : label}
                aria-label={label}
                onMouseEnter={hoverCards ? e => enter(servant, e.currentTarget) : undefined}
                onMouseLeave={hoverCards ? leave : undefined}
                className={`relative isolate block aspect-square w-full overflow-hidden rounded-xl bg-white/[0.04]
                  ${onSelect ? "group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300" : ""}
                  ${dimMissing && !mine ? "opacity-40 grayscale" : ""}`}
              >
                {servant.face_path ? (
                  <ThumbHashImage
                    src={faceUrl(servant.face_path)}
                    placeholderUrl={thumbHashUrl(servant.face_thumbhash)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    // The face zooms inside its tile's rounded corners; the badges stay.
                    className={`h-full w-full object-cover ${onSelect ? "transition-transform group-hover:scale-[1.06]" : ""}`}
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-xs sm:text-sm text-gray-500">#{servant.collection_no}</span>
                )}
                <img src={mine?.grand ? cls.grandIcon : cls.icon} alt="" className="absolute top-0.5 left-0.5 h-6 w-6 drop-shadow sm:h-8 sm:w-8 min-[120rem]:h-10 min-[120rem]:w-10" />
                {mine && (
                  <>
                    {mine.np_level > 1 && (
                      <span className={`${BADGE} top-0 right-0 rounded-t-none rounded-r-none ${mine.np_level >= 5 ? "bg-amber-400 text-gray-950" : "bg-black/75 text-gray-100"}`}>
                        NP{mine.np_level}
                      </span>
                    )}
                    <span className={`${BADGE} bottom-0 left-0 flex items-center gap-0.5 rounded-b-none rounded-l-none bg-black/75 ${isCapped(mine, servant.bond_growth) ? "text-amber-300" : mine.bond_level >= MAX_BOND ? "text-emerald-300" : "text-gray-100"}`}>
                      <BondGem level={Math.max(1, mine.bond_level)} fill={mine.bond_level > 0 ? 100 : 0} prismatic={mine.bond_level > 10} className="size-3 sm:size-4" />
                      {mine.bond_level}
                    </span>
                    <span className={`${BADGE} right-0 bottom-0 rounded-r-none rounded-b-none bg-black/75 text-amber-200`}>
                      {mine.level}
                    </span>
                  </>
                )}
                {mine?.grand && (
                  <>
                    <span className={GRAND_GLOW} />
                    <span className={GRAND_BAND} />
                  </>
                )}
              </Tile>
            </li>
          );
        })}
      </ul>
      {hovered && <HoverCard servant={hovered.servant} rect={hovered.rect} faceUrl={faceUrl} />}
    </>
  );
});

/**
 * The servant's portrait (the largest image kept) with its name in both languages, beside the tile:
 * to its right, or its left when there's no room; kept inside the window.
 */
function HoverCard({ servant, rect, faceUrl }: { servant: ServantSummary; rect: DOMRect; faceUrl: (path: string) => string }) {
  const gap = 12;
  const fitsRight = rect.right + gap + CARD_WIDTH <= window.innerWidth - 8;
  const left = fitsRight ? rect.right + gap : Math.max(8, rect.left - gap - CARD_WIDTH);
  const top = Math.min(Math.max(8, rect.top + rect.height / 2 - CARD_HEIGHT / 2), window.innerHeight - CARD_HEIGHT - 8);
  const cls = classInfo(servant.class_name);
  return createPortal(
    <div
      role="tooltip"
      style={{ left, top, width: CARD_WIDTH }}
      className="pointer-events-none fixed z-200 overflow-hidden rounded-2xl border border-white/10 bg-gray-900 shadow-2xl"
    >
      {servant.portrait_path ? (
        <ThumbHashImage src={faceUrl(servant.portrait_path)} placeholderUrl={thumbHashUrl(servant.portrait_thumbhash)} alt="" className="aspect-[512/724] w-full bg-white/[0.03]" />
      ) : servant.face_path ? (
        <ThumbHashImage src={faceUrl(servant.face_path)} placeholderUrl={thumbHashUrl(servant.face_thumbhash)} alt="" className="aspect-square w-full" />
      ) : null}
      <div className="space-y-0.5 px-3 py-2.5">
        <p className="font-semibold text-white">{servant.name_en ?? servant.name_jp}</p>
        {servant.name_en && <p className="text-sm sm:text-base text-gray-400" lang="ja">{servant.name_jp}</p>}
        <p className="flex items-center gap-1 pt-0.5 text-xs sm:text-sm text-gray-400">
          <img src={cls.icon} alt="" className="h-4 w-4" />
          {cls.name} <span className="text-amber-300">{"★".repeat(servant.rarity) || "0★"}</span>
          <span className="text-gray-500">#{servant.collection_no}</span>
        </p>
      </div>
    </div>,
    document.body,
  );
}
