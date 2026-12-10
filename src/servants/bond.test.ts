import { describe, expect, it } from "vitest";
import { pointsForNext, totalPoints } from "./bond";

// Altria's, from Atlas.
const growth = [3000, 9125, 15250, 21375, 27500, 310000, 610000, 930000, 1270000, 1640000, 2730000, 3960000, 5320000, 6820000, 8460000, 13460000];

describe("bond points", () => {
  it("gives the points from one level to the next", () => {
    expect(pointsForNext(growth, 0)).toBe(3000);
    expect(pointsForNext(growth, 5)).toBe(310000 - 27500);
    expect(pointsForNext(growth, growth.length)).toBeNull();
  });

  it("adds up the total from the level and Next", () => {
    expect(totalPoints(growth, 0, 3000)).toBe(0);
    expect(totalPoints(growth, 5, 100000)).toBe(210000);
    expect(totalPoints(growth, 16, 0)).toBe(13460000);
  });
});
