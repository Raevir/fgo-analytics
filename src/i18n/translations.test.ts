import { describe, expect, it } from "vitest";
import { PART_SEPARATOR } from "../api/skillValues";
import data from "../data/translations.json";
import { translated, translateValues, type Translations } from "./translations";

const t = data as Translations;
const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff]/;
const parts = (text: string) => Math.ceil(text.split(PART_SEPARATOR).length / 2);
/** Brackets with a duration or count, where the numbers go: "(3ターン)", "(1回)", "(3 turns)" (not 回復, recovery). */
const durations = (text: string) => (text.match(/[(（][^()（）]*[)）]/g) ?? []).filter(b => /ターン|\d回|turns?|times?/.test(b)).length;

describe("the machine translations (src/data/translations.json)", () => {
  const texts = [...Object.entries(t.skills), ...Object.entries(t.nps).map(([id, e]) => [`np/${id}`, e] as const)];

  it("keep each text's parts, so its numbers go in as in the Japanese", () => {
    const off = texts.filter(([, e]) => e.detail_jp && e.detail_en && parts(e.detail_jp) !== parts(e.detail_en)).map(([id]) => id);
    expect(off).toEqual([]);
  });

  it("keep the brackets with durations and counts", () => {
    const off = texts.filter(([, e]) => e.detail_jp && e.detail_en && durations(e.detail_jp) !== durations(e.detail_en)).map(([id]) => id);
    expect(off).toEqual([]);
  });

  it("are English, each with the Japanese it was made from", () => {
    const all = [...texts, ...Object.entries(t.servants), ...Object.entries(t.ces)];
    const bad = all.filter(([, e]) =>
      (e.name_en !== undefined && (!e.name_jp || JAPANESE.test(e.name_en))) ||
      (e.detail_en !== undefined && (!e.detail_jp || JAPANESE.test(e.detail_en))));
    expect(bad.map(([id]) => id)).toEqual([]);
    expect(Object.entries({ ...t.buffs, ...t.npTypes }).filter(([, en]) => JAPANESE.test(en))).toEqual([]);
  });

  it("keep a CE text's servant, which the sheet fills in", () => {
    const servants = (text: string): string[] => text.match(/\[servantName \d+\]/g) ?? [];
    const off = Object.entries(t.ces).filter(([, e]) => e.detail_jp && e.detail_en &&
      !servants(e.detail_jp).every(s => servants(e.detail_en!).includes(s)));
    expect(off.map(([id]) => id)).toEqual([]);
  });

  it("mark as guesses only what they translate", () => {
    const entries = [...Object.entries(t.skills), ...Object.entries(t.nps), ...Object.entries(t.servants), ...Object.entries(t.ces)];
    const off = entries.filter(([, e]) => e.guess?.some(field => !e[`${field}_en`]) || (e.note !== undefined && !e.guess?.length));
    expect(off.map(([id]) => id)).toEqual([]);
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
