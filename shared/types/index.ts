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
  name_jp_furigana?: KanjiReading[];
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
export interface ServantFilterState {
  name: string;
  class: string | null;
  rarity: number | null;
  level: string;
  bond_level: string;
  all_traits: Trait[];
  servant_traits: Trait[];
  skill_traits: Trait[];
  np_traits: Trait[];
}



export interface Trait {
  id: number;
  name_en: string;
  name_jp?: string;
  name_jp_furigana?: KanjiReading[];
  description_en?: string;
  description_jp?: string;
  description_jp_furigana?: KanjiReading[];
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
  name_jp_furigana?: KanjiReading[];
  description_en?: string;
  description_jp?: string;
  description_jp_furigana?: KanjiReading[];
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
  name_jp_furigana?: KanjiReading[];
  description_en?: string;
  description_jp?: string;
  description_jp_furigana?: KanjiReading[];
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
  name_jp_furigana?: KanjiReading[];
  description_en?: string;
  description_jp?: string;
  description_jp_furigana?: KanjiReading[];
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
  name_jp_furigana?: KanjiReading[];
  description_en?: string;
  description_jp?: string;
  description_jp_furigana?: KanjiReading[];
  level: number;
  upgrade: number;
  icon_url?: string;
  created_at?: string;
  traits?: Trait[];
}


export interface KanjiReading {
  kanji: string,
  reading: string,
}
