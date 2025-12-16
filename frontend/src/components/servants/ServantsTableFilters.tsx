import React, { useCallback, useMemo, useState } from 'react';
import { Trait, ServantFilterState, ServantFilterRequest, ServantWithBondFilter } from '@shared/types';
import { ServantAPI } from '../../services/api';
import TraitSelect from '../../ui/TraitSelect';
import CustomSelect from '../../ui/CustomSelect';
import { SERVANT_CLASS_LIST } from '@shared/constants/classes';
import { FunnelIcon, XCircleIcon } from '@heroicons/react/24/outline';
import BondCheckModal from './BondCheckModal';
import { LocalizedName } from '../../utils/localeUtils';
import { useLocale } from '../../context/LocaleContext';

interface ServantsTableFiltersProps {
  filters: ServantFilterState;
  setFilters: React.Dispatch<React.SetStateAction<ServantFilterState>>;
  clearFilterState: ServantFilterState;
  isLoading: boolean;
  loadServants: (filters?: ServantFilterState) => void;
}

const ServantsTableFilters: React.FC<ServantsTableFiltersProps> = ({
  filters,
  setFilters,
  clearFilterState,
  isLoading,
  loadServants
}) => {
  const { locale } = useLocale();

  const [localFilters, setLocalFilters] = useState<ServantFilterState>(filters);
  const [bondCheckModalOpen, setBondCheckModalOpen] = useState(false);
  const [bondCheckServants, setBondCheckServants] = useState<ServantWithBondFilter[]>([]);
  const [bondCheckLoading, setBondCheckLoading] = useState(false);

  const servantClassOptions = useMemo(() =>
    SERVANT_CLASS_LIST.map(cls => ({
      key: cls.key,
      name: cls.name,
      icon: cls.icon
    })),
    []);

  const servantRarityOptions = useMemo(() =>
    [5, 4, 3, 2, 1].map(r => ({
      key: r,
      name: `${r} ${'★'.repeat(r)}`
    })),
    []);

  const handleFilterChange = useCallback(<K extends keyof ServantFilterState>(
    field: K,
    value: ServantFilterState[K]
  ) => {
    setLocalFilters(prev => {
      if (prev[field] === value) return prev;
      return {
        ...prev,
        [field]: value
      };
    });
  }, []);

  const handleFilterTraitSelect = useCallback((field: keyof ServantFilterState, trait: Trait) => {
    setLocalFilters(prev => {
      const currentTraits = prev[field] as Trait[];
      if (currentTraits.some(t => t.id === trait.id)) return prev;

      return {
        ...prev,
        [field]: [...currentTraits, trait]
      };
    });
  }, []);

  const handleFilterTraitRemove = useCallback((field: keyof ServantFilterState, traitId: number) => {
    setLocalFilters(prev => ({
      ...prev,
      [field]: (prev[field] as Trait[]).filter(t => t.id !== traitId)
    }));
  }, []);

  const handleFilter = useCallback(() => {
    setFilters(localFilters);
    loadServants(localFilters);
  }, [loadServants, setFilters, localFilters]);

  const handleClearFilters = useCallback(() => {
    setLocalFilters(clearFilterState);
    loadServants(clearFilterState);
  }, [loadServants]);

  const handleBondCheck = useCallback(async () => {
    try {
      setBondCheckLoading(true);
      setBondCheckModalOpen(true);

      const transformedFilters = {
        ...localFilters,
        all_traits: (localFilters.all_traits || []).map(trait => trait?.id).filter(id => id !== undefined),
        servant_traits: (localFilters.servant_traits || []).map(trait => trait?.id).filter(id => id !== undefined),
        skill_traits: (localFilters.skill_traits || []).map(trait => trait?.id).filter(id => id !== undefined),
        np_traits: (localFilters.np_traits || []).map(trait => trait?.id).filter(id => id !== undefined)
      } as ServantFilterRequest;

      const response = await ServantAPI.getServantsBondFilter(transformedFilters);
      setBondCheckServants(response.data.data);
    } catch (error) {
      console.error('Error checking bond conditions:', error);
    } finally {
      setBondCheckLoading(false);
    }
  }, [localFilters]);

  return (
    <div className="space-y-4">
      <div className='bg-gray-900 border border-gray-700 rounded-md p-0.5'>
        <div className="w-full mb-1 bg-gray-800 border border-gray-700 rounded-lg flex flex-col md:flex-row p-4 gap-3">
          <div className="w-full md:w-1/4">
            <div className="text-xs text-gold font-bold mb-1">Servant Traits</div>
            <TraitSelect
              junction="servant"
              selectedTraits={localFilters.servant_traits}
              traitSelect={(trait) => handleFilterTraitSelect('servant_traits', trait)}
              traitRemove={(traitId: number) => handleFilterTraitRemove('servant_traits', traitId)}
              placeholder="Servant traits..."
            />
          </div>
          <div className="w-full md:w-1/4">
            <div className="text-xs text-gold font-bold mb-1">Skill Traits</div>
            <TraitSelect
              junction="skill"
              selectedTraits={localFilters.skill_traits}
              traitSelect={(trait) => handleFilterTraitSelect('skill_traits', trait)}
              traitRemove={(traitId: number) => handleFilterTraitRemove('skill_traits', traitId)}
              placeholder="Skill traits..."
            />
          </div>
          <div className="w-full md:w-1/4">
            <div className="text-xs text-gold font-bold mb-1">Noble Phantasm Traits</div>
            <TraitSelect
              junction="noble_phantasm"
              selectedTraits={localFilters.np_traits}
              traitSelect={(trait) => handleFilterTraitSelect('np_traits', trait)}
              traitRemove={(traitId: number) => handleFilterTraitRemove('np_traits', traitId)}
              placeholder="NP traits..."
            />
          </div>
          <div className="w-full md:w-1/4">
            <div className="text-xs text-gold font-bold mb-1">Anywhere Traits</div>
            <TraitSelect
              junction="all_traits"
              selectedTraits={localFilters.all_traits}
              traitSelect={(trait) => handleFilterTraitSelect('all_traits', trait)}
              traitRemove={(traitId: number) => handleFilterTraitRemove('all_traits', traitId)}
              placeholder="Match in any..."
            />
          </div>
        </div>

        <div className="w-full bg-gray-800 border border-gray-700 rounded-lg flex flex-col md:flex-row p-4 gap-3">
          <div className="p-1 w-full md:w-3/16">
            <div className="text-xs text-gold font-bold mb-1">Name</div>
            <input
              className="px-3 py-3 w-full rounded-lg bg-gray-700 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-gold"
              value={localFilters.name}
              onChange={(e) => handleFilterChange('name', e.target.value)}
              placeholder="Select a name"
            />
          </div>
          <div className="p-1 w-full md:w-1/4">
            <div className="text-xs text-gold font-bold mb-1">Class</div>
            <CustomSelect
              multiple
              className='text-base'
              value={localFilters.class}
              onChange={(val) => handleFilterChange('class', val as string[])}
              options={servantClassOptions}
              placeholder="Select a class"
            />
          </div>
          <div className="p-1 w-full md:w-1/4">
            <div className="text-xs text-gold font-bold mb-1">Rarity</div>
            <CustomSelect<number>
              multiple
              value={localFilters.rarity}
              onChange={(val) => handleFilterChange('rarity', val as number[])}
              options={servantRarityOptions}
              placeholder="Select rarity"
            />
          </div>
          <div className="p-1 w-full md:w-1/16">
            <div className="text-xs text-gold font-bold mb-1">Bond Level</div>
            <input
              className="px-3 py-3 w-full rounded-lg bg-gray-700 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-gold"
              type="number"
              value={localFilters.bond_level}
              min="1"
              max="15"
              onChange={(e) => handleFilterChange('bond_level', parseInt(e.target.value, 10) || '')}
            />
          </div>
          <div className="p-1 w-full md:w-1/16">
            <div className="text-xs text-gold font-bold mb-1">Bond Full</div>
            <div className="flex justify-center items-center min-h-12">
              <input
                className="w-5 h-5 rounded-lg bg-gray-700 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-gold accent-gold"
                type="checkbox"
                checked={localFilters.bond_exp_full}
                onChange={(e) => handleFilterChange('bond_exp_full', e.target.checked)}
              />
            </div>
          </div>
          <div className="p-1 w-full md:w-1/16">
            <div className="text-xs text-gold font-bold mb-1">Level From</div>
            <input
              className="px-3 py-3 w-full rounded-lg bg-gray-700 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-gold"
              type="number"
              value={localFilters.level_from}
              min="1"
              max="120"
              onChange={(e) => handleFilterChange('level_from', parseInt(e.target.value, 10) || '')}
            />
          </div>
          <div className="p-1 w-full md:w-1/16">
            <div className="text-xs text-gold font-bold mb-1">Level To</div>
            <input
              className="px-3 py-3 w-full rounded-lg bg-gray-700 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-gold"
              type="number"
              value={localFilters.level_to}
              min="1"
              max="120"
              onChange={(e) => handleFilterChange('level_to', parseInt(e.target.value, 10) || '')}
            />
          </div>
          <div className="p-1 w-full md:w-1/16">
            <div className="text-xs text-gold font-bold mb-1">Limit</div>
            <input
              className="px-3 py-3 w-full rounded-lg bg-gray-700 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-gold"
              type="number"
              value={localFilters.limit}
              onChange={(e) => handleFilterChange('limit', parseInt(e.target.value, 10) || 50)}
              min="1"
            />
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2">
        <button
          className="mt-4 sm:mt-0 px-3 py-3 flex items-center bg-gold text-gray-900 font-semibold rounded-lg hover:bg-yellow-500 disabled:bg-yellow-600 transition-colors duration-200 cursor-pointer disabled:cursor-not-allowed"
          onClick={handleFilter}
          disabled={isLoading}
        >
          <FunnelIcon className="h-5 w-5 mr-1" />
          <LocalizedName
            text_en="Filter"
            text_jp="フィルター"
            locale={locale}
          />
        </button>
        <button
          className="mt-4 sm:mt-0 px-3 py-3 flex items-center bg-gold text-gray-900 font-semibold rounded-lg hover:bg-yellow-500 disabled:bg-yellow-600 transition-colors duration-200 cursor-pointer"
          onClick={handleClearFilters}
        >
          <XCircleIcon className="h-5 w-5 mr-1" />
          <LocalizedName
            text_en="Clear Filter"
            text_jp="フィルターをクリア"
            locale={locale}
          />
        </button>
        <button
          className="
            mt-4 sm:mt-0 px-3 py-3 flex items-center
            font-semibold rounded-lg hover:opacity-90
            [text-shadow:2px_2px_4px_rgba(0,0,0,0.8),-2px_-2px_4px_rgba(0,0,0,0.8),2px_-2px_4px_rgba(0,0,0,0.8),-2px_2px_4px_rgba(0,0,0,0.8)]
            bg-conic-[red,fuchsia_20%,blue_30%,cyan_50%,lawngreen_75%,yellow_80%,orange_90%,red]
            cursor-pointer disabled:cursor-not-allowed
          "
          onClick={handleBondCheck}
          disabled={isLoading || bondCheckLoading}
        >
          <LocalizedName
            text_en="Bond 20% App"
            text_jp="絆20%礼装該当"
            locale={locale}
          />
        </button>
      </div>

      <BondCheckModal
        isOpen={bondCheckModalOpen}
        onClose={() => setBondCheckModalOpen(false)}
        servants={bondCheckServants}
        loading={bondCheckLoading}
      />
    </div>
  );
};

export default ServantsTableFilters;