// A bond CE's face, or its initial when it has none (one added by hand without a number).
import { ThumbHashImage } from "@reavir/ui";
import { thumbHashUrl } from "@reavir/thumbhash";
import type { BondCe } from "../api/bondCes";

export function CeIcon({ ce, className }: { ce: Pick<BondCe, "face_url" | "face_thumbhash" | "name_en">; className: string }) {
  return ce.face_url
    ? <ThumbHashImage src={ce.face_url} placeholderUrl={thumbHashUrl(ce.face_thumbhash)} alt="" loading="lazy" draggable={false} className={`${className} shrink-0 rounded-md bg-white/[0.04]`} />
    : <span className={`${className} flex shrink-0 items-center justify-center rounded-md bg-white/[0.08] text-xs text-gray-300 sm:text-sm`}>{ce.name_en[0]}</span>;
}
