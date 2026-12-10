// Traits (the game's hidden tags: "Dragon", "Humanoid", "Saberface"...) and which servants have
// them. Read into the browser once, when the trait filter is first used: 106 traits and ~7,700
// servant-trait rows, read in parallel pages (Supabase answers at most 1,000 rows a request).
import type { SupabaseClient } from "@supabase/supabase-js";

export interface Trait {
  id: number;
  name: string;
  /** How many servants have it. */
  count: number;
}

export interface TraitData {
  traits: Trait[];
  /** Servant id → its trait ids. */
  byServant: Map<number, Set<number>>;
}

const PAGE = 1000;

function fail(error: { message: string; code?: string }): never {
  throw Object.assign(new Error(error.message), { code: error.code });
}

async function loadTraitData(supabase: SupabaseClient): Promise<TraitData> {
  const head = await supabase.from("fgo_servant_traits").select("servant_id", { count: "exact", head: true });
  if (head.error) fail(head.error);
  const pages = Math.ceil((head.count ?? 0) / PAGE) || 1;

  const [names, ...rows] = await Promise.all([
    supabase.from("fgo_traits").select("id, name_en").range(0, PAGE - 1),
    ...Array.from({ length: pages }, (_, i) => supabase
      .from("fgo_servant_traits")
      .select("servant_id, trait_id")
      .order("servant_id")
      .order("trait_id")
      .range(i * PAGE, (i + 1) * PAGE - 1)),
  ]);
  if (names.error) fail(names.error);

  const byServant = new Map<number, Set<number>>();
  const counts = new Map<number, number>();
  for (const page of rows) {
    if (page.error) fail(page.error);
    for (const { servant_id, trait_id } of page.data as { servant_id: number; trait_id: number }[]) {
      let set = byServant.get(servant_id);
      if (!set) byServant.set(servant_id, (set = new Set()));
      set.add(trait_id);
      counts.set(trait_id, (counts.get(trait_id) ?? 0) + 1);
    }
  }

  const traits = (names.data as { id: number; name_en: string }[])
    .map(t => ({ id: t.id, name: t.name_en, count: counts.get(t.id) ?? 0 }))
    .filter(t => t.count > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
  return { traits, byServant };
}

let cached: Promise<TraitData> | null = null;

/** The trait data, read once per page load (again after a failure). */
export function getTraitData(supabase: SupabaseClient): Promise<TraitData> {
  cached ??= loadTraitData(supabase).catch(error => {
    cached = null;
    throw error;
  });
  return cached;
}
