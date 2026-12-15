// The mapping from Atlas's data to the FGO tables, on two real servants saved in fixtures/ (only the
// fields the mapping reads): Altria Pendragon (#2, released in NA) and Dynamite Rikyu (#487,
// JP-only, not yet translated by the community when saved).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { branchSkillIds, cardName, effectsOf, fillPlaceholders, mapCe, mapEffects, mapServant, playable, npValues, skillIconPath, skillValues, skillWithBranchesValues, traitName, triggeredSkillIds } from "./atlas.mjs";
import { valueText } from "../src/api/skillValues.ts";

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
      portrait_path: "servants/100100/portrait-512.webp",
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
    expect(paths).toContain("servants/100100/portrait-512.webp");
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

  it("keeps the name's reading when it has kanji, with the fixes for ones that don't fit", () => {
    expect(mapServant({ ...rikyuJp, ruby: "ダイナマイトリキュウ" }, null, traits).servant.ruby).toBe("ダイナマイトリキュウ");
    expect(mapServant({ ...rikyuJp, ruby: "ダイナマイト利休" }, null, traits).servant.ruby).toBeNull();
    expect(mapServant({ ...rikyuJp, collectionNo: 140, ruby: "ダイナマイト利休" }, null, traits).servant.ruby).toBe("ヴラドサンセイ");
    expect(mapServant({ ...altriaJp, ruby: "アルトリア・ペンドラゴン" }, altriaNa, traits).servant.ruby).toBeNull();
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
    const withPortrait = {
      ...bondCe,
      extraAssets: {
        ...bondCe.extraAssets,
        charaGraph: { equip: { [bondCe.id]: "https://example.test/ce-portrait.png" } },
      },
    };
    const { ce, image, portraitImage } = mapCe(withPortrait, null);
    expect(ce).toMatchObject({
      id: bondCe.id,
      collection_no: bondCe.collectionNo,
      name_jp: bondCe.originalName,
      face_path: `ces/${bondCe.id}.webp`,
      portrait_path: `ces/${bondCe.id}-portrait-512.webp`,
    });
    expect(ce.detail_jp).toBeTruthy();
    expect(image.path).toBe(`ces/${bondCe.id}.webp`);
    expect(portraitImage.path).toBe(`ces/${bondCe.id}-portrait-512.webp`);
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

describe("skillValues: Altria's skills at their highest level", () => {
  const data = fixture("skills-2");
  const skill = name => data.skills.find(s => s.name.startsWith(name)) ?? data.classPassive.find(s => s.name.startsWith(name)) ?? data.appendPassive.find(s => s.name.startsWith(name));
  const texts = name => skillValues(skill(name).functions, data.triggered).map(valueText);

  it("reads per-mille buffs as percentages, with turns and targets", () => {
    expect(texts("Charisma")).toEqual(["party: ATK Up 18% (3 turns)"]);
    expect(texts("Intuition")).toEqual(["self: Stars 15", "self: Critical Hit Rate Up 20% (2 turns)"]);
  });

  it("reads NP gain per hundred and leaves out the enemy-only NP turn", () => {
    expect(texts("Shining Path")).toEqual(["self: NP 30%", "self: Stars 15", "self: Critical Hit Rate Up 20% (2 turns)"]);
  });

  it("names the allies a part is only for, and shows what a trigger does", () => {
    expect(texts("Knight of Utopia")).toEqual([
      "party: ATK Up 30% (3 turns)",
      "party: ATK Up 20% (3 turns, only Knights Of The Round)",
      "self: Extra Attack Up 200% (3 turns)",
      "self: Bonus Effect with Buster Attack → NP 10% (3 turns)",
    ]);
    expect(triggeredSkillIds(skill("Knight of Utopia").functions)).toEqual([970928]);
  });

  it("flags a trigger whose skill wasn't fetched", () => {
    const rows = skillValues(skill("Knight of Utopia").functions, {});
    expect(rows.at(-1)).toMatchObject({ unknown: true, from: [] });
  });

  it("shows no number for effects without one, and plain numbers where they count", () => {
    expect(texts("Dragon's Core").at(-1)).toBe("self: Command Card Type Change (1 turn)");
    expect(texts("Skill Reload")).toEqual(["self: Reduce Cooldown after Skill Use 1 (3 times)"]);
  });

  // Units checked against the old app's descriptions, which have the numbers written in.
  const fn = (funcType, funcTargetType, buff, sv) => ({ funcType, funcTargetType, functvals: [], buffs: buff ? [{ name: buff[1], type: buff[0], ckOpIndv: [] }] : [], svals: [sv] });

  it("shows no number for effects whose value is a trait or field id", () => {
    const rows = skillValues([
      fn("addStateShort", "self", ["fieldIndividuality", "Field Set [Sunlight]"], { Rate: 1000, Turn: 1, Value: 2038 }),
      fn("addStateShort", "ptAll", ["addIndividuality", "Apply Trait [Good]"], { Rate: 1000, Turn: 1, Value: 303 }),
    ]);
    expect(rows.map(valueText)).toEqual(["self: Field Set [Sunlight] (1 turn)", "party: Apply Trait [Good] (1 turn)"]);
  });

  it("reads Star Gather per mille, and keeps the enemy NP charge down", () => {
    const rows = skillValues([
      fn("addStateShort", "self", ["upStarweight", "C. Star Gather Up"], { Rate: 1000, Turn: 3, Value: 50000 }),
      fn("delayNpturn", "enemy", null, { Rate: 800, Value: 1 }),
    ]);
    expect(rows.map(valueText)).toEqual(["self: C. Star Gather Up 5000% (3 turns)", "one enemy: Enemy NP charge down 1 (80% chance)"]);
  });

  it("lists a function repeated word for word once", () => {
    const taunt = fn("addState", "ptOne", ["upHate", "Target Focused"], { Rate: 5000, Turn: 1, Value: 3000 });
    expect(skillValues([taunt, { ...taunt }]).map(valueText)).toEqual(["one ally: Target Focused 300% (1 turn)"]);
  });

  it("reads passives (one level, permanent) and append skills at level 10", () => {
    expect(texts("Riding Skill")).toEqual(["self: Quick Up 8%"]);
    expect(texts("Extra Attack Boost")).toEqual(["self: Extra Attack Up 50%"]);
  });
});

describe("npValues", () => {
  // As Atlas gives a Noble Phantasm's functions: svals by NP level 1-5, svals2-5 by overcharge.
  const levels = (...values) => values.map(v => (typeof v === "object" ? v : { Rate: 1000, Value: v }));
  const excalibur = [
    { funcType: "damageNp", funcTargetType: "enemyAll", functvals: [], buffs: [], svals: levels(4000, 5000, 5500, 5750, 6000), svals5: levels(4000) },
    { funcType: "gainNp", funcTargetType: "self", functvals: [], buffs: [], svals: levels(2000, 2000, 2000, 2000, 2000), svals5: levels(5000) },
    { funcType: "hastenNpturn", funcTargetType: "self", functvals: [], buffs: [], svals: levels(1, 1, 1, 1, 1), svals5: levels(1) },
  ];

  it("gives each value from NP level 1, and the most it reaches by NP level or overcharge", () => {
    expect(npValues(excalibur).map(valueText)).toEqual([
      "all enemies: Damage 400%~600% (by NP level)",
      "self: NP 20%~50% (by overcharge)",
    ]);
  });

  it("makes a special attack an effect of its own, against its trait", () => {
    const sv = (value, correction) => ({ Rate: 1000, Value: value, Correction: correction, Target: 2007 });
    const rows = npValues([{
      funcType: "damageNpIndividual", funcTargetType: "enemy", functvals: [], buffs: [],
      svals: [sv(9000, 1500), sv(12000, 1500), sv(13500, 1500), sv(14250, 1500), sv(15000, 1500)],
      svals5: [sv(9000, 2000)],
    }], {}, { 2007: "dragon" });
    expect(rows.map(valueText)).toEqual([
      "one enemy: Damage 900%~1500% (by NP level)",
      "one enemy: Special attack 150%~200% (by overcharge, against Dragon)",
    ]);
  });

  it("gives how many times an effect works as a range, when overcharge raises that", () => {
    // Castoria's Around Caliburn.
    const sv = Count => ({ Rate: 1000, Turn: 3, Count });
    const guard = most => ({
      funcType: "addState", funcTargetType: "ptAll", functvals: [],
      buffs: [{ type: "specialInvincible", name: "Anti-Enforcement DEF", ckOpIndv: [] }],
      svals: [1, 1, 1, 1, 1].map(sv), svals5: Array(5).fill(most).map(sv),
    });
    expect(npValues([guard(5)]).map(valueText)).toEqual(["party: Anti-Enforcement DEF (3 turns, 1~5 times by overcharge)"]);
    expect(npValues([guard(1)]).map(valueText)).toEqual(["party: Anti-Enforcement DEF (3 turns, 1 time)"]);
  });

  it("gives a chance as a range, with what raises it, past 100% too", () => {
    const stun = (levels, overcharged) => ({
      funcType: "addState", funcTargetType: "enemyAll", functvals: [],
      buffs: [{ type: "donotAct", name: "Stun", ckOpIndv: [] }],
      svals: levels.map(Rate => ({ Rate, Turn: 1 })), svals5: [{ Rate: overcharged, Turn: 1 }],
    });
    const text = (levels, overcharged) => npValues([stun(levels, overcharged)]).map(valueText)[0];
    expect(text([600, 600, 600, 600, 600], 1000)).toBe("all enemies: Stun (60%~100% chance by overcharge, 1 turn)");
    expect(text([500, 650, 725, 763, 800], 500)).toBe("all enemies: Stun (50%~80% chance by NP level, 1 turn)");
    expect(text([1000, 1000, 1000, 1000, 1000], 2000)).toBe("all enemies: Stun (100%~200% chance by overcharge, 1 turn)");
    expect(text([600, 600, 600, 600, 600], 600)).toBe("all enemies: Stun (60% chance, 1 turn)");
    expect(text([1000, 1000, 1000, 1000, 1000], 1000)).toBe("all enemies: Stun (1 turn)");
  });

  it("says once what an amount and its chance both grow with", () => {
    const sv = (Rate, Value) => ({ Rate, Value, Turn: 3 });
    expect(npValues([{
      funcType: "addState", funcTargetType: "ptAll", functvals: [],
      buffs: [{ type: "upAtk", name: "ATK Up", ckOpIndv: [] }],
      svals: [sv(600, 200), sv(800, 400)], svals5: [sv(600, 200)],
    }]).map(valueText)).toEqual(["party: ATK Up 20%~40% (by NP level, 60%~80% chance, 3 turns)"]);
  });
});

describe("fillPlaceholders", () => {
  const fns = [{ svals: [{ Value: 300 }, { Value: 500 }] }, { svals: [{ Value: 1000 }, { Value: 2000 }] }];

  it("puts each function's number in, at the highest level, per mille (m) or per hundred (y)", () => {
    expect(fillPlaceholders("自身のExtra Attackカードの性能を{{1:Value:m}}%アップする", fns)).toBe("自身のExtra Attackカードの性能を50%アップする");
    expect(fillPlaceholders("Begin battle with NP charged at {{2:Value:y}}%", fns)).toBe("Begin battle with NP charged at 20%");
  });

  it("reads another level when told (a Noble Phantasm's first), and leaves one it can't read", () => {
    expect(fillPlaceholders("{{1:Value:m}}%", fns, fn => fn.svals[0])).toBe("30%");
    expect(fillPlaceholders("{{3:Value:m}}%", fns)).toBe("{{3:Value:m}}%");
    expect(fillPlaceholders(null, fns)).toBeNull();
  });
});

describe("pick-an-ally skills, counters and other special cases", () => {
  const plain = (funcType, funcTargetType, value, more = {}) => ({ funcType, funcTargetType, functvals: [], buffs: [], svals: [{ Rate: 1000, Value: value, ...more }] });
  const buff = (type, name, funcTargetType, sv) => ({ funcType: "addStateShort", funcTargetType, functvals: [], buffs: [{ type, name, ckOpIndv: [] }], svals: [sv] });

  it("gives each pick's values under its own heading (Passionlip's Princess Order)", () => {
    const skill = { functions: [], script: { condBranchSkillInfo: [
      { condType: "isSelfTarget", condValue: [0], skillId: 970731 },
      { condType: "isSelfTarget", condValue: [1], skillId: 970732 },
    ] } };
    expect(branchSkillIds(skill)).toEqual([970731, 970732]);
    const triggered = {
      970731: { functions: [plain("gainStar", "self", 20)] },
      970732: { functions: [buff("upTolerance", "Debuff Resist Up", "self", { Rate: 1000, Turn: 3, Value: 1000 })] },
    };
    expect(skillWithBranchesValues(skill, triggered).map(r => `${r.branch} | ${valueText(r)}`)).toEqual([
      "If another ally is chosen | self: Stars 20",
      "If you choose yourself | self: Debuff Resist Up 100% (3 turns)",
    ]);
  });

  it("shows what a counter's Noble Phantasm does, at its level (Bazett's Fragarach)", () => {
    const fn = buff("counterFunction", "Fragarach Counter", "self", { Rate: 1000, Turn: 1, CounterId: 1001150, CounterLv: 2 });
    expect(triggeredSkillIds([fn])).toEqual(["np/1001150"]);
    const np = { functions: [{ ...plain("damageNp", "enemy", 0), svals: [{ Value: 600 }, { Value: 800 }, { Value: 900 }] }] };
    expect(skillValues([fn], { "np/1001150": np }).map(valueText)).toEqual(["self: Fragarach Counter → Damage 80% (1 turn)"]);
  });

  it("fetches the skill a Noble Phantasm's trigger points at for every overcharge", () => {
    const fn = { ...buff("selfturnendFunction", "Protection", "party", { Value: 962350 }), svals5: [{ Value: 962354 }] };
    expect(triggeredSkillIds([fn])).toEqual([962350, 962354]);
  });

  it("reads a gauge's amount, and doesn't take a state with Function in its name for a trigger", () => {
    expect(skillValues([plain("addBattlePoint", "self", undefined, { BattlePointValue: 2 })]).map(valueText)).toEqual(["self: Gauge up 2"]);
    const plotArmor = buff("avoidFunctionExecuteSelf", "Plot Armor", "self", { Rate: 1000, Turn: 3 });
    expect(triggeredSkillIds([plotArmor])).toEqual([]);
    expect(skillValues([plotArmor]).map(valueText)).toEqual(["self: Plot Armor (3 turns)"]);
  });
});

describe("triggers that name their skill in SkillID", () => {
  it("reads SkillID and SkillLV (Hokusai's Pseudonym \"Iseidako\")", () => {
    const fn = { funcType: "addStateShort", funcTargetType: "self", functvals: [], buffs: [{ type: "npattackPrevBuff", name: "Iseidako", ckOpIndv: [] }],
      svals: [{ Rate: 1000, Turn: 3, Value: 4, SkillID: 961313, SkillLV: 2 }] };
    expect(triggeredSkillIds([fn])).toEqual([961313]);
    const skill = { functions: [{ funcType: "gainStar", funcTargetType: "self", functvals: [], buffs: [], svals: [{ Value: 5 }, { Value: 10 }, { Value: 15 }] }] };
    expect(skillValues([fn], { 961313: skill }).map(valueText)).toEqual(["self: Iseidako → Stars 10 (3 turns)"]);
  });
});
