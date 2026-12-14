import { describe, expect, it } from "vitest";
import { diffTexts } from "./diff";

const marked = (parts: { text: string; changed: boolean }[]) => parts.map(p => (p.changed ? `[${p.text}]` : p.text)).join("");

describe("diffTexts", () => {
  it("marks the words and numbers that differ", () => {
    const d = diffTexts("Increase party's ATK by 20% (3 turns)", "Increase party's ATK by 30% (3 turns)");
    expect(marked(d.before)).toBe("Increase party's ATK by [20%] (3 turns)");
    expect(marked(d.after)).toBe("Increase party's ATK by [30%] (3 turns)");
  });

  it("goes by character in Japanese", () => {
    const d = diffTexts("味方全体の攻撃力をアップ", "味方全体の攻撃力を大アップ");
    expect(marked(d.before)).toBe("味方全体の攻撃力をアップ");
    expect(marked(d.after)).toBe("味方全体の攻撃力を[大]アップ");
  });

  it("marks nothing in equal texts, and all of unrelated ones", () => {
    expect(diffTexts("NP", "NP").after).toEqual([{ text: "NP", changed: false }]);
    expect(marked(diffTexts("", "Stars").after)).toBe("[Stars]");
  });
});
