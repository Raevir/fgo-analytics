// A bond CE's portrait as a strip the Party page card's width, centred on its focus (where the
// CE's icon is in it); its icon when it has no portrait.
import { ThumbHashImage } from "@reavir/ui";
import { thumbHashUrl } from "@reavir/thumbhash";
import type { BondCe } from "../api/bondCes";
import { CeIcon } from "./CeIcon";

/** A CE's portrait is 512 × 875; the strip 512 × 160. */
const PORTRAIT_RATIO = 875 / 512;
const STRIP_RATIO = 160 / 512;

/** The strip's place in the portrait for a focus (0 top – 1 bottom), as an object-position percent. */
export function stripPosition(focus: number | null): string {
  const middle = (focus ?? 0.5) * PORTRAIT_RATIO;
  const top = (middle - STRIP_RATIO / 2) / (PORTRAIT_RATIO - STRIP_RATIO);
  return `50% ${Math.round(Math.min(1, Math.max(0, top)) * 1000) / 10}%`;
}

export function CePortrait({ ce, className = "" }: {
  ce: Pick<BondCe, "face_url" | "face_thumbhash" | "portrait_url" | "portrait_thumbhash" | "portrait_focus" | "name_en">;
  className?: string;
}) {
  if (!ce.portrait_url) return <CeIcon ce={ce} className={`aspect-[512/160] w-full ${className}`} />;
  const style = { objectPosition: stripPosition(ce.portrait_focus) };
  return (
    <ThumbHashImage
      src={ce.portrait_url}
      placeholderUrl={thumbHashUrl(ce.portrait_thumbhash)}
      alt=""
      loading="lazy"
      draggable={false}
      style={style}
      className={`block aspect-[512/160] w-full ${className}`}
      imageClassName="size-full object-cover"
    />
  );
}
