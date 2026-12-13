// Synergies in a party: the buffs each member gives the others (from its skills, as they are once
// every rank-up is done, its Noble Phantasm and its passives), and what each member receives from
// them. A buff for "one ally" is one the member could get; one only for some traits ("only Knights
// Of The Round") counts for members with one of them.
import { npEntries, type ServantDetail } from "../api/servant";
import type { SkillValue } from "../api/skillValues";

/** Effects aimed at my side (other than the caster alone). */
const FOR_ALLIES = new Set(["party", "party incl. sub", "other allies", "one ally", "one other ally"]);
/** Of those, the ones that reach every member (the caster too, unless "other"). */
const FOR_ALL = new Set(["party", "party incl. sub", "other allies"]);

export interface GivenBuff {
  giver: number;
  /** The skill's or Noble Phantasm's name. */
  source: string;
  kind: "skill" | "np" | "passive";
  row: SkillValue;
}

export interface ReceivedBuff extends GivenBuff {
  /** For one ally: the member could get it, if it's the one picked. */
  chosen: boolean;
}

const name = (s: { name_en: string | null; name_jp: string }) => s.name_en ?? s.name_jp;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** What a servant gives its allies. */
export function buffsGiven(d: ServantDetail): GivenBuff[] {
  const out: GivenBuff[] = [];
  const add = (source: string, kind: GivenBuff["kind"], rows: SkillValue[]) => {
    for (const row of rows) if (row.target && FOR_ALLIES.has(row.target) && !row.unknown) out.push({ giver: d.id, source, kind, row });
  };
  for (const slot of d.active) {
    const skill = slot.versions.at(-1);
    if (skill) add(name(skill), "skill", skill.effect_values);
  }
  const np = npEntries(d.noblePhantasms)[0]?.np;
  if (np) add(name(np), "np", np.effect_values);
  for (const passive of d.passive) add(name(passive), "passive", passive.effect_values);
  return out;
}

/** What a member gets from the others' buffs. `traits`: its trait names. */
export function buffsReceived(memberId: number, traits: string[], given: GivenBuff[]): ReceivedBuff[] {
  const has = new Set(traits.map(norm));
  return given
    .filter(g => g.giver !== memberId)
    .filter(g => !g.row.only.length || g.row.only.some(t => has.has(norm(t))))
    .map(g => ({ ...g, chosen: !FOR_ALL.has(g.row.target ?? "") }));
}
