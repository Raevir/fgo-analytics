import { describe, expect, it } from "vitest";
import { notation, parseNotation, splitFurigana } from "./furigana.mjs";

// A few words and kanji, as loadDictionaries keeps them.
const kanji = (entries) => new Map(Object.entries(entries).map(([k, readings]) => [k, new Map(readings.map(r => (Array.isArray(r) ? r : [r, 2])))]));
const dict = {
  words: new Map([
    ["近藤", [{ reading: "こんどう", parts: [["近", "こん"], ["藤", "どう"]] }]],
    ["花咲", [{ reading: "はな", parts: [["花", "は"], ["咲", "な"]] }]],
    ["大人", [{ reading: "おとな", parts: [["大人", "おとな"]] }]],
  ]),
  kanji: kanji({
    沖: ["ちゅう", "おき"], 田: ["でん", "た"], 総: ["そう"], 司: ["し", "じ"], 女: ["じょ", "おんな"], 子: ["し", "こ"],
    座: ["ざ", "すわ"], 一: ["いち", "ひと"], 緒: ["しょ", "お"], 源: ["げん", "みなもと"], 頼: ["らい"], 光: ["こう", "ひかり"],
    近: ["きん", "ちか"], 藤: ["とう", "ふじ"], 勇: ["ゆう", "いさ", ["いさみ", 1.5]], 花: ["か", "はな"], 咲: ["しょう", "さ"],
    翁: ["おう", "おきな"], 酒: ["しゅ", "さけ"], 呑: ["どん", "の"], 童: ["どう"], 三: ["さん", "み"], 世: ["せい", "よ"],
    佐: ["さ"], 木: ["もく", "き"], 大: ["だい", "おお"], 人: ["じん", "ひと"],
  }),
};
const show = (text, reading) => notation(splitFurigana(text, reading, dict).parts);

describe("splitFurigana", () => {
  it("splits a reading over each kanji", () => {
    expect(show("沖田総司〔オルタ〕", "オキタソウジ・オルタ")).toBe("沖(おき)田(た)総(そう)司(じ)〔オルタ〕");
  });

  it("knows the sounds that change in compounds", () => {
    expect(show("女の子座り", "おんなのこずわり")).toBe("女(おんな)の子(こ)座(ずわ)り");
    expect(show("一緒", "いっしょ")).toBe("一(いっ)緒(しょ)");
    expect(show("佐々木", "ササキ")).toBe("佐(さ)々(さ)木(き)");
  });

  it("puts an unwritten の with the kanji before it", () => {
    expect(show("源頼光", "ミナモトノライコウ")).toBe("源(みなもとの)頼(らい)光(こう)");
  });

  it("takes a dictionary word's split, if each kanji's part is one of its readings", () => {
    expect(show("近藤勇", "コンドウイサミ")).toBe("近(こん)藤(どう)勇(いさみ)");
    expect(show("大人", "オトナ")).toBe("大人(おとな)");
    expect(splitFurigana("花咲", "ハナ", dict)).toEqual({ parts: [["花咲", "はな"]], review: [{ run: "花咲", text: "花咲", why: "group" }] });
  });

  it("keeps kanji it can't read together, and says so", () => {
    const split = splitFurigana("酒呑童子", "シュテンドウジ", dict);
    expect(notation(split.parts)).toBe("酒(しゅ)呑(てん)童(どう)子(じ)");
    expect(split.review).toEqual([{ run: "酒呑童子", text: "呑", why: "group" }]);
  });

  it("leaves letters next to kanji the rest of the reading, or none", () => {
    expect(show("ヴラド三世〔EXTRA〕", "ヴラドサンセイ")).toBe("ヴラド三(さん)世(せい)〔EXTRA〕");
  });

  it("nothing for a name without kanji, or a reading that doesn't fit", () => {
    expect(splitFurigana("アルトリア", "アルトリア", dict)).toBeNull();
    expect(splitFurigana("沖田さん", "オキタクン", dict)).toBeNull();
    expect(splitFurigana("沖田", "ソウジ", dict).review).toEqual([{ run: "沖田", text: "沖田", why: "group" }]);
  });
});

describe("notation", () => {
  it("reads back what it writes, kana before kanji left out of the reading", () => {
    for (const n of ["渡(わた)辺(なべの)綱(つな)", "シバの女王(じょうおう)", "謎(なぞ)のヒロインX(えっくす)〔オルタ〕"]) expect(notation(parseNotation(n))).toBe(n);
    expect(parseNotation("シバの女王(じょうおう)")).toEqual([["シバの"], ["女王", "じょうおう"]]);
  });
});
