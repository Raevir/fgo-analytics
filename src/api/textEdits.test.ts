import { describe, expect, it } from "vitest";
import { applyServantNames, applyTextEdits, changedFields, type TextEdit } from "./textEdits";
import type { ServantSummary } from "./catalog";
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

describe("servant names", () => {
  const altria: ServantSummary = {
    id: 100100, collection_no: 2, name_jp: "アルトリア・ペンドラゴン", name_en: "Altria Pendragon",
    class_name: "saber", rarity: 5, cost: 16, face_path: null, face_thumbhash: null, portrait_path: null, portrait_thumbhash: null, na_released: true, bond_growth: [],
  };
  const artoria: TextEdit = { kind: "servant", source_id: 100100, name_jp: null, name_en: "Artoria Pendragon", detail_jp: null, detail_en: null };

  it("names a servant in the list as I corrected it, keeping Atlas's", () => {
    const [named] = applyServantNames([altria], new Map([["servant/100100", artoria]]));
    expect(named).toMatchObject({ name_en: "Artoria Pendragon", name_jp: "アルトリア・ペンドラゴン" });
    expect((named as ServantSummary & { originalNames?: unknown }).originalNames).toEqual({ name_jp: "アルトリア・ペンドラゴン", name_en: "Altria Pendragon" });
  });

  it("leaves the list alone without servant corrections, and other servants alone with them", () => {
    const list = [altria, { ...altria, id: 800100, collection_no: 1, name_en: "Mash Kyrielight" }];
    expect(applyServantNames(list, new Map())).toBe(list);
    expect(applyServantNames(list, new Map([["servant/100100", artoria]]))[1].name_en).toBe("Mash Kyrielight");
  });
});
