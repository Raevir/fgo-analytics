import { describe, expect, it } from "vitest";
import { applyTextEdits, changedFields, type TextEdit } from "./textEdits";
import type { ServantDetail } from "./servant";

const atlas = { name_jp: "カリスマ B", name_en: "Charisma B", detail_jp: "味方全体の攻撃力をアップ(3ターン)", detail_en: "Increase party's ATK (3 turns)" };

describe("changedFields", () => {
  it("keeps only what differs from Atlas's; blank means Atlas's", () => {
    expect(changedFields(atlas, { ...atlas, detail_en: "Increase all allies' ATK (3 turns)", name_en: "  " }))
      .toEqual({ name_jp: null, name_en: null, detail_jp: null, detail_en: "Increase all allies' ATK (3 turns)" });
    expect(changedFields(atlas, atlas)).toEqual({ name_jp: null, name_en: null, detail_jp: null, detail_en: null });
  });
});

describe("applyTextEdits", () => {
  const skill = { id: 5450, ...atlas, ruby: null, cooldown: [7], icon_path: null, effect_values: [] };
  const servant = {
    active: [{ slot: 1, versions: [{ ...skill, priority: 1, cond_ascension: 0, cond_quest_id: 0 }] }],
    append: [], passive: [skill], noblePhantasms: [],
  } as unknown as ServantDetail;
  const edit: TextEdit = { kind: "skill", source_id: 5450, name_jp: null, name_en: "Charisma (B)", detail_jp: null, detail_en: null };

  it("puts my corrections in, field by field, and keeps Atlas's text as the original", () => {
    const edited = applyTextEdits(servant, new Map([["skill/5450", edit]]));
    expect(edited.active[0].versions[0]).toMatchObject({ name_en: "Charisma (B)", name_jp: "カリスマ B", original: atlas });
    expect(edited.passive[0].name_en).toBe("Charisma (B)");
  });

  it("leaves what I haven't corrected alone", () => {
    const edited = applyTextEdits(servant, new Map([["np/5450", { ...edit, kind: "np" }]]));
    expect(edited.active[0].versions[0].original).toBeUndefined();
  });
});
