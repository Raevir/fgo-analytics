import { describe, expect, it } from "vitest";
import { effectText, groupSlots, npEntries, type NoblePhantasm } from "./servant";

const skill = (id: number, name: string) => ({
  id, name_jp: name, name_en: name, ruby: null, detail_jp: null, detail_en: null, cooldown: [7, 5], icon_path: null, icon_thumbhash: null, effect_values: [],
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

describe("npEntries", () => {
  // As Atlas lists them (priority, unlocking quest, card, target).
  const np = (id: number, name: string, priority: number, quest: number, card: string, target: string): NoblePhantasm => ({
    id, priority, cond_quest_id: quest, name_jp: name, name_en: null, ruby: null, rank: null, type_jp: null, type_en: null,
    card, detail_jp: null, detail_en: null, effect_flags: [target], effect_values: [],
  });
  const shown = (nps: NoblePhantasm[]) => npEntries(nps).map(e => [e.np.id, e.upgrade]);

  it("shows only the newest of an upgrade chain, numbered", () => {
    // Altria: Excalibur, upgraded by an interlude.
    expect(shown([np(100101, "約束された勝利の剣", 101, 0, "buster", "attackEnemyAll"), np(100102, "約束された勝利の剣", 102, 91100102, "buster", "attackEnemyAll")]))
      .toEqual([[100102, 1]]);
  });

  it("keeps Noble Phantasms of different cards, each with its own upgrades", () => {
    // Emiya: Buster, and the Arts one a skill switches to, both upgraded by the same quest.
    expect(shown([
      np(200101, "UBW", 101, 0, "buster", "attackEnemyAll"),
      np(200102, "UBW", 102, 91200102, "buster", "attackEnemyAll"),
      np(200197, "UBW", 0, 91200102, "arts", "attackEnemyAll"),
      np(200198, "UBW", 0, 0, "arts", "attackEnemyAll"),
    ])).toEqual([[200102, 1], [200197, 1]]);
  });

  it("keeps a single-target version of the same name and card apart from the area one", () => {
    // Barghest (Summer): Water Save Galatine, area and single target.
    expect(shown([np(204901, "WSG", 101, 0, "arts", "attackEnemyAll"), np(204998, "WSG", 0, 0, "arts", "attackEnemyOne")]))
      .toEqual([[204901, 0], [204998, 0]]);
  });

  it("keeps differently named ones without quests apart, the main one first", () => {
    // Mélusine: Arondight, then Albion after her third skill.
    expect(shown([np(304802, "Albion", 102, 0, "buster", "attackEnemyOne"), np(304801, "Arondight", 101, 0, "arts", "attackEnemyOne")]))
      .toEqual([[304801, 0], [304802, 0]]);
    // Elisabeth (#457): Báthory Megszégyelt, and Veilmarsh Erzsébet in two versions.
    expect(shown([
      np(306201, "Báthory", 103, 0, "buster", "attackEnemyOne"),
      np(306202, "Veilmarsh", 102, 0, "buster", "attackEnemyOne"),
      np(306204, "Veilmarsh", 104, 0, "buster", "attackEnemyOne"),
    ])).toEqual([[306204, 1], [306201, 0]]);
  });

  it("leaves out an unrevealed one (???) unless it's all there is", () => {
    // Iori: his Noble Phantasm, and a hidden second one.
    expect(shown([np(106001, "無二剣", 101, 0, "buster", "attackEnemyOne"), np(106099, "？？？", 199, 0, "buster", "attackEnemyOne")]))
      .toEqual([[106001, 0]]);
    expect(shown([np(1, "？？？", 101, 0, "arts", "attackEnemyAll")])).toEqual([[1, 0]]);
  });
});
