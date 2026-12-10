// The mapping from Atlas's data to the FGO tables, on two real servants saved in fixtures/ (only the
// fields the mapping reads): Altria Pendragon (#2, released in NA) and Dynamite Rikyu (#487,
// JP-only, not yet translated by the community when saved).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { cardName, effectsOf, mapCe, mapEffects, mapServant, playable, skillIconPath, traitName } from "./atlas.mjs";

const fixture = name => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));
const traits = fixture("nice-trait");
const altriaJp = fixture("servant-2-jp-en");
const altriaNa = fixture("servant-2-na");
const rikyuJp = fixture("servant-487-jp-en");

describe("mapServant: released in NA", () => {
  const rows = mapServant(altriaJp, altriaNa, traits);

  it("takes the official English name and the Japanese one", () => {
    expect(rows.servant).toMatchObject({
      id: 100100,
      collection_no: 2,
      name_jp: "アルトリア・ペンドラゴン",
      name_en: "Altria Pendragon",
      name_en_source: "official",
      class_name: "saber",
      rarity: 5,
      cards: ["quick", "arts", "arts", "buster", "buster"],
      na_released: true,
      face_path: "servants/100100/face.webp",
      portrait_path: "servants/100100/portrait.webp",
    });
    expect(rows.servant.bond_growth.length).toBeGreaterThanOrEqual(10);
  });

  it("puts active skills in slots 1-3, rank-ups in the same slot with a higher priority", () => {
    const active = rows.servantSkills.filter(s => s.kind === "active");
    expect(active.map(s => [s.slot, s.priority])).toEqual([[1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [3, 2]]);
    // Mana Burst unlocks at the first ascension, Intuition at the third.
    expect(active.find(s => s.skill_id === 92550)?.cond_ascension).toBe(1);
    expect(active.find(s => s.skill_id === 57550)?.cond_ascension).toBe(3);
  });

  it("has append skills in slots 1-5 and passives in order", () => {
    expect(rows.servantSkills.filter(s => s.kind === "append").map(s => s.slot)).toEqual([1, 2, 3, 4, 5]);
    expect(rows.servantSkills.filter(s => s.kind === "passive").map(s => s.slot)).toEqual([1, 2]);
  });

  it("finds official English text by id, and leaves a JP-only rank-up to the community name", () => {
    const charisma = rows.skills.find(s => s.id === 5450);
    expect(charisma).toMatchObject({
      name_jp: "カリスマ B",
      name_en: "Charisma B",
      name_en_source: "official",
      detail_jp: "味方全体の攻撃力をアップ(3ターン)",
      detail_en: "Increase all allies' ATK (3 turns)",
      icon_path: "skills/skill_00300.webp",
    });
    expect(charisma.cooldown).toHaveLength(10);
    // Knight of Utopia EX isn't in the NA data.
    expect(rows.skills.find(s => s.id === 2695650)).toMatchObject({
      name_en: "Knight of Utopia EX",
      name_en_source: "community",
      detail_en: null,
    });
    // Passive skills have no cooldown.
    expect(rows.skills.find(s => s.id === 34550)?.cooldown).toEqual([]);
  });

  it("maps Noble Phantasms with their card and English type", () => {
    expect(rows.noblePhantasms.map(np => [np.id, np.priority])).toEqual([[100101, 101], [100102, 102]]);
    expect(rows.noblePhantasms[0]).toMatchObject({
      name_jp: "約束された勝利の剣",
      name_en: "Excalibur",
      name_en_source: "official",
      ruby: "エクスカリバー",
      card: "buster",
      type_jp: "対城宝具",
      type_en: "Anti-Fortress",
      effect_flags: ["attackEnemyAll"],
    });
  });

  it("keeps only traits Atlas has named", () => {
    const ids = rows.servantTraits.map(t => t.trait_id);
    expect(ids).toContain(2); // genderFemale
    expect(ids).toContain(2001); // humanoid
    expect(ids).not.toContain(100100); // the servant's own id, unnamed
    expect(rows.traits.find(t => t.id === 2)).toEqual({ id: 2, key: "genderFemale", name_en: "Gender Female" });
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("lists each image once: face, portrait and every skill icon", () => {
    const paths = rows.images.map(i => i.path);
    expect(paths).toContain("servants/100100/face.webp");
    expect(paths).toContain("servants/100100/portrait.webp");
    expect(new Set(paths).size).toBe(paths.length);
    expect(rows.images.find(i => i.kind === "face")?.url).toMatch(/f_1001003\.png$/); // the 4th ascension
  });
});

describe("mapServant: JP only", () => {
  const rows = mapServant(rikyuJp, null, traits);

  it("has no English where neither NA nor the community has any", () => {
    expect(rows.servant).toMatchObject({ collection_no: 487, name_jp: "ダイナマイト利休", name_en: null, name_en_source: null, na_released: false });
    expect(rows.skills.every(s => s.detail_en === null)).toBe(true);
    // A name written in Latin letters in JP ("Re/Q B") isn't a translation.
    expect(rows.skills.find(s => s.name_jp === "Re/Q B")?.name_en).toBeNull();
  });

  it("keeps Atlas's priority as it is, even when it's as large as an id", () => {
    // Not a smallint: the reason for migration 20261209100000_fgo_priority_integer.sql.
    expect(rows.noblePhantasms[0]).toMatchObject({ id: 2501701, priority: 2501701 });
  });

  it("still satisfies the tables' rule: an English name always has a source", () => {
    for (const row of [rows.servant, ...rows.skills, ...rows.noblePhantasms]) {
      expect(row.name_en === null).toBe(row.name_en_source === null);
    }
  });
});

describe("helpers", () => {
  it("names cards from Atlas's numbers, and keeps names as they are", () => {
    expect(["1", "2", "3", 4, "buster"].map(cardName)).toEqual(["arts", "buster", "quick", "extra", "buster"]);
  });

  it("makes trait names readable", () => {
    expect(traitName("weakToEnumaElish")).toBe("Weak To Enuma Elish");
    expect(traitName("humanoid")).toBe("Humanoid");
    expect(traitName("classAlterEgo")).toBe("Class Alter Ego");
  });

  it("puts skill icons in one shared folder", () => {
    expect(skillIconPath("https://static.atlasacademy.io/JP/SkillIcons/skill_00300.png")).toBe("skills/skill_00300.webp");
    expect(skillIconPath(undefined)).toBeNull();
  });

  it("keeps only servants in the game's list", () => {
    const list = [
      { collectionNo: 2, type: "normal" },
      { collectionNo: 1, type: "heroine" },
      { collectionNo: 0, type: "normal" },
      { collectionNo: 5, type: "enemyCollectionDetail" },
    ];
    expect(playable(list).map(s => s.collectionNo)).toEqual([2, 1]);
  });
});

// Effects against traits, on real servants (trimmed to the fields read; fixtures/effects.json).
describe("mapEffects", () => {
  const fx = fixture("effects");
  const named = rows => rows.map(e => `${e.source}:${e.kind}:${traits[e.trait_id]}${e.for_allies ? " (allies)" : ""}`);

  it("finds a Noble Phantasm's special attack and skills' buffs against a trait", () => {
    const { servant, bondCe } = fx.Siegfried;
    const rows = named(mapEffects(servant, bondCe, traits));
    expect(rows).toContain("np:np_special:dragon");
    expect(rows).toContain("skill:damage_up:dragon");
    expect(rows).toContain("skill:def_up:dragon");
  });

  it("reads the target from the key each damage function uses", () => {
    expect(named(mapEffects(fx["Robin Hood"].servant, null, traits))).toContain("np:np_special:buffPoison"); // Target: a state
    const musashi = mapEffects(fx["Miyamoto Musashi"].servant, null, traits).filter(e => e.kind === "np_special");
    expect(musashi.length).toBeGreaterThan(0); // TargetList
  });

  it("includes the bond CE's effects, given to allies", () => {
    const { servant, bondCe } = fx["Beni-Enma"];
    expect(named(mapEffects(servant, bondCe, traits))).toEqual(expect.arrayContaining([
      "bond_ce:damage_up:alignmentChaotic (allies)",
      "bond_ce:damage_up:alignmentEvil (allies)",
    ]));
  });

  it("keeps one row per source, kind and trait, for the table's key", () => {
    const rows = mapEffects(fx.Siegfried.servant, fx.Siegfried.bondCe, traits);
    const keys = rows.map(e => `${e.source}/${e.source_id}/${e.kind}/${e.trait_id}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(rows.every(e => e.servant_id === fx.Siegfried.servant.id)).toBe(true);
  });

  it("skips traits Atlas hasn't named", () => {
    expect(effectsOf([{ funcType: "damageNpIndividual", svals: [{ Target: 99999999 }], buffs: [] }], "np", 1, traits)).toEqual([]);
  });
});

describe("mapCe", () => {
  it("takes a bond CE's names, effect and icon", () => {
    const { bondCe } = fx("Beni-Enma");
    const { ce, image } = mapCe(bondCe, null);
    expect(ce).toMatchObject({ id: bondCe.id, collection_no: bondCe.collectionNo, name_jp: bondCe.originalName, face_path: `ces/${bondCe.id}.webp` });
    expect(ce.detail_jp).toBeTruthy();
    expect(image.path).toBe(`ces/${bondCe.id}.webp`);
  });
});

function fx(name) {
  return fixture("effects")[name];
}

describe("effectsOf: protection, and buffs on enemies", () => {
  const fn = (type, funcTargetType, ids) => ({ funcType: "addStateShort", funcTargetType, svals: [{}], buffs: [{ type, ckOpIndv: ids.map(id => ({ id })) }] });
  const charm = Number(Object.keys(traits).find(id => traits[id] === "buffCharm"));
  const negative = Number(Object.keys(traits).find(id => traits[id] === "buffNegativeEffect"));

  it("counts immunity and resistance given to oneself or allies", () => {
    expect(effectsOf([fn("avoidState", "self", [charm])], "skill", 1, traits)).toEqual([
      { source: "skill", source_id: 1, kind: "immune", trait_id: charm, for_allies: false },
    ]);
    expect(effectsOf([fn("upTolerance", "ptAll", [negative])], "skill", 1, traits)[0]).toMatchObject({ kind: "resist_up", for_allies: true });
  });

  it("counts lowering resistance only when it's put on enemies", () => {
    expect(effectsOf([fn("downTolerance", "enemy", [charm])], "skill", 1, traits)[0]).toMatchObject({ kind: "enemy_resist_down" });
    expect(effectsOf([fn("downTolerance", "self", [negative])], "passive", 1, traits)).toEqual([]); // a drawback
    expect(effectsOf([fn("upDamage", "enemy", [charm])], "skill", 1, traits)).toEqual([]);
  });
});
