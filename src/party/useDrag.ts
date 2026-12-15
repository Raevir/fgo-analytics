// Dragging things onto drop places, by mouse or touch: a portrait onto another slot, a CE onto
// another servant. With a mouse, a drag starts once the pointer moves a few pixels; on touch, after
// holding still a moment (so a swipe still scrolls the page). Drop places are elements with
// data-drop="<id>". A tap without a drag is left to the element's own click.
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

const MOUSE_START_PX = 5;
const TOUCH_HOLD_MS = 280;
const TOUCH_SLOP_PX = 10;

export interface Dragging<T> {
  item: T;
  x: number;
  y: number;
  /** The drop place under the pointer, if any. */
  over: string | null;
}

export function useDrag<T>(onDrop: (item: T, target: string) => void) {
  const [dragging, setDragging] = useState<Dragging<T> | null>(null);
  const press = useRef<{ item: T; x: number; y: number; id: number; touch: boolean; timer: ReturnType<typeof setTimeout> | null; onTap?: () => void } | null>(null);
  const live = useRef<Dragging<T> | null>(null);
  /** A drag just ended: the click that follows isn't a tap. */
  const justDragged = useRef(false);

  const dropAt = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest("[data-drop]") as HTMLElement | null)?.dataset.drop ?? null;

  const start = useCallback((item: T, x: number, y: number) => {
    live.current = { item, x, y, over: dropAt(x, y) };
    setDragging(live.current);
    navigator.vibrate?.(10);
  }, []);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const p = press.current;
      if (!p || e.pointerId !== p.id) return;
      if (live.current) {
        live.current = { ...live.current, x: e.clientX, y: e.clientY, over: dropAt(e.clientX, e.clientY) };
        setDragging(live.current);
        return;
      }
      const moved = Math.hypot(e.clientX - p.x, e.clientY - p.y);
      if (p.touch) {
        // Moving before the hold is over: a scroll, not a drag.
        if (moved > TOUCH_SLOP_PX) { if (p.timer) clearTimeout(p.timer); press.current = null; }
      } else if (moved > MOUSE_START_PX) start(p.item, e.clientX, e.clientY);
    };
    const end = (e: PointerEvent) => {
      const p = press.current;
      if (!p || e.pointerId !== p.id) return;
      if (p.timer) clearTimeout(p.timer);
      press.current = null;
      const d = live.current;
      live.current = null;
      if (!d) {
        if (e.type === "pointerup") p.onTap?.();
        return;
      }
      justDragged.current = true;
      setTimeout(() => { justDragged.current = false; }, 0);
      setDragging(null);
      const target = e.type === "pointerup" ? dropAt(e.clientX, e.clientY) : null;
      if (target) onDrop(d.item, target);
    };
    // While dragging by touch, the page mustn't scroll.
    const noScroll = (e: TouchEvent) => { if (live.current) e.preventDefault(); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    document.addEventListener("touchmove", noScroll, { passive: false });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      document.removeEventListener("touchmove", noScroll);
    };
  }, [onDrop, start]);

  /** Handlers for a draggable element. */
  const bind = useCallback((item: T, onTap?: () => void) => ({
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const touch = e.pointerType !== "mouse";
      const { clientX: x, clientY: y, pointerId: id } = e;
      const timer = touch ? setTimeout(() => { if (press.current) start(item, press.current.x, press.current.y); }, TOUCH_HOLD_MS) : null;
      press.current = { item, x, y, id, touch, timer, onTap };
    },
    // The long press mustn't open the phone's menu, nor the image drag the browser's own.
    onContextMenu: (e: { preventDefault: () => void }) => { if (live.current || press.current?.touch) e.preventDefault(); },
    onDragStart: (e: { preventDefault: () => void }) => e.preventDefault(),
    onClickCapture: (e: { stopPropagation: () => void; preventDefault: () => void }) => {
      if (justDragged.current) { e.stopPropagation(); e.preventDefault(); }
    },
  }), [start]);

  return { dragging, bind };
}
