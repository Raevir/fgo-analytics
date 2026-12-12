// A dialog in the middle of the screen, for desktop (phones use BottomSheet). Closed by the ×
// button, clicking outside it, or Escape. The page behind doesn't scroll while it's open.
import { type ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";
import { useScrollLock } from "@reavir/ui";

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Wider, for a servant's sheet. */
  wide?: boolean;
  /** Beside the × at the top right, always in view (e.g. an edit switch). */
  headerAction?: ReactNode;
}

export function Dialog({ title, onClose, children, wide = false, headerAction }: DialogProps) {
  useScrollLock();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-150 flex items-center justify-center p-6">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative flex w-full ${wide ? "max-h-[min(92dvh,60rem)] max-w-6xl min-[90rem]:max-h-[92dvh] min-[120rem]:max-w-[100rem]" : "max-h-[min(92dvh,60rem)] max-w-3xl"} flex-col overflow-hidden rounded-2xl border border-white/10 bg-gray-900 text-gray-100 shadow-2xl`}
      >
        {/* The action and ×, on a solid backing so text scrolling under them doesn't show through. */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-2 rounded-xl bg-gray-900/90 p-1 backdrop-blur">
          {headerAction}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-gray-300 hover:bg-black/60 hover:text-white"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-4 w-4" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        {/* From 1920px wide (a 2560 screen), the wide one's contents a size up: its text is sized for 1440. */}
        <div className={`overflow-y-auto overscroll-contain ${wide ? "min-[120rem]:[zoom:1.15]" : ""}`}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}
