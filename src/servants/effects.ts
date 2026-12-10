// A servant's effects against traits, grouped for its sheet: per enemy trait, what works against it
// and where it comes from ("Dragon: Balmung, special attack; Dragon-Slayer, damage up, defence up").
import type { Effect, EffectKind, EffectSource } from "../api/effects";

/** In this order in a line: dealing more first, then protecting. */
export const KIND_LABEL: Record<EffectKind, string> = {
  np_special: "special attack",
  damage_up: "damage up",
  atk_up: "attack up",
  crit_up: "critical damage up",
  death_up: "instant death chance up",
  enemy_resist_down: "lowers the enemy's resistance",
  def_up: "defence up",
  immune: "immune",
  resist_up: "resistance up",
  removal_resist: "resists buff removal",
};

export const SOURCE_LABEL: Record<EffectSource, string> = {
  np: "Noble Phantasm",
  skill: "Skill",
  passive: "Passive",
  append: "Append",
  bond_ce: "Bond CE",
};

export interface EffectLine {
  source: EffectSource;
  /** The NP's, skill's or CE's name, as the caller finds it. */
  name: string;
  kinds: EffectKind[];
  forAllies: boolean;
}

export interface EffectGroup {
  traitId: number;
  trait: string;
  lines: EffectLine[];
}

const SOURCE_ORDER: EffectSource[] = ["np", "skill", "append", "passive", "bond_ce"];

/**
 * Groups effects by trait; within a trait, one line per source (an NP and its upgrade with the same
 * name count once), kinds in a fixed order. Traits with a special attack first, then by name.
 */
export function groupEffects(
  effects: (Effect & { trait: string })[],
  nameOf: (source: EffectSource, sourceId: number) => string,
): EffectGroup[] {
  const groups = new Map<number, EffectGroup>();
  for (const e of effects) {
    let group = groups.get(e.trait_id);
    if (!group) groups.set(e.trait_id, (group = { traitId: e.trait_id, trait: e.trait, lines: [] }));
    const name = nameOf(e.source, e.source_id);
    let line = group.lines.find(l => l.source === e.source && l.name === name);
    if (!line) group.lines.push((line = { source: e.source, name, kinds: [], forAllies: false }));
    if (!line.kinds.includes(e.kind)) line.kinds.push(e.kind);
    line.forAllies ||= e.for_allies;
  }
  const kindOrder = Object.keys(KIND_LABEL) as EffectKind[];
  for (const group of groups.values()) {
    for (const line of group.lines) line.kinds.sort((a, b) => kindOrder.indexOf(a) - kindOrder.indexOf(b));
    group.lines.sort((a, b) => SOURCE_ORDER.indexOf(a.source) - SOURCE_ORDER.indexOf(b.source) || a.name.localeCompare(b.name));
  }
  const special = (g: EffectGroup) => g.lines.some(l => l.kinds.includes("np_special"));
  return [...groups.values()].sort((a, b) => Number(special(b)) - Number(special(a)) || a.trait.localeCompare(b.trait));
}
