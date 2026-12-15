import { describe, expect, it } from "vitest";
import type { OwnedServant, ServantSummary } from "../api/catalog";
import type { EffectIndex, EffectKind } from "../api/effects";
import { DEFAULT_OPTIONS, listServants, matchesSearch, normalize } from "./filter";
import { classInfo, classKey } from "./classes";

const servant = (s: Partial<ServantSummary> & { id: number; collection_no: number }): ServantSummary => ({
  name_jp: "名前", name_en: null, class_name: "saber", rarity: 5, cost: 16, face_path: null, face_thumbhash: null, portrait_path: null, portrait_thumbhash: null, na_released: true, bond_growth: [], ...s,
});

const mash = servant({ id: 800100, collection_no: 1, name_jp: "マシュ・キリエライト", name_en: "Mash Kyrielight", class_name: "shielder", rarity: 4 });
const altria = servant({ id: 100100, collection_no: 2, name_jp: "アルトリア・ペンドラゴン", name_en: "Altria Pendragon", class_name: "saber", rarity: 5 });
const jeanne = servant({ id: 500800, collection_no: 59, name_jp: "ジャンヌ・ダルク", name_en: "Jeanne d'Arc", class_name: "ruler", rarity: 5 });
const olga = servant({ id: 3300100, collection_no: 444, name_jp: "オルガマリー", name_en: null, class_name: "unBeastOlgaMarie", rarity: 5, na_released: false });
const all = [olga, jeanne, altria, mash];

const owned = new Map<number, OwnedServant>([[altria.id, { servant_id: altria.id, level: 90, ascension: 4, np_level: 1, bond_level: 10, bond_points_left: 0, grand: false }]]);
const numbers = (list: ServantSummary[]) => list.map(s => s.collection_no);

describe("search", () => {
  it("matches English and Japanese names, ignoring case and accents", () => {
    expect(matchesSearch(altria, "altria")).toBe(true);
    expect(matchesSearch(altria, "PENDRAGON alt")).toBe(true);
    expect(matchesSearch(altria, "アルトリア")).toBe(true);
    expect(matchesSearch(jeanne, "jéanne")).toBe(true);
    expect(matchesSearch(mash, "altria")).toBe(false);
  });

  it("matches the number, with or without #", () => {
    expect(matchesSearch(jeanne, "59")).toBe(true);
    expect(matchesSearch(jeanne, "#59")).toBe(true);
    expect(matchesSearch(jeanne, "5")).toBe(false);
  });

  it("treats full-width letters as normal ones", () => {
    expect(normalize("ＡＢＣ")).toBe("abc");
  });
});

describe("classes", () => {
  it("counts every Beast as Beast", () => {
    expect(classKey("unBeastOlgaMarie")).toBe("beast");
    expect(classKey("beastEresh")).toBe("beast");
    expect(classInfo("unBeastOlgaMarie").name).toBe("Beast");
  });

  it("names classes it doesn't know and puts them last", () => {
    const unknown = classInfo("grandSomething");
    expect(unknown.name).toBe("Grand Something");
    expect(unknown.order).toBeGreaterThan(classInfo("beast").order);
  });
});

describe("listServants", () => {
  it("sorts by number by default", () => {
    expect(numbers(listServants(all, owned, DEFAULT_OPTIONS))).toEqual([1, 2, 59, 444]);
  });

  it("filters by class, rarity and ownership", () => {
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, classes: ["beast", "ruler"] }))).toEqual([59, 444]);
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, rarities: [4] }))).toEqual([1]);
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, owned: "owned" }))).toEqual([2]);
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, owned: "missing" }))).toEqual([1, 59, 444]);
  });

  it("filters by traits, all or any of them, once they're loaded", () => {
    const traits = new Map([[altria.id, new Set([1, 2])], [jeanne.id, new Set([2])], [mash.id, new Set([3])]]);
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, traits: [1, 2] }, traits))).toEqual([2]);
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, traits: [1, 2], traitMode: "any" }, traits))).toEqual([2, 59]);
    // Not loaded yet: the trait filter waits instead of emptying the list.
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, traits: [1] }, null))).toEqual([1, 2, 59, 444]);
  });

  it("filters by what servants are effective against, and how", () => {
    const CHARM = 3015;
    const index: EffectIndex = new Map([[CHARM, new Map<number, Set<EffectKind>>([
      [altria.id, new Set<EffectKind>(["immune"])],
      [jeanne.id, new Set<EffectKind>(["damage_up", "resist_up"])],
    ])]]);
    const pick = (effectiveKinds: EffectKind[]) =>
      numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, effective: [CHARM], effectiveKinds }, null, "en", index));
    expect(pick([])).toEqual([2, 59]); // every kind
    expect(pick(["immune"])).toEqual([2]);
    expect(pick(["damage_up", "np_special"])).toEqual([59]);
    expect(pick(["def_up"])).toEqual([]);
    // Not loaded yet: that filter waits.
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, effective: [CHARM] }, null, "en", null))).toEqual([1, 2, 59, 444]);
  });

  it("sorts names in the chosen language", () => {
    const byName = listServants([altria, mash], owned, { ...DEFAULT_OPTIONS, sort: "name" }, null, "jp");
    expect(numbers(byName)).toEqual([2, 1]); // ア before マ
  });

  it("sorts by class in the game's order, ties by number", () => {
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, sort: "class" }))).toEqual([2, 1, 59, 444]);
  });

  it("sorts by level, unowned lowest; descending keeps ties by number", () => {
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, sort: "level", descending: true }))).toEqual([2, 1, 59, 444]);
  });

  it("sorts by NP level and by bond, unowned lowest", () => {
    const mine = new Map<number, OwnedServant>([
      [altria.id, { servant_id: altria.id, level: 90, ascension: 4, np_level: 1, bond_level: 10, bond_points_left: 500, grand: false }],
      [jeanne.id, { servant_id: jeanne.id, level: 80, ascension: 4, np_level: 5, bond_level: 10, bond_points_left: 100, grand: false }],
      [mash.id, { servant_id: mash.id, level: 80, ascension: 4, np_level: 3, bond_level: 0, bond_points_left: 1000, grand: false }],
    ]);
    const grown = [altria, jeanne, mash].map(s => ({ ...s, bond_growth: Array.from({ length: 16 }, (_, i) => 1000 * (i + 1)) }));
    expect(numbers(listServants([olga, ...grown], mine, { ...DEFAULT_OPTIONS, sort: "np", descending: true }))).toEqual([59, 1, 2, 444]);
    // Both bond 10: Jeanne has fewer points to go.
    expect(numbers(listServants([olga, ...grown], mine, { ...DEFAULT_OPTIONS, sort: "bond", descending: true }))).toEqual([59, 2, 1, 444]);
  });

  it("sorts by rarity descending", () => {
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, sort: "rarity", descending: true }))).toEqual([2, 59, 444, 1]);
  });
});
