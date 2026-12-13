// My named parties (fgo_parties: the Party tab) and the bond rules the tab adds with
// (fgo_bond_settings.bond_rules). Row-level security keeps both to my own.
import type { SupabaseClient } from "@supabase/supabase-js";

/** One of a party's six slots: the front line is 0-2, the back 3-5. */
export interface PartySlot {
  servant_id: number;
  /** One of my bond CEs (fgo_bond_ces.id), or none. */
  ce_id: number | null;
  /** A friend's support: any servant, no cost, no bond. One per party. */
  support: boolean;
}

export type Slots = (PartySlot | null)[];

export interface SavedParty {
  id: number;
  name: string;
  slots: Slots;
  position: number;
}

export const SLOT_COUNT = 6;
export const emptySlots = (): Slots => Array.from({ length: SLOT_COUNT }, () => null);

function fail(error: { message: string; code?: string }): never {
  throw Object.assign(new Error(error.message), { code: error.code });
}

/** Six slots, whatever was saved: missing ones empty, extra ones dropped. */
const sixSlots = (slots: unknown): Slots => {
  const list = Array.isArray(slots) ? slots : [];
  return Array.from({ length: SLOT_COUNT }, (_, i) => {
    const s = list[i] as PartySlot | null | undefined;
    return s && Number.isInteger(s.servant_id) ? { servant_id: s.servant_id, ce_id: s.ce_id ?? null, support: !!s.support } : null;
  });
};

export async function listParties(supabase: SupabaseClient): Promise<SavedParty[]> {
  const { data, error } = await supabase.from("fgo_parties").select("id, name, slots, position").order("position").order("id");
  if (error) fail(error);
  return (data as SavedParty[]).map(p => ({ ...p, slots: sixSlots(p.slots) }));
}

export async function createParty(supabase: SupabaseClient, name: string, slots: Slots, position: number): Promise<SavedParty> {
  const { data, error } = await supabase.from("fgo_parties").insert({ name, slots, position }).select("id, name, slots, position").single();
  if (error) fail(error);
  return { ...(data as SavedParty), slots: sixSlots((data as SavedParty).slots) };
}

export async function updateParty(supabase: SupabaseClient, id: number, patch: Partial<Pick<SavedParty, "name" | "slots">>): Promise<void> {
  const { error } = await supabase.from("fgo_parties").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) fail(error);
}

export async function deleteParty(supabase: SupabaseClient, id: number): Promise<void> {
  const { error } = await supabase.from("fgo_parties").delete().eq("id", id);
  if (error) fail(error);
}

/** The bond rules as saved ({} when never changed); null before the column exists. */
export async function loadBondRules(supabase: SupabaseClient): Promise<unknown> {
  const { data, error } = await supabase.from("fgo_bond_settings").select("bond_rules").maybeSingle();
  if (error) return null;
  return (data as { bond_rules: unknown } | null)?.bond_rules ?? {};
}

export async function saveBondRules(supabase: SupabaseClient, userId: string, rules: unknown): Promise<void> {
  const { error } = await supabase
    .from("fgo_bond_settings")
    .upsert({ user_id: userId, bond_rules: rules, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) fail(error);
}

/** Which party the tab shows, remembered on the device (an import sets it too). */
export const CURRENT_PARTY_KEY = "fgo:party-current";
