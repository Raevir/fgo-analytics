export const VALID_JUNCTIONS = ['servant', 'craft_essence', 'skill', 'noble_phantasm', 'all_traits'] as readonly string[]

export enum TraitType {
  BUFF = "BUFF",
  DEBUFF = "DEBUFF",
  NEUTRAL = "NEUTRAL",
  ATTRIBUTE = "ATTRIBUTE",
  ALIGNMENT = "ALIGNMENT"

}

export interface TraitTypeInfo {
  key: TraitType;
  name: string;
}

export const TRAIT_TYPES: Record<TraitType, TraitTypeInfo> = {
  [TraitType.BUFF]: {
    key: TraitType.BUFF,
    name: "Buff",
  },
  [TraitType.DEBUFF]: {
    key: TraitType.DEBUFF,
    name: "Debuff",
  },
  [TraitType.NEUTRAL]: {
    key: TraitType.NEUTRAL,
    name: "Neutral",
  },
  [TraitType.ALIGNMENT]: {
    key: TraitType.ALIGNMENT,
    name: "Alignment",
  },
  [TraitType.ATTRIBUTE]: {
    key: TraitType.ATTRIBUTE,
    name: "Attribute",
  },
};

export const TRAIT_TYPE_LIST: TraitTypeInfo[] = Object.values(TRAIT_TYPES);

export enum TraitTarget {
  SELF = "SELF",
  ALLY = "ALLY",
  ALLY_EXCEPT_SELF = "ALLY_EXCEPT_SELF",
  PARTY = "PARTY",
  PARTY_EXCEPT_SELF = "PARTY_EXCEPT_SELF",
  ENEMY = "ENEMY",
  ENEMIES = "ENEMIES",
  ALL = "ALL",
}

export interface TraitTargetInfo {
  key: TraitTarget;
  name: string;
}

export const TRAIT_TARGETS: Record<TraitTarget, TraitTargetInfo> = {
  [TraitTarget.SELF]: {
    key: TraitTarget.SELF,
    name: "Self",
  },
  [TraitTarget.ALLY]: {
    key: TraitTarget.ALLY,
    name: "Ally",
  },
  [TraitTarget.ALLY_EXCEPT_SELF]: {
    key: TraitTarget.ALLY_EXCEPT_SELF,
    name: "Ally (Except Self)",
  },
  [TraitTarget.PARTY]: {
    key: TraitTarget.PARTY,
    name: "Party",
  },
  [TraitTarget.PARTY_EXCEPT_SELF]: {
    key: TraitTarget.PARTY_EXCEPT_SELF,
    name: "Party (Except Self)",
  },
  [TraitTarget.ENEMY]: {
    key: TraitTarget.ENEMY,
    name: "Enemy",
  },
  [TraitTarget.ENEMIES]: {
    key: TraitTarget.ENEMIES,
    name: "Enemies",
  },
  [TraitTarget.ALL]: {
    key: TraitTarget.ALL,
    name: "All",
  },
};

export const TRAIT_TARGET_LIST: TraitTargetInfo[] = Object.values(TRAIT_TARGETS);
