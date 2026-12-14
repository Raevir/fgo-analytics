import { describe, expect, it } from "vitest";
import { emptySlots, sixSlots, withSupport, type PartySlot } from "./parties";

const mine = (servant_id: number): PartySlot => ({ servant_id, ce_id: null, support: false });
const place = { servant_id: null, ce_id: null, support: true };
const supportAt = (slots: (PartySlot | null)[]) => slots.flatMap((s, i) => (s?.support ? [i] : []));

describe("the support's place", () => {
  it("is in front in a new party, without a servant", () => {
    expect(emptySlots()).toEqual([null, null, place, null, null, null]);
  });

  it("goes in the free slot of a party saved without one, and stays where it is in one with it", () => {
    expect(supportAt(sixSlots([1, 2, 3, 4, 5].map(mine)))).toEqual([5]);
    expect(supportAt(sixSlots([mine(1), null, mine(3), null, null, null]))).toEqual([1]);
    const friend = { servant_id: 9, ce_id: 4, support: true };
    expect(sixSlots([mine(1), null, null, friend, null, null])).toEqual([mine(1), null, null, friend, null, null]);
  });

  it("keeps its CE with no servant picked", () => {
    expect(sixSlots([{ servant_id: null, ce_id: 7, support: true }])[0]).toEqual({ servant_id: null, ce_id: 7, support: true });
  });

  it("isn't there in a party of six of mine, until one leaves", () => {
    const six = [1, 2, 3, 4, 5, 6].map(mine);
    expect(sixSlots(six)).toEqual(six);
    expect(supportAt(withSupport(six.map((s, i) => (i === 4 ? null : s))))).toEqual([4]);
  });
});
