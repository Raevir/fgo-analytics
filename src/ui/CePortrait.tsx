// A bond CE's full portrait, cropped to the Party Page card width.
import { ThumbHashImage } from "@reavir/ui";
import { thumbHashUrl } from "@reavir/thumbhash";
import type { BondCe, CePortraitPosition } from "../api/bondCes";
import { CeIcon } from "./CeIcon";

const POSITION = {
  top: "object-top",
  center: "object-center",
  bottom: "object-bottom",
} satisfies Record<CePortraitPosition, string>;

export function CePortrait({ ce, className }: {
  ce: Pick<BondCe, "face_url" | "face_thumbhash" | "portrait_url" | "portrait_thumbhash" | "portrait_position" | "name_en">;
  className: string;
}) {
  if (!ce.portrait_url) return <CeIcon ce={ce} className={className} />;
  const position = POSITION[ce.portrait_position];
  return (
    <ThumbHashImage
      src={ce.portrait_url}
      placeholderUrl={thumbHashUrl(ce.portrait_thumbhash)}
      alt=""
      loading="lazy"
      draggable={false}
      className={className}
      imageClassName={`size-full object-cover ${position}`}
      placeholderImageClassName={`size-full object-cover ${position}`}
    />
  );
}
