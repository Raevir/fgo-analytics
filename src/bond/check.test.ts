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

  // Totals per level from 1: level 10 → 11 takes 1,000,000 points, 12 → 13 another 1,000,000.
  const growth = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 1_000_010, 2_000_010, 3_000_010, 4_000_010, 5_000_010, 6_000_010];

  it("bond 10-15 with all of the next level's points to go waits for a Lantern", () => {
    expect(isCapped(owned(10, 1_000_000), growth)).toBe(true);
    expect(isCapped(owned(12, 1_000_000), growth)).toBe(true);
    expect(isCapped(owned(12, 999_999), growth)).toBe(false);
    expect(isCapped(owned(12, 5000), growth)).toBe(false);
  });

  it("no points to go at 10-15 waits too; below 10 and at 16 never", () => {
    expect(isCapped(owned(10, 0), growth)).toBe(true);
    expect(isCapped(owned(15, 0), growth)).toBe(true);
    expect(isCapped(owned(9, 1), growth)).toBe(false);
    expect(isCapped(owned(9, 0), growth)).toBe(false);
    expect(isCapped(owned(16, 0), growth)).toBe(false);
  });
});
