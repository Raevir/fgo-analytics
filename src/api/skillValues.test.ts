import { describe, expect, it } from "vitest";
import { amountText, skillText, textWithNumbers, valueText, type SkillValue } from "./skillValues";

const row = (target: string | null, label: string, more: Partial<SkillValue> = {}): SkillValue => ({
  target, label, value: null, unit: "none", turns: null, times: null, chance: null, only: [], against: [], unknown: false, from: [], ...more,
});

describe("skillText", () => {
  it("joins effects on one target with &, and starts a new target with +", () => {
    // Altria's Knight of Utopia EX at level 10.
    expect(skillText([
      row("party", "ATK Up", { value: 300, unit: "permille", turns: 3 }),
      row("party", "ATK Up", { value: 200, unit: "permille", turns: 3, only: ["Knights Of The Round"] }),
      row("self", "Extra Attack Up", { value: 2000, unit: "permille", turns: 3 }),
      row("self", "Bonus Effect with Buster Attack", { turns: 3, from: [row("self", "NP", { value: 1000, unit: "percent100" })] }),
    ])).toBe("Party: ATK Up (3T/30%) & [Knights Of The Round] ATK Up (3T/20%) + Self: Extra Attack Up (3T/200%) & Bonus Effect with Buster Attack (3T: NP (10%))");
  });

  it("writes times, turns, chance and amount in one bracket, plain numbers as they are", () => {
    expect(skillText([
      row("one ally", "Evade", { times: 1, turns: 3, chance: 60 }),
      row("self", "Stars", { value: 15, unit: "raw" }),
    ])).toBe("One ally: Evade (1x/3T/60% chance) + Self: Stars (15)");
  });

  it("names the traits an effect works against", () => {
    expect(skillText([row("self", "ATK Up (Anti-Rider)", { value: 300, unit: "permille", against: ["Class Rider"] })]))
      .toBe("Self: ATK Up (Anti-Rider) vs Class Rider (30%)");
  });
});

