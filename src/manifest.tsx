// What Rae Hub shows before opening FGO (its card and navigation entry). Kept apart from the screen,
// so the hub's start doesn't load the module's code.
import { CONTRACT_VERSION, defineManifest } from "@reavir/module-contract";
// The game's own app icon (fate-go.us).
import image from "./assets/fgo.png";

/** A sword, as Saber's: outline, 24 x 24, in the colour the hub gives it. */
function FgoIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="m20.5 3.5-1 5-9.5 9L6.5 14l9-9.5Z" />
      <path d="m4.7 12.2 7.1 7.1M8.25 15.75 4 20M16 8l-5 5" />
    </svg>
  );
}

export const manifest = defineManifest({
  id: "fgo",
  name: "FGO",
  icon: FgoIcon,
  image,
  accent: "#d4a537",
  contractVersion: CONTRACT_VERSION,
});
