import { Bond20Condition } from "@shared/types";

export const BOND_20_CONDITIONS: Bond20Condition[] = [
  {
    key: 'animal_characteristics',
    name: 'From NFF with Love',
    icon_url: '/media/icons/ce/nff_love.webp',
    conditions: { traits: ['Animal Characteristics'] },
    operators: { traits: 'OR' }
  },
  {
    key: 'living_human',
    name: 'Chaldea Morning',
    icon_url: '/media/icons/ce/chaldea_morning.webp',
    conditions: { traits: ['Living Human'] },
    operators: { traits: 'OR' }
  },
  {
    key: 'lawful_good',
    name: 'Report Check',
    icon_url: '/media/icons/ce/report_check.webp',
    conditions: { traits: ['Lawful', 'Good'] },
    operators: { traits: 'AND' }
  },
  {
    key: 'costume_owning',
    name: 'A Stitch of Sincerity',
    icon_url: '/media/icons/ce/stitch_sincerity.webp',
    conditions: { traits: ['Costume-Owning'] },
    operators: { traits: 'OR' }
  },
  {
    key: 'female_lawful',
    name: 'For the Blessed Bride',
    icon_url: '/media/icons/ce/blessed_bride.webp',
    
    conditions: { traits: ['Female', 'Lawful'] },
    operators: { traits: 'AND' }
  },
  {
    key: 'star_or_evil',
    name: 'Alien God',
    icon_url: '/media/icons/ce/alien_god.webp',
    conditions: { traits: ['Star', 'Evil'] },
    operators: { traits: 'OR' }
  },
  {
    key: 'seven_knight_chaotic',
    name: 'The Chaldean',
    icon_url: '/media/icons/ce/the_chaldean.webp',
    conditions: {
      traits: ['Chaotic'],
      classes: ['SABER', 'ARCHER', 'LANCER', 'RIDER', 'CASTER', 'ASSASSIN', 'BERSERKER']
    },
    operators: {
      traits: 'OR',
      classes: 'OR'
    }
  }
];

export const BOND_20_CONDITION_KEYS = BOND_20_CONDITIONS.map(condition => condition.key);
