import { ServantClass } from "@shared/constants/classes";
import { TraitType, TraitTarget } from "@shared/constants/traits";

export interface APIResponse<T = any> {
  message?: string;
  error?: string;
  success: boolean;
  data: T;
}

export interface Servant {
  id: number;
  external_id: number;
  name_en: string;
  name_jp?: string;
  class: ServantClass;
  is_grand: boolean;
  rarity: number;
  bond_level: number;
  bond_exp: number;
  level: number;
  icon_url?: string;
  portrait_url?: string;
  created_at: string;
  skills?: Skill[];
  append_skills?: AppendSkill[];
  noble_phantasms?: NoblePhantasm[];
  traits?: Trait[];
  bond_craft_essence: CraftEssence;
}

export interface ServantResponse extends APIResponse {
  data: Servant;
}

export interface Bond20Condition {
  key: string;
  name: string;
  icon_url: string;
  conditions: Record<string, string[]>;
  operators: Record<string, 'AND' | 'OR'>;
}

export interface BondFilterResult {
  [key: string]: boolean | number;
  total_true: number,
}

export interface ServantWithBondFilter extends Servant {
  bond_check: BondFilterResult;
}

export interface ServantFilterState {
  name?: string;
  class: string[];
  rarity: number[];
  level_from?: number | string;
  level_to?: number | string;
  bond_level?: number | string;
  bond_exp_full?: boolean;
  all_traits: Trait[];
  servant_traits: Trait[];
  skill_traits: Trait[];
  np_traits: Trait[];
  limit: number;
}

export interface ServantFilterRequest {
  name?: string;
  class: string[];
  rarity: number[];
  level_from?: number;
  level_to?: number;
  bond_level?: number;
  bond_exp_full?: boolean;
  all_traits: number[];
  servant_traits: number[];
  skill_traits: number[];
  np_traits: number[];
  limit: number;
  page?: number;
}

export interface PaginationMetadata {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface PaginatedData<T = any> {
  data: T;
  pagination: PaginationMetadata;
}

export interface Trait {
  id: number;
  name_en: string;
  name_jp?: string;
  description_en?: string;
  description_jp?: string;
  type: TraitType;
  target: TraitTarget;
  applies_to?: string;
  usage_count?: number;
  created_at: string;
}


export interface CraftEssence {
  id: number;
  external_id: string;
  name_en: string;
  name_jp?: string;
  description_en?: string;
  description_jp?: string;
  rarity: number;
  level: number;
  icon_url?: string;
  portrait_url?: string;
  created_at: string;
  traits?: Trait[];
}
export interface CraftEssenceFilters {
  rarity?: number;
  min_level?: number;
  max_level?: number;
  search?: string;
  traits?: string[];
}



export interface Skill {
  id?: number;
  servant_id?: number;
  name_en: string;
  name_jp?: string;
  description_en?: string;
  description_jp?: string;
  position: number;
  cooldown: number;
  level: number;
  upgrade: number;
  icon_url?: string;
  created_at?: string;
  traits?: Trait[];
}
export interface AppendSkill {
  id?: number;
  name_en: string;
  name_jp?: string;
  description_en?: string;
  description_jp?: string;
  position: number;
  level?: number;
  icon_url?: string;
  created_at?: string;
}



export interface NoblePhantasm {
  id?: number;
  servant_id?: number;
  name_en: string;
  name_jp?: string;
  description_en?: string;
  description_jp?: string;
  level: number;
  upgrade: number;
  icon_url?: string;
  created_at?: string;
  traits?: Trait[];
}

export type DictEntries = Array<[string, { reading: string; meaning?: string }]>;

export interface KanjiReading {
  kanji: string,
  reading: string,
}
