import React from 'react';
import { Trait, ServantFilterState } from '@shared/types';
import TraitSelect from '../../ui/TraitSelect';

interface ServantsTableFiltersProps {
  filters: ServantFilterState;
  setTrait: (field: keyof ServantFilterState, trait: Trait) => void;
  removeTrait: (field: keyof ServantFilterState, traitId: number) => void;
}


const ServantsTableFilters: React.FC<ServantsTableFiltersProps> = ({
  filters,
  setTrait,
  removeTrait
}) => {
  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg p-4 flex flex-col md:flex-row gap-3">
        <div className="flex-1 min-w-[200px]">
          <div className="text-xs text-gold font-bold mb-1">Servant Traits</div>
          <TraitSelect
            junction="servant"
            selectedTraits={filters.servant_traits}
            traitSelect={(trait) => setTrait('servant_traits', trait)}
            traitRemove={(traitId: number) => removeTrait('servant_traits', traitId)}
            placeholder="Servant traits..."
          />
        </div>
        <div className="flex-1 min-w-[200px]">
          <div className="text-xs text-gold font-bold mb-1">Skill Traits</div>
          <TraitSelect
            junction="skill"
            selectedTraits={filters.skill_traits}
            traitSelect={(trait) => setTrait('skill_traits', trait)}
            traitRemove={(traitId: number) => removeTrait('skill_traits', traitId)}
            placeholder="Skill traits..."
          />
        </div>
        <div className="flex-1 min-w-[200px]">
          <div className="text-xs text-gold font-bold mb-1">Noble Phantasm Traits</div>
          <TraitSelect
            junction="noble_phantasm"
            selectedTraits={filters.np_traits}
            traitSelect={(trait) => setTrait('np_traits', trait)}
            traitRemove={(traitId: number) => removeTrait('np_traits', traitId)}
            placeholder="NP traits..."
          />
        </div>
        <div className="flex-1 min-w-[200px]">
          <div className="text-xs text-gold font-bold mb-1">Anywhere Traits</div>
          <TraitSelect
            junction="all_traits"
            selectedTraits={filters.all_traits}
            traitSelect={(trait) => setTrait('all_traits', trait)}
            traitRemove={(traitId: number) => removeTrait('all_traits', traitId)}
            placeholder="Match in any..."
          />
        </div>
      </div>
  )
}

export default ServantsTableFilters;