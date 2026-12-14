// What Rae Hub shows before opening FGO (its card and navigation entry). Kept apart from the screen,
// so the hub's start doesn't load the module's code.
import { CONTRACT_VERSION, defineManifest } from "@reavir/module-contract";
// The game's own app icon (fate-go.us).
import image from "./assets/fgo.png";

/** A Command Seal-like crest: outline, 24 x 24, in the colour the hub gives it. */
function FgoIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M12 3c-1.6 2.4-1.6 4.6 0 6.5 1.6-1.9 1.6-4.1 0-6.5Z" />
      <path d="M4.5 11.5c2.6-.6 4.9.1 6.5 2-2.3 1.2-4.6 1-6.5-.8M19.5 11.5c-2.6-.6-4.9.1-6.5 2 2.3 1.2 4.6 1 6.5-.8" />
      <path d="M12 13.5V21M8.5 18.5c1.2 1.2 2.3 1.8 3.5 2.5 1.2-.7 2.3-1.3 3.5-2.5" />
    </svg>
  );
}

export const manifest = defineManifest({
  id: "fgo",
  name: "FGO",
  description: "Servants, skills and my progress",
  icon: FgoIcon,
  image,
  accent: "#d4a537",
  contractVersion: CONTRACT_VERSION,
});
