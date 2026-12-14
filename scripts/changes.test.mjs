import { describe, expect, it } from "vitest";
import { canonical, compare, describe as say, otherData, reviewable, same } from "./changes.mjs";

const skill = (id, more = {}) => ({ id, name_jp: `技${id}`, name_en: `Skill ${id}`, name_en_source: "official", detail_jp: "攻撃力をアップ", detail_en: "Increase ATK", effect_values: [{ label: "ATK Up", value: 200, max: null }], icon_path: "a.webp", ...more });
const link = (skill_id, more = {}) => ({ servant_id: 1, skill_id, kind: "active", slot: 1, priority: 1, cond_quest_id: 0, ...more });
const np = (id, more = {}) => ({ ...skill(id), icon_path: undefined, servant_id: 1, card: "buster", priority: 1, cond_quest_id: 0, ...more });
const data = (over = {}) => ({
  servants: [{ id: 1, collection_no: 2, name_jp: "アルトリア", name_en: "Altria", cost: 16, bond_ce_id: 9 }],
  skills: [skill(10)], ces: [{ id: 9, name_jp: "礼装", name_en: "CE", detail_jp: "あ", detail_en: null }],
  servantSkills: [link(10)], noblePhantasms: [np(50)],
  servantTraits: [{ servant_id: 1, trait_id: 300 }], effects: [], ...over,
});
/** As the database answers: more columns, an object's keys in another order. */
const asStored = d => ({ ...d, skills: d.skills.map(s => ({ synced_at: "x", ...Object.fromEntries(Object.entries(s).reverse()) })) });
const run = (before, after) => {
  const diff = compare(asStored(before), after);
  const changes = reviewable(asStored(before), after, diff.write);
  return { diff, changes, said: changes.map(say), other: Object.fromEntries([...otherData(diff, changes)].map(([id, set]) => [id, [...set]])) };
};

describe("canonical", () => {
  it("doesn't mind the order of keys, nor null for missing; does mind the order of a list", () => {
    expect(same({ a: 1, b: null }, { a: 1 })).toBe(true);
    expect(canonical({ b: [1, { d: 1, c: 2 }], a: 1 })).toBe(canonical({ a: 1, b: [1, { c: 2, d: 1 }] }));
    expect(same([1, 2], [2, 1])).toBe(false);
  });
});

describe("a sync's changes", () => {
  it("are none when Atlas says what's stored", () => {
    const { diff, changes, other } = run(data(), data());
    expect(Object.values(diff.write).flat()).toEqual([]);
    expect(Object.values(diff.remove).flat()).toEqual([]);
    expect(changes).toEqual([]);
    expect(other).toEqual({});
  });

  it("show a rank-up beside the version it follows", () => {
    const { diff, changes, said } = run(data(), data({ skills: [skill(10), skill(11, { name_en: "Skill 10 +" })], servantSkills: [link(10), link(11, { priority: 2, cond_quest_id: 7 })] }));
    expect(diff.write.skills.map(s => s.id)).toEqual([11]);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ kind: "skill", source_id: 11, servant_id: 1, what: "new", before: { name_en: "Skill 10", place: "Skill 1" }, after: { name_en: "Skill 10 +" } });
    expect(said).toEqual(["Skill 1 has a new version: Skill 10 +"]);
  });

  it("show a Noble Phantasm's upgrade beside the one it follows, and a text that changed", () => {
    const { said, changes } = run(data(), data({ noblePhantasms: [np(50, { detail_en: "Deal damage" }), np(51, { priority: 2 })] }));
    expect(said).toEqual(["Noble Phantasm (Skill 50): English text changed", "Noble Phantasm has a new version: Skill 51"]);
    expect(changes[1].before.name_en).toBe("Skill 50");
  });

  it("tell English that's new from English that changed, and values", () => {
    const before = data({ skills: [skill(10, { detail_en: null })] });
    const after = data({ skills: [skill(10, { name_en: "Charisma", effect_values: [{ label: "ATK Up", value: 300 }] })] });
    expect(run(before, after).said).toEqual(["Skill 1 (Charisma): English name changed, English text added, values changed"]);
  });

  it("list a new servant once, not its skills", () => {
    const two = data({
      servants: [...data().servants, { id: 2, collection_no: 3, name_jp: "新", name_en: null }],
      skills: [skill(10), skill(20)], servantSkills: [link(10), link(20, { servant_id: 2 })], noblePhantasms: [np(50), np(60, { servant_id: 2 })],
    });
    const { said, diff } = run(data(), two);
    expect(said).toEqual(["new servant"]);
    expect(diff.write.skills).toHaveLength(1);
  });

  it("list a skill several servants share once, as no one's", () => {
    const shared = over => data({ servants: [...data().servants, { id: 2, collection_no: 3, name_jp: "二" }], skills: [skill(10, over)], servantSkills: [link(10), link(10, { servant_id: 2 })] });
    const { changes } = run(shared(), shared({ detail_jp: "攻撃力を大アップ" }));
    expect(changes).toHaveLength(1);
    expect(changes[0].servant_id).toBeNull();
  });

  it("leave the rest to the summary: icons and traits have nothing to look over", () => {
    const { changes, other, diff } = run(data(), data({ servants: [{ ...data().servants[0], cost: 12 }], servantTraits: [{ servant_id: 1, trait_id: 301 }] }));
    expect(changes).toEqual([]);
    expect(other).toEqual({ 1: ["servant data", "traits"] });
    expect(diff.remove.servantTraits).toEqual([{ servant_id: 1, trait_id: 300 }]);
  });

  it("have the same key when a run is repeated, another when Atlas changes it again", () => {
    const changed = text => run(data(), data({ skills: [skill(10, { detail_jp: text })] })).changes[0].key;
    expect(changed("い")).toBe(changed("い"));
    expect(changed("い")).not.toBe(changed("う"));
  });
});
