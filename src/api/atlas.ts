// Atlas Academy (atlasacademy.io), where the game's data comes from: its address and its servant list's
// rule, shared by the app and the sync (scripts/sync-atlas.mjs, atlas.mjs). Plain TypeScript with
// erasable types only, so the Node scripts can import it too.

/** Atlas's API. It answers browsers too (any origin). */
export const ATLAS_API = "https://api.atlasacademy.io";

/** What `basic_servant` exports list of a servant (the fields used here). */
export interface BasicServant {
  id: number;
  collectionNo: number;
  name: string;
  type: string;
  face?: string;
}

/** Servants that can be summoned (the game's list), from `basic_servant` exports. */
export function playable<T extends Pick<BasicServant, "collectionNo" | "type">>(basicServants: T[]): T[] {
  return basicServants.filter(s => s.collectionNo > 0 && (s.type === "normal" || s.type === "heroine"));
}
