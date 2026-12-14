// My named parties (fgo_parties: the Party tab). Row-level security keeps them to my own.
import type { SupabaseClient } from "@supabase/supabase-js";

/** One of a party's six slots: the front line is 0-2, the back 3-5. */
export interface PartySlot {
  /** Null only in the support's place: no servant picked for it. */
  servant_id: number | null;
  /** One of my bond CEs (fgo_bond_ces.id), or none. */
  ce_id: number | null;
  /** The friend's support: any servant, no cost, no bond. One place per party, with a servant or not. */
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
/** Where the support's place goes in a party without one: the first of these that's free. */
const SUPPORT_PLACES = [2, 1, 0, 5, 4, 3];

/** The slots with a place for the support, if there's room for one (not with six servants of mine). */
export function withSupport(slots: Slots): Slots {
  if (slots.some(s => s?.support)) return slots;
  const place = SUPPORT_PLACES.find(i => !slots[i]);
  return slots.map((s, i) => (i === place ? { servant_id: null, ce_id: null, support: true } : s));
}

export const emptySlots = (): Slots => withSupport(Array.from({ length: SLOT_COUNT }, () => null));

function fail(error: { message: string; code?: string }): never {
  throw Object.assign(new Error(error.message), { code: error.code });
}

/** Six slots, whatever was saved: missing ones empty, extra ones dropped, a place for the support. */
export const sixSlots = (slots: unknown): Slots => {
  const list = Array.isArray(slots) ? slots : [];
  return withSupport(Array.from({ length: SLOT_COUNT }, (_, i) => {
    const s = list[i] as PartySlot | null | undefined;
    return s && (s.support || Number.isInteger(s.servant_id)) ? { servant_id: s.servant_id ?? null, ce_id: s.ce_id ?? null, support: !!s.support } : null;
  }));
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

/** Which party the tab shows, remembered on the device (an import sets it too). */
export const CURRENT_PARTY_KEY = "fgo:party-current";
