// The buffs in a party: what its members' skills (as they are once every rank-up is done), Noble
// Phantasms and passives give the party, each buff once, added up over its givers (partyBuffs).
// A buff for "one ally" is one a member could get; one only for some traits ("only Knights Of The
// Round") reaches the members with one of them.
import { npEntries, type ServantDetail } from "../api/servant";
import type { SkillValue } from "../api/skillValues";

/** Effects aimed at my side (other than the caster alone). */
const FOR_ALLIES = new Set(["party", "party incl. sub", "other allies", "one ally", "one other ally"]);
/** Of those, the ones for one member, picked when used. */
const FOR_ONE = new Set(["one ally", "one other ally"]);
/** And the ones that leave the giver out. */
const FOR_OTHERS = new Set(["other allies", "one other ally"]);

/** A buff as one skill, Noble Phantasm or passive gives it. */
export interface GivenBuff {
  /** The giver's slot (a friend's support may be the same servant as one of mine). */
  giver: number;
  /** The skill's or Noble Phantasm's name. */
  source: string;
  row: SkillValue;
}

/** A member, as far as its buffs go. */
export interface BuffMember {
  slot: number;
  /** Its trait names. */
  traits: string[];
  gives: GivenBuff[];
}

/** One buff, from everyone in the party who gives it to the same members. */
export interface PartyBuff {
  key: string;
  label: string;
  /** Who gets it: the whole party, some of it, or one member picked when it's used. */
  scope: "everyone" | "some" | "one";
  /** Slots of who gets it (for "one": who could). */
  receivers: number[];
  given: GivenBuff[];
  /** The amounts added up; null when there are none, or they don't add up (Guts). */
  total: Pick<SkillValue, "value" | "unit" | "max"> | null;
  /** The shortest and longest it lasts, of the ones that say; null: none does. */
  turns: [number, number] | null;
  /** Keeps the party alive rather than adding damage or NP. */
  defensive: boolean;
}

const name = (s: { name_en: string | null; name_jp: string }) => s.name_en ?? s.name_jp;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** What a servant gives its allies. */
export function buffsGiven(d: ServantDetail, slot: number): GivenBuff[] {
  const out: GivenBuff[] = [];
  const add = (source: string, rows: SkillValue[]) => {
    for (const row of rows) if (row.target && FOR_ALLIES.has(row.target) && !row.unknown) out.push({ giver: slot, source, row });
  };
  for (const active of d.active) {
    const skill = active.versions.at(-1);
    if (skill) add(name(skill), skill.effect_values);
  }
  const np = npEntries(d.noblePhantasms)[0]?.np;
  if (np) add(name(np), np.effect_values);
  for (const passive of d.passive) add(name(passive), passive.effect_values);
  return out;
}

const DEFENSIVE = /^(Restore HP|Max HP|HP |Minus Maximum HP|DEF Up|Invincible|Evade|Guts|Damage Cut|Remove effects|Target Focused|Anti-Enforcement DEF|Protectee|Plot Armor)|Immune|Resist/;
/** Several of these don't make a bigger one. */
const NOT_ADDED = new Set(["Guts"]);
/** The order in a list: what raises damage, then NP, then the rest by name. */
const ORDER = [
  "ATK Up", "Buster Up", "Arts Up", "Quick Up", "Extra Attack Up", "NP Strength Up", "Critical Strength Up",
  "NP", "NP Gain Up", "NP Gain Each Turn", "Overcharge Lv. Up", "Cooldowns",
];
const rank = (label: string) => { const i = ORDER.indexOf(label); return i < 0 ? ORDER.length : i; };

/** Amounts added up; a range's ends each on their own. Null without amounts. */
export function addAmounts(rows: SkillValue[]): PartyBuff["total"] {
  const amounts = rows.filter(r => r.value !== null && r.unit !== "none");
  if (!amounts.length) return null;
  const value = amounts.reduce((n, r) => n + r.value!, 0);
  const max = amounts.reduce((n, r) => n + (r.max ?? r.value!), 0);
  return { value, unit: amounts[0].unit, max: max === value ? null : max };
}

/** Every buff the members give the party, once each. */
export function partyBuffs(members: BuffMember[]): PartyBuff[] {
  const out = new Map<string, PartyBuff>();
  for (const g of members.flatMap(m => m.gives)) {
    const { row } = g;
    const only = row.only.map(norm);
    const receivers = members
      .filter(m => !(FOR_OTHERS.has(row.target ?? "") && m.slot === g.giver))
      .filter(m => !only.length || m.traits.some(t => only.includes(norm(t))))
      .map(m => m.slot);
    if (!receivers.length) continue;
    const scope = FOR_ONE.has(row.target ?? "") ? "one" : receivers.length === members.length ? "everyone" : "some";
    // By chance is a buff apart: it isn't there to be counted on. So is one against other targets.
    // For one ally, whether the giver may pick itself makes no difference here.
    const key = [row.label, row.unit, scope, scope === "one" ? only.join() : receivers.join(), row.chance ?? "", row.maxChance ?? "", row.against.join()].join("|");
    const had = out.get(key);
    if (had) {
      had.given.push(g);
      had.receivers = [...new Set([...had.receivers, ...receivers])].sort((a, b) => a - b);
    } else out.set(key, { key, label: row.label, scope, receivers, given: [g], total: null, turns: null, defensive: DEFENSIVE.test(row.label) });
  }
  const buffs = [...out.values()];
  for (const buff of buffs) {
    if (buff.given.length === 1 || !NOT_ADDED.has(buff.label)) buff.total = addAmounts(buff.given.map(g => g.row));
    const turns = buff.given.flatMap(g => g.row.turns ?? []);
    if (turns.length) buff.turns = [Math.min(...turns), Math.max(...turns)];
  }
  return buffs.sort((a, b) => rank(a.label) - rank(b.label) || a.label.localeCompare(b.label) || b.receivers.length - a.receivers.length);
}
