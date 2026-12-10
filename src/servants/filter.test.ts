import { describe, expect, it } from "vitest";
import type { OwnedServant, ServantSummary } from "../api/catalog";
import { DEFAULT_OPTIONS, listServants, matchesSearch, normalize } from "./filter";
import { classInfo, classKey } from "./classes";

const servant = (s: Partial<ServantSummary> & { id: number; collection_no: number }): ServantSummary => ({
  name_jp: "名前", name_en: null, class_name: "saber", rarity: 5, face_path: null, na_released: true, ...s,
});

const mash = servant({ id: 800100, collection_no: 1, name_jp: "マシュ・キリエライト", name_en: "Mash Kyrielight", class_name: "shielder", rarity: 4 });
const altria = servant({ id: 100100, collection_no: 2, name_jp: "アルトリア・ペンドラゴン", name_en: "Altria Pendragon", class_name: "saber", rarity: 5 });
const jeanne = servant({ id: 500800, collection_no: 59, name_jp: "ジャンヌ・ダルク", name_en: "Jeanne d'Arc", class_name: "ruler", rarity: 5 });
const olga = servant({ id: 3300100, collection_no: 444, name_jp: "オルガマリー", name_en: null, class_name: "unBeastOlgaMarie", rarity: 5, na_released: false });
const all = [olga, jeanne, altria, mash];

const owned = new Map<number, OwnedServant>([[altria.id, { servant_id: altria.id, level: 90, ascension: 4, np_level: 1, bond_level: 10 }]]);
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

  it("sorts by class in the game's order, ties by number", () => {
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, sort: "class" }))).toEqual([2, 1, 59, 444]);
  });

  it("sorts by level, unowned lowest; descending keeps ties by number", () => {
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, sort: "level", descending: true }))).toEqual([2, 1, 59, 444]);
  });

  it("sorts by rarity descending", () => {
    expect(numbers(listServants(all, owned, { ...DEFAULT_OPTIONS, sort: "rarity", descending: true }))).toEqual([2, 59, 444, 1]);
  });
});
