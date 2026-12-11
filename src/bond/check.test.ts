import { describe, expect, it } from "vitest";
import type { OwnedServant } from "../api/catalog";
import { fits, isCapped, isMaxBond, STARTER_CES } from "./check";

const owned = (bond_level: number, bond_points_left: number): OwnedServant =>
  ({ servant_id: 1, level: 90, ascension: 4, np_level: 1, bond_level, bond_points_left, grand: false });

describe("fits", () => {
  const chaldean = STARTER_CES.find(c => c.collection_no === 2509)!.conditions;
  const lawfulGood = STARTER_CES.find(c => c.collection_no === 2052)!.conditions;
  const foreignGod = STARTER_CES.find(c => c.collection_no === 2437)!.conditions;

  it("needs every group: Chaotic and one of the seven knight classes", () => {
    expect(fits(new Set([301, 102]), chaldean)).toBe(true); // chaotic archer
    expect(fits(new Set([301, 107]), chaldean)).toBe(false); // chaotic shielder
    expect(fits(new Set([300, 102]), chaldean)).toBe(false); // lawful archer
  });

  it("all of / any of within a group", () => {
    expect(fits(new Set([300, 303]), lawfulGood)).toBe(true);
    expect(fits(new Set([300]), lawfulGood)).toBe(false);
    expect(fits(new Set([304]), foreignGod)).toBe(true);
  });

  it("fits no one without conditions or traits", () => {
    expect(fits(new Set([1]), [])).toBe(false);
    expect(fits(undefined, lawfulGood)).toBe(false);
    expect(fits(new Set([1]), [{ mode: "any", traits: [] }])).toBe(false);
  });
});

describe("farming", () => {
  it("bond 16 is the end", () => {
    expect(isMaxBond(owned(16, 0))).toBe(true);
    expect(isMaxBond(owned(15, 0))).toBe(false);
  });

  it("bond 10-15 with no points to go waits for a material", () => {
    expect(isCapped(owned(10, 0))).toBe(true);
    expect(isCapped(owned(15, 0))).toBe(true);
    expect(isCapped(owned(12, 5000))).toBe(false);
    expect(isCapped(owned(9, 0))).toBe(false);
    expect(isCapped(owned(16, 0))).toBe(false);
  });
});
