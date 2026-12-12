// The best parties for the page (the `count` best sets of CEs, each with its best servants), worked out in a worker (party.worker.ts) a moment after the last
// change, so a run of taps (filters, pins) costs one search and the page never freezes. Meanwhile
// the last party stays, marked as being worked out. Without workers (tests), on the page's thread.
import { useEffect, useRef, useState } from "react";
import { bestParties, type Party, type PartyCe, type PartyOptions, type PartyServant } from "./party";
import type { PartyRequest } from "./party.worker";

/** How long after the last change the search starts. */
const SETTLE_MS = 150;

export interface BestParty {
  /** Best first; empty: none fits (the pinned ones alone are over the limit), or no candidates. */
  parties: Party[];
  /** No candidates at all. */
  empty: boolean;
  /** The first result hasn't come yet. */
  loading: boolean;
  /** A newer search is running: what's shown is the last one's. */
  working: boolean;
}

export function useBestParty(candidates: PartyServant[] | null, ces: PartyCe[], costLimit: number, options: PartyOptions, count = 10): BestParty {
  const [result, setResult] = useState<Omit<BestParty, "loading" | "working"> | null>(null);
  const [working, setWorking] = useState(false);
  const worker = useRef<Worker | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    if (typeof Worker === "undefined") return;
    const w = new Worker(new URL("./party.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<{ id: number; parties: Party[]; empty: boolean }>) => {
      if (e.data.id !== latest.current) return; // an older search, overtaken
      setResult({ parties: e.data.parties, empty: e.data.empty });
      setWorking(false);
    };
    worker.current = w;
    return () => { w.terminate(); worker.current = null; };
  }, []);

  // The options as a key, so a new object with the same values doesn't start a search.
  const optionsKey = JSON.stringify(options);
  useEffect(() => {
    if (!candidates) return;
    const id = ++latest.current;
    setWorking(true);
    const timer = setTimeout(() => {
      const request: PartyRequest = { id, candidates, ces, costLimit, options: JSON.parse(optionsKey), count };
      if (worker.current) {
        worker.current.postMessage(request);
      } else {
        setResult({ parties: candidates.length ? bestParties(candidates, ces, costLimit, request.options, count) : [], empty: candidates.length === 0 });
        setWorking(false);
      }
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [candidates, ces, costLimit, optionsKey, count]);

  return {
    parties: result?.parties ?? [],
    empty: result?.empty ?? false,
    loading: result === null,
    working,
  };
}
