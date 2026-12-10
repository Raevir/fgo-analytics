import { describe, expect, it } from "vitest";
import { effectText, groupSlots } from "./servant";

const skill = (id: number, name: string) => ({
  id, name_jp: name, name_en: name, ruby: null, detail_jp: null, detail_en: null, cooldown: [7, 5], icon_path: null,
});

describe("groupSlots", () => {
  // As Atlas gives Altria's: slot 1 has a rank-up (higher priority, unlocked by a quest).
  const rows = [
    { kind: "active" as const, slot: 2, priority: 1, cond_ascension: 1, cond_quest_id: 0, fgo_skills: skill(92550, "Mana Burst A") },
    { kind: "active" as const, slot: 1, priority: 2, cond_ascension: 0, cond_quest_id: 94158911, fgo_skills: skill(2695650, "Knight of Utopia EX") },
    { kind: "active" as const, slot: 1, priority: 1, cond_ascension: 0, cond_quest_id: 0, fgo_skills: skill(5450, "Charisma B") },
    { kind: "append" as const, slot: 1, priority: 1, cond_ascension: 0, cond_quest_id: 0, fgo_skills: skill(3001000, "Extra Attack Boost") },
  ];

  it("puts each slot's versions in order, the rank-up last", () => {
    const active = groupSlots(rows, "active");
    expect(active.map(s => s.slot)).toEqual([1, 2]);
    expect(active[0].versions.map(v => v.name_en)).toEqual(["Charisma B", "Knight of Utopia EX"]);
    expect(active[0].versions[1].cond_quest_id).toBe(94158911);
  });

  it("keeps the kinds apart", () => {
    expect(groupSlots(rows, "append").map(s => s.versions[0].id)).toEqual([3001000]);
  });
});

describe("effectText", () => {
  it("shows Atlas's value placeholders as X", () => {
    expect(effectText("自身のNPを{{1:Value:y}}%チャージ")).toBe("自身のNPをX%チャージ");
    expect(effectText(null)).toBeNull();
  });
});
