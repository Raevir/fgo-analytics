// Phones: a portrait over everything, full width; any tap puts it away (a servant's, a CE's).
import { createPortal } from "react-dom";
import { ThumbHashImage } from "@reavir/ui";

export function PortraitViewer({ src, placeholderUrl, onClose }: { src: string; placeholderUrl: string | null; onClose: () => void }) {
  return createPortal(
    <div
      role="dialog"
      aria-label="Portrait"
      onClick={onClose}
      className="fixed inset-0 z-300 flex items-center justify-center bg-black/90"
    >
      <ThumbHashImage src={src} placeholderUrl={placeholderUrl} alt="" className="max-h-full w-full" imageClassName="max-h-full w-full object-contain" />
    </div>,
    document.body,
  );
}
