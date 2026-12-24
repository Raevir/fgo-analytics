import { describe, expect, it } from "vitest";
import data from "../data/translations.json";
import { entryProblems, JAPANESE } from "./translationChecks";
import { translated, translateValues, type Translations } from "./translations";

const t = data as Translations;

describe("the machine translations (src/data/translations.json)", () => {
  // The rules each one keeps (translationChecks.ts), the sync's translation step's too.
  const kinds = ["skills", "nps", "servants", "ces"] as const;
  it("keep their Japanese's parts, durations and servants, in English, with fitting guess marks", () => {
    const off = kinds.flatMap(kind => Object.entries(t[kind]).flatMap(([id, e]) => entryProblems(kind, e).map(p => `${kind} ${id}: ${p}`)));
    expect(off).toEqual([]);
  });

  it("have English buff names and Noble Phantasm types, their guesses among them", () => {
    expect(Object.entries({ ...t.buffs, ...t.npTypes }).filter(([, en]) => JAPANESE.test(en))).toEqual([]);
    expect(Object.keys(t.guesses.buffs).filter(jp => !t.buffs[jp])).toEqual([]);
    expect(Object.keys(t.guesses.npTypes).filter(jp => !t.npTypes[jp])).toEqual([]);
  });
});

describe("translated", () => {
  const translations: Translations = {
    skills: { 1: { name_jp: "秘剣", name_en: "Secret Sword", detail_jp: "自身の攻撃力をアップ(3ターン)", detail_en: "Increase own ATK (3 turns)" } },
    nps: {}, servants: {}, ces: {}, buffs: { 月下: "Moonlight" }, npTypes: { 対人宝具: "Anti-Personnel" },
    guesses: { buffs: {}, npTypes: {} },
  };
  const skill = { name_jp: "秘剣", name_en: null, detail_jp: "自身の攻撃力をアップ(3ターン)", detail_en: null, effect_values: [] };

  it("fills English only where there's none, for the Japanese it was made from, and marks it", () => {
    expect(translated(skill, translations.skills[1], translations)).toMatchObject({ name_en: "Secret Sword", detail_en: "Increase own ATK (3 turns)", machine: { name: true, detail: true } });
    expect(translated({ ...skill, name_en: "Official" }, translations.skills[1], translations)).toMatchObject({ name_en: "Official", machine: { detail: true } });
    const changed = translated({ ...skill, detail_jp: "自身の防御力をアップ(3ターン)" }, translations.skills[1], translations);
    expect(changed.detail_en).toBeNull();
    expect(changed.machine).toEqual({ name: true });
  });

  it("gives Noble Phantasm types and buff names their English", () => {
    const np = { name_jp: "宝具", name_en: "NP", type_jp: "対人宝具", type_en: null, detail_jp: null, detail_en: null, effect_values: [] };
    expect(translated(np, undefined, translations)).toMatchObject({ type_en: "Anti-Personnel", machine: { type: true } });
    const row = { label: "月下", value: null, from: [{ label: "月下", value: null, from: [] }] };
    expect(translateValues([row] as never, translations.buffs)[0]).toMatchObject({ label: "Moonlight", from: [{ label: "Moonlight" }] });
  });
});
