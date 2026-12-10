import { describe, expect, it } from "vitest";
import type { Effect } from "../api/effects";
import { groupEffects } from "./effects";

const e = (over: Partial<Effect> & { trait: string }): Effect & { trait: string } => ({
  servant_id: 100200, source: "skill", source_id: 1, kind: "damage_up", trait_id: 2002, for_allies: false, ...over,
});

// Siegfried's, as the sync stores them.
const effects = [
  e({ source: "np", source_id: 100201, kind: "np_special", trait: "Dragon" }),
  e({ source: "np", source_id: 100202, kind: "np_special", trait: "Dragon" }),
  e({ source: "skill", source_id: 10, kind: "def_up", trait: "Dragon" }),
  e({ source: "skill", source_id: 10, kind: "damage_up", trait: "Dragon" }),
  e({ source: "append", source_id: 30, kind: "atk_up", trait_id: 100, trait: "Class Saber" }),
  e({ source: "bond_ce", source_id: 9300240, kind: "damage_up", trait_id: 301, trait: "Alignment Chaotic", for_allies: true }),
];
const names: Record<string, string> = { "np/100201": "Balmung", "np/100202": "Balmung", "skill/10": "Dragon-Slayer A", "append/30": "Anti-Saber", "bond_ce/9300240": "Das Rheingold" };

describe("groupEffects", () => {
  const groups = groupEffects(effects, (source, id) => names[`${source}/${id}`]);

  it("puts traits with a special attack first, then by name", () => {
    expect(groups.map(g => g.trait)).toEqual(["Dragon", "Alignment Chaotic", "Class Saber"]);
  });

  it("joins an NP and its upgrade with the same name, and a skill's kinds in a fixed order", () => {
    expect(groups[0].lines).toEqual([
      { source: "np", name: "Balmung", kinds: ["np_special"], forAllies: false },
      { source: "skill", name: "Dragon-Slayer A", kinds: ["damage_up", "def_up"], forAllies: false },
    ]);
  });

  it("keeps whether it's given to allies", () => {
    expect(groups[1].lines[0]).toMatchObject({ source: "bond_ce", forAllies: true });
  });
});
