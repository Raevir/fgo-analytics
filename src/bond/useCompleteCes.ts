// My bond CEs saved without some of what's kept now (their cost and portrait, their images'
// ThumbHashes, where their portrait is cropped): worked out once a visit, in the background, and
// what was found saved (only those fields). Used where the CEs are shown: the Bond CEs and Party tabs.
import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { lacksFields, missingCeFields, updateBondCeFields, type BondCe } from "../api/bondCes";

export function useCompleteCes<L extends BondCe[] | null>(ces: L, setCes: Dispatch<SetStateAction<L>>, supabase: SupabaseClient) {
  const tried = useRef(new Set<number>());
  useEffect(() => {
    for (const ce of ces ?? []) {
      if (tried.current.has(ce.id) || !lacksFields(ce)) continue;
      tried.current.add(ce.id);
      missingCeFields(ce)
        .then(patch => {
          if (Object.keys(patch).length === 0) return;
          setCes(list => (list ? list.map(c => (c.id === ce.id ? { ...c, ...patch } : c)) : list) as L);
          return updateBondCeFields(supabase, ce.id, patch);
        })
        .catch(() => { /* tried again next visit */ });
    }
  }, [ces, setCes, supabase]);
}
