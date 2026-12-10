// Stops the page behind a dialog or sheet from scrolling. <html> too: the hub sets `overflow-x: clip`
// there, and then hiding <body>'s overflow alone does nothing. Counted, so a sheet over a dialog
// doesn't unlock the page when it closes.
import { useEffect } from "react";

let locks = 0;
let saved: { html: string; body: string } | null = null;

function lockScroll(): () => void {
  if (locks++ === 0) {
    const html = document.documentElement;
    const body = document.body;
    saved = { html: html.style.overflow, body: body.style.overflow };
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--locks === 0 && saved) {
      document.documentElement.style.overflow = saved.html;
      document.body.style.overflow = saved.body;
      saved = null;
    }
  };
}

/** Keeps the page from scrolling while the component is shown. */
export function useScrollLock() {
  useEffect(() => lockScroll(), []);
}