describe("textWithNumbers", () => {
  const atk = (value: number, more: Partial<SkillValue> = {}) => row("party", "ATK Up", { value, unit: "permille", turns: 3, ...more });

  it("puts each number in its part's duration bracket, as appmedia writes them", () => {
    // Altria's Knight of Utopia EX.
    const text = "味方全体の攻撃力をアップ▲(3ターン) ＋ 味方全体の〔円卓の騎士〕の攻撃力をアップ(3ターン)▲ ＋ 自身のExtra Attackカード性能を大アップ(3ターン)▲＆「Buster攻撃時に自身のNPを増やす状態」を付与(3ターン)▲";
    const result = textWithNumbers(text, [
      atk(300), atk(200, { only: ["Knights Of The Round"] }),
      row("self", "Extra Attack Up", { value: 2000, unit: "permille", turns: 3 }),
      row("self", "Bonus Effect with Buster Attack", { turns: 3, from: [row("self", "NP", { value: 1000, unit: "percent100" })] }),
    ]);
    expect(result).toEqual({
      text: "味方全体の攻撃力をアップ▲(3ターン/30%) ＋ 味方全体の〔円卓の騎士〕の攻撃力をアップ(3ターン/20%)▲ ＋ 自身のExtra Attackカード性能を大アップ(3ターン/200%)▲＆「Buster攻撃時に自身のNPを増やす状態」を付与(3ターン/NP 10%)▲",
      apart: [],
    });
  });

  it("adds the number after a part without a bracket, before its full stop, and leaves out ones the text says", () => {
    expect(textWithNumbers("Increase your Debuff Resist.", [row("self", "Debuff Resist Up", { value: 200, unit: "permille" })])?.text)
      .toBe("Increase your Debuff Resist (20%).");
    expect(textWithNumbers("自身のNPを{{1:Value:y}}%チャージした状態でバトルを開始する", [row("self", "NP", { value: 2000, unit: "percent100" })])?.text)
      .toBe("自身のNPを20%チャージした状態でバトルを開始する");
    expect(textWithNumbers("スキルのチャージを1進める状態を付与(3回)", [row("self", "Reduce Cooldown", { value: 1, unit: "raw", times: 3 })])?.text)
      .toBe("スキルのチャージを1進める状態を付与(3回)");
  });

  it("shows apart the crit-rate buff the text doesn't mention, when the rest then lines up", () => {
    // Altria's Intuition A: stars, and the crit-rate buff newer JP data adds.
    const crit = row("self", "Critical Hit Rate Up", { value: 200, unit: "permille", turns: 2 });
    expect(textWithNumbers("スターを大量獲得", [row("self", "Stars", { value: 15, unit: "raw" }), crit]))
      .toEqual({ text: "スターを大量獲得 (15)", apart: [crit] });
  });

  it("gives null when the parts don't line up, and follows a placement written by hand", () => {
    // Summer Mordred's Cigarette Lion B+: two Buster effects in the first part.
    const text = "自身のBusterカードのスター集中度をアップ(1ターン)▲＆クリティカル威力をアップ(3回・3ターン)▲ ＋ スターを大量獲得▲";
    const values = [
      row("self", "C. Star Gather Up: Buster", { value: 50000, unit: "permille", turns: 1 }),
      row("self", "Critical Rate Up: Buster", { value: 300, unit: "permille", turns: 1 }),
      row("self", "Critical Strength Up", { value: 500, unit: "permille", turns: 3, times: 3 }),
      row("self", "Stars", { value: 20, unit: "raw" }),
      row("self", "Critical Hit Rate Up", { value: 200, unit: "permille", turns: 2 }),
    ];
    expect(textWithNumbers(text, values)).toBeNull();
    expect(textWithNumbers(text, values, [0, 0, 1, 2, null])).toEqual({
      text: "自身のBusterカードのスター集中度をアップ(1ターン/5000%/30%)▲＆クリティカル威力をアップ(3回・3ターン/50%)▲ ＋ スターを大量獲得▲ (20)",
      apart: [values[4]],
    });
    // A placement that doesn't fit the text (a part it hasn't) is ignored.
    expect(textWithNumbers(text, values, [0, 0, 1, 7, null])).toBeNull();
  });
});

describe("Noble Phantasm ranges", () => {
  it("writes a range and what it grows with", () => {
    const damage = row("all enemies", "Damage", { value: 4000, unit: "permille", max: 6000, scales: "np" });
    expect(amountText(damage)).toBe("400%~600%");
    expect(valueText(damage)).toBe("all enemies: Damage 400%~600% (by NP level)");
  });

  it("puts a number before a closing note like <オーバーチャージで効果アップ>", () => {
    // Altria's Excalibur.
    const result = textWithNumbers("敵全体に強力な攻撃▲ ＋ 自身のNPをリチャージ<オーバーチャージで効果アップ>", [
      row("all enemies", "Damage", { value: 4000, unit: "permille", max: 6000, scales: "np" }),
      row("self", "NP", { value: 2000, unit: "percent100", max: 5000, scales: "oc" }),
    ]);
    expect(result?.text).toBe("敵全体に強力な攻撃▲ (400%~600%) ＋ 自身のNPをリチャージ (20%~50%)<オーバーチャージで効果アップ>");
  });

  it("puts a count that grows in the text's bracket", () => {
    // Castoria's Around Caliburn.
    const guard = [row("party", "Anti-Enforcement DEF", { turns: 3, times: 1, maxTimes: 5 })];
    expect(textWithNumbers("対粛正防御状態を付与(1回・3ターン)<オーバーチャージで回数アップ>", guard)?.text)
      .toBe("対粛正防御状態を付与(1~5回・3ターン)<オーバーチャージで回数アップ>");
    expect(textWithNumbers("Grant Anti-Enforcement Defense (1 time, 3 turns)", guard)?.text)
      .toBe("Grant Anti-Enforcement Defense (1~5 times, 3 turns)");
    expect(skillText(guard)).toBe("Party: Anti-Enforcement DEF (1~5x/3T)");
  });
});
