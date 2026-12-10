import { useSyncExternalStore } from "react";

// The same width as Tailwind's `sm` and the hub's phone layout (top bar instead of the rail).
const PHONE_QUERY = "(width < 40rem)";

const query = typeof window !== "undefined" ? window.matchMedia(PHONE_QUERY) : null;

const subscribe = (onChange: () => void) => {
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
};

/** Whether the phone layout is in use. For layouts that differ in structure, not just in style. */
export function useIsPhone(): boolean {
  return useSyncExternalStore(subscribe, () => query?.matches ?? false);
}
