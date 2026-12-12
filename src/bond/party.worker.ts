// The best parties (one per set of CEs), worked out off the page's thread, so the search never
// freezes a tap (useBestParty.ts).
import { bestParties, type PartyCe, type PartyOptions, type PartyServant } from "./party";

export interface PartyRequest {
  id: number;
  candidates: PartyServant[];
  ces: PartyCe[];
  costLimit: number;
  options: PartyOptions;
  /** How many parties to list. */
  count: number;
}

self.onmessage = (e: MessageEvent<PartyRequest>) => {
  const { id, candidates, ces, costLimit, options, count } = e.data;
  const parties = candidates.length ? bestParties(candidates, ces, costLimit, options, count) : [];
  self.postMessage({ id, parties, empty: candidates.length === 0 });
};
