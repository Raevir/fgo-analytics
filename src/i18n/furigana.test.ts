import { describe, expect, it } from "vitest";
import dict from "../data/furigana.json";
import { align, buildIndex, segment } from "./furigana";

const index = buildIndex({
  新しい: { reading: "あたら|し|い", meaning: "new" },
  新規: { reading: "しん|き", meaning: "new" },
  新: { reading: "しん" },
  攻撃力: { reading: "こうげきりょく", meaning: "attack" },
  アップ: { reading: "あっぷ" },
  毎ターン: { parts: [["毎", "まい"], ["ターン"]], meaning: "every" },
  ターン毎: { parts: [["ターン"], ["毎", "ごと"]], meaning: "every" },
});

describe("segment", () => {
  it("takes a generated word's pieces as they are, the longest entry first", () => {
    expect(segment("毎ターン", index)).toEqual([{ base: "毎", reading: "まい", meaning: "every" }, { text: "ターン" }]);
    expect(segment("3ターン毎", index)).toEqual([{ text: "3ターン" }, { base: "毎", reading: "ごと", meaning: "every" }]);
  });

  it("takes the longest match and gives each kanji its own reading when split", () => {
    expect(segment("新しい", index)).toEqual([
      { base: "新", reading: "あたら", meaning: "new" },
      { text: "しい" },
    ]);
    expect(segment("新規", index)).toEqual([
      { base: "新", reading: "しん", meaning: "new" },
      { base: "規", reading: "き", meaning: "new" },
    ]);
  });

  it("keeps a word whole when its reading isn't split, and joins plain text", () => {
    expect(segment("味方の攻撃力をアップ", index)).toEqual([
      { text: "味方の" },
      { base: "攻撃力", reading: "こうげきりょく", meaning: "attack" },
      { text: "をアップ" },
    ]);
  });

  it("lines readings split by word part up with the characters", () => {
    expect(align("輝ける", "かがやけ|る")).toEqual([{ text: "輝", reading: "かがや" }, { text: "ける", reading: null }]);
    expect(align("強力な攻撃", "きょう|りょく|な|こうげき")).toEqual([
      { text: "強", reading: "きょう" },
      { text: "力", reading: "りょく" },
      { text: "な", reading: null },
      { text: "攻撃", reading: "こうげき" },
    ]);
    expect(align("攻撃力アップ", "こうげき|りょく|アップ")).toEqual([
      { text: "攻撃力", reading: "こうげきりょく" },
      { text: "アップ", reading: null },
    ]);
    expect(align("紅薔薇", "べに|ばら")).toEqual([{ text: "紅薔薇", reading: "べにばら" }]);
  });

  it("puts the whole reading over a term it can't line up", () => {
    expect(align("輝ける", "ひかり")).toEqual([{ text: "輝ける", reading: "ひかり" }]);
  });

  it("lines up every entry in the real dictionary", () => {
    for (const [term, entry] of Object.entries(dict)) {
      if (!entry.reading) continue;
      const pieces = align(term, entry.reading);
      expect(pieces.map(p => p.text).join(""), term).toBe(term);
      // No kana in the term carries a reading of its own.
      for (const p of pieces) if (p.reading !== null) expect(p.reading.length, term).toBeGreaterThan(0);
    }
  });

  it("reads the real dictionary", () => {
    const real = buildIndex(dict);
    const parts = segment("絆", real);
    expect(parts).toEqual([{ base: "絆", reading: "きずな", meaning: "bond" }]);
  });
});
