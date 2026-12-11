import { describe, expect, it } from "vitest";
import { grandChange } from "./grand";

const g = (servantId: number, className: string) => ({ servantId, className });

describe("grandChange", () => {
  it("allows one Grand per standard class, replacing the one there is", () => {
    expect(grandChange(g(1, "saber"), [])).toEqual({ ok: true, replaces: [] });
    expect(grandChange(g(2, "saber"), [g(1, "saber"), g(3, "archer")])).toEqual({ ok: true, replaces: [1] });
  });

  it("allows two per extra group, of different classes", () => {
    expect(grandChange(g(2, "avenger"), [g(1, "ruler")])).toEqual({ ok: true, replaces: [] });
    // A third in Extra I: full.
    expect(grandChange(g(3, "shielder"), [g(1, "ruler"), g(2, "avenger")])).toEqual({ ok: false, group: "Extra I", grands: [1, 2] });
    // Of a class already there: replaces it, so the group stays at two.
    expect(grandChange(g(3, "ruler"), [g(1, "ruler"), g(2, "avenger")])).toEqual({ ok: true, replaces: [1] });
    // The other group isn't counted.
    expect(grandChange(g(4, "foreigner"), [g(1, "ruler"), g(2, "avenger")])).toEqual({ ok: true, replaces: [] });
  });

  it("counts every Beast as Beast, in Extra II", () => {
    expect(grandChange(g(3, "beastEresh"), [g(1, "unBeastOlgaMarie"), g(2, "pretender")])).toEqual({ ok: true, replaces: [1] });
    expect(grandChange(g(3, "beastEresh"), [g(1, "alterEgo"), g(2, "pretender")])).toEqual({ ok: false, group: "Extra II", grands: [1, 2] });
  });
});
