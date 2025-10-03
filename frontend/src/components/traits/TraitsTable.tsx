import React, { useState, useMemo } from 'react';
import { Trait } from '@shared/types';
import { TrashIcon, ChevronUpIcon, ChevronDownIcon, CheckIcon, XMarkIcon, PlusIcon } from '@heroicons/react/24/outline';
import { useLocale } from '../../context/LocaleContext';
import { TraitType, TraitTarget, TRAIT_TYPE_LIST, TRAIT_TARGET_LIST } from '@shared/constants/traits';
import CustomSelect, { SelectOption } from '../../ui/CustomSelect';
import TraitBox from '../../ui/TraitBox';
import KanjiReadingFields from '../utils/KanjiReadingFields';

interface TraitsTableProps {
  traits: Trait[];
  createTrait: (trait: Partial<Trait>) => Promise<void>;
  updateTrait: (id: number, trait: Partial<Trait>) => Promise<void>;
  deleteTrait: (id: number) => Promise<void>;
}

type SortField = 'name_en' | 'type' | 'target' | 'created_at';
type SortDirection = 'asc' | 'desc' | null;

interface SortState {
  field: SortField | null;
  direction: SortDirection;
}

interface FilterState {
  name: string;
  type: string | null;
  target: string | null;
}

interface EditingState {
  id: number | null;
  field: string | null;
  value: any;
}

const TraitsTable: React.FC<TraitsTableProps> = ({ traits, createTrait, updateTrait, deleteTrait }) => {
  const { locale } = useLocale();
  // Sorting state
  const [sortState, setSortState] = useState<SortState>({ field: null, direction: null });

  // Filtering state
  const [filters, setFilters] = useState<FilterState>({
    name: '',
    type: '',
    target: ''
  });

  // Editing state
  const [editingState, setEditingState] = useState<EditingState>({ id: null, field: null, value: null });
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newTrait, setNewTrait] = useState<Partial<Trait>>({
    name_en: '',
    name_jp: '',
    description_en: '',
    description_jp: '',
    type: TraitType.NEUTRAL,
    target: TraitTarget.SELF
  });

  const traitTypeOptions: SelectOption[] = [
    {
      key: "",
      name: "All Types"
    },
    ...TRAIT_TYPE_LIST.map(type => ({
      key: type.key,
      name: type.name
    }))
  ];

  const traitTargetOptions: SelectOption[] = [
    {
      key: "",
      name: "All Targets"
    },
    ...TRAIT_TARGET_LIST.map(target => ({
      key: target.key,
      name: target.name
    }))
  ];

  const confirmTraitDelete = (trait: Trait) => {
    if (window.confirm(`Are you sure you want to delete ${trait.name_en}?`)) {
      deleteTrait(trait.id);
    }
  };

  // Handle sorting
  const handleSort = (field: SortField) => {
    setSortState(prev => {
      if (prev.field === field) {
        // Cycle through: asc -> desc -> null
        if (prev.direction === 'asc') return { field, direction: 'desc' };
        if (prev.direction === 'desc') return { field: null, direction: null };
        return { field, direction: 'asc' };
      }
      return { field, direction: 'asc' };
    });
  };

  // Handle filter changes
  const handleFilterChange = (field: keyof FilterState, value: string | null) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  // Handle inline editing
  const handleEditStart = (id: number, field: string, currentValue: any) => {
    setEditingState({ id, field, value: currentValue });
  };

  const handleEditSave = async () => {
    if (editingState.id && editingState.field) {
      const updateData: Partial<Trait> = {};
      updateData[editingState.field as keyof Trait] = editingState.value;
      await updateTrait(editingState.id, updateData);
      setEditingState({ id: null, field: null, value: null });
    }
  };

  const handleEditCancel = () => {
    setEditingState({ id: null, field: null, value: null });
  };

  // Handle new trait creation
  const handleCreateTrait = async () => {
    if (newTrait.name_en?.trim()) {
      await createTrait(newTrait);
      setNewTrait({
        name_en: '',
        type: TraitType.NEUTRAL,
        target: TraitTarget.SELF
      });
      setIsAddingNew(false);
    }
  };

  const handleCancelCreate = () => {
    setNewTrait({
      name_en: '',
      name_jp: '',
      description_en: '',
      description_jp: '',
      type: TraitType.NEUTRAL,
      target: TraitTarget.SELF
    });
    setIsAddingNew(false);
  };

  // Get sort icon
  const getSortIcon = (field: SortField) => {
    if (sortState.field !== field) {
      return <ChevronUpIcon className="w-4 h-4 text-gray-500 opacity-50" />;
    }
    if (sortState.direction === 'asc') {
      return <ChevronUpIcon className="w-4 h-4 text-gold" />;
    }
    if (sortState.direction === 'desc') {
      return <ChevronDownIcon className="w-4 h-4 text-gold" />;
    }
    return <ChevronUpIcon className="w-4 h-4 text-gray-500 opacity-50" />;
  };

  // Render editable field
  const renderEditableField = (trait: Trait, field: string, value: any, type: 'text' | 'select' | 'textarea', options?: SelectOption[]) => {
    const isEditing = editingState.id === trait.id && editingState.field === field;

    if (isEditing) {
      return (
        <div className="flex items-center gap-2">
          {type === 'text' && (
            <input
              type="text"
              value={editingState.value}
              onChange={(e) => setEditingState(prev => ({ ...prev, value: e.target.value }))}
              className="w-full px-2 py-1 text-sm bg-gray-700 border border-gray-500 rounded text-white focus:outline-none focus:ring-1 focus:ring-gold"
              autoFocus
            />
          )}
          {type === 'textarea' && (
            <textarea
              value={editingState.value}
              onChange={(e) => setEditingState(prev => ({ ...prev, value: e.target.value }))}
              className="w-full px-2 py-1 text-sm bg-gray-700 border border-gray-500 rounded text-white focus:outline-none focus:ring-1 focus:ring-gold"
              rows={2}
              autoFocus
            />
          )}
          {type === 'select' && options && (
            <CustomSelect
              value={editingState.value}
              onChange={(val) => setEditingState(prev => ({ ...prev, value: val }))}
              options={options}
              placeholder="Select..."
            />
          )}
          <button
            onClick={handleEditSave}
            className="p-1 text-green-400 hover:text-green-300"
            title="Save"
          >
            <CheckIcon className="w-4 h-4" />
          </button>
          <button
            onClick={handleEditCancel}
            className="p-1 text-red-400 hover:text-red-300"
            title="Cancel"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        </div>
      );
    }

    return (
      <div
        className="cursor-pointer hover:bg-gray-700/50 px-2 py-1 rounded transition-colors"
        onClick={() => handleEditStart(trait.id, field, value)}
        title="Click to edit"
      >
        {type === 'select' && options ? (
          options.find(opt => opt.key === value)?.name || value
        ) : (
          value || <span className="text-gray-400 italic">Empty</span>
        )}
      </div>
    );
  };

  // Filter and sort traits
  const filteredAndSortedTraits = useMemo(() => {
    let filtered = traits.filter(trait => {
      // Name filter (searches both English and Japanese names)
      if (filters.name) {
        const searchTerm = filters.name.toLowerCase();
        const matchesEn = trait.name_en.toLowerCase().includes(searchTerm);
        const matchesJp = trait.name_jp?.toLowerCase().includes(searchTerm);
        const matchesDescEn = trait.description_en?.toLowerCase().includes(searchTerm);
        const matchesDescJp = trait.description_jp?.toLowerCase().includes(searchTerm);

        if (!matchesEn && !matchesJp && !matchesDescEn && !matchesDescJp) {
          return false;
        }
      }

      // Type filter
      if (filters.type && trait.type !== filters.type) {
        return false;
      }

      // Target filter
      if (filters.target && trait.target !== filters.target) {
        return false;
      }

      return true;
    });

    // Sort traits
    if (sortState.field && sortState.direction) {
      filtered.sort((a, b) => {
        let aValue: any, bValue: any;

        switch (sortState.field) {
          case 'name_en':
            aValue = a.name_en.toLowerCase();
            bValue = b.name_en.toLowerCase();
            break;
          case 'type':
            aValue = a.type;
            bValue = b.type;
            break;
          case 'target':
            aValue = a.target;
            bValue = b.target;
            break;
          case 'created_at':
            aValue = new Date(a.created_at).getTime();
            bValue = new Date(b.created_at).getTime();
            break;
          default:
            return 0;
        }

        if (aValue < bValue) return sortState.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortState.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return filtered;
  }, [traits, filters, sortState]);

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300">
      <table className="w-full border border-gray-700 rounded-lg">
        <thead className="bg-gray-700 sticky -top-0.5 z-50">
          {/* Header row with sortable columns */}
          <tr>
            <th className="px-4 py-3 text-left text-base font-medium text-gray-300 tracking-wider">
              <button
                onClick={() => handleSort('name_en')}
                className="flex items-center uppercase gap-1 hover:text-gold transition-colors"
              >
                Name (EN)
                {getSortIcon('name_en')}
              </button>
            </th>
            <th className="px-4 py-3 text-left text-base font-medium text-gray-300 tracking-wider">
              Name (JP)
            </th>
            <th className="px-4 py-3 text-left text-base font-medium text-gray-300 tracking-wider">
              Name (JP) Furigana
            </th>
            <th className="px-4 py-3 text-left text-base font-medium text-gray-300 tracking-wider">
              <button
                onClick={() => handleSort('type')}
                className="flex items-center uppercase gap-1 hover:text-gold transition-colors"
              >
                Type
                {getSortIcon('type')}
              </button>
            </th>
            <th className="px-4 py-3 text-left text-base font-medium text-gray-300 tracking-wider">
              <button
                onClick={() => handleSort('target')}
                className="flex items-center uppercase gap-1 hover:text-gold transition-colors"
              >
                Target
                {getSortIcon('target')}
              </button>
            </th>
            <th className="px-4 py-3 text-left text-base font-medium text-gray-300 tracking-wider">
              Description (EN)
            </th>
            <th className="px-4 py-3 text-left text-base font-medium text-gray-300 tracking-wider">
              Description (JP)
            </th>
            <th className="px-4 py-3 text-left text-base font-medium text-gray-300 tracking-wider">
              Description (JP) Furigana
            </th>
            <th className="px-4 py-3 text-center text-base font-medium text-gray-300 tracking-wider">
              Preview
            </th>
            <th className="px-4 py-3 text-left text-base font-medium text-gray-300 uppercase tracking-wider">
              Actions
            </th>
          </tr>

          {/* Filter row */}
          <tr className="bg-gray-600">
            <th className="px-2 py-2">
              <input
                type="text"
                placeholder="Search all fields..."
                value={filters.name}
                onChange={(e) => handleFilterChange('name', e.target.value)}
                className="w-full h-12 px-2 py-1 text-sm bg-gray-700 border border-gray-500 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gold"
              />
            </th>
            <th className="px-2 py-2">
              {/* Empty cell for Name JP column */}
            </th>
            <th className="px-2 py-2">
              <CustomSelect
                value={filters.type}
                onChange={(val) => handleFilterChange('type', val)}
                options={traitTypeOptions}
                placeholder="Select a type"
              />
            </th>
            <th className="px-2 py-2">
              <CustomSelect
                value={filters.target}
                onChange={(val) => handleFilterChange('target', val)}
                options={traitTargetOptions}
                placeholder="Select a target"
              />
            </th>
            <th className="px-2 py-2">
              {/* Empty cell for Description EN column */}
            </th>
            <th className="px-2 py-2">
              {/* Empty cell for Description JP column */}
            </th>
            <th className="px-2 py-2">
              {/* Empty cell for Preview column */}
            </th>
            <th className="px-2 py-2">
              <button
                onClick={() => setIsAddingNew(true)}
                className="w-full h-12 px-4 py-2 bg-gold text-black font-semibold rounded hover:bg-amber-400 transition-colors flex items-center justify-center gap-2"
              >
                <PlusIcon className="w-4 h-4" />
                Add Trait
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {/* New trait row */}
          {isAddingNew && (
            <tr className="border-b border-gray-700 bg-gray-800/50">
              <td className="px-4 py-3">
                <input
                  type="text"
                  placeholder="Trait name (EN)"
                  value={newTrait.name_en}
                  onChange={(e) => setNewTrait(prev => ({ ...prev, name_en: e.target.value }))}
                  className="w-full px-2 py-1 text-sm bg-gray-700 border border-gray-500 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gold"
                />
              </td>
              <td className="px-4 py-3">
                <input
                  type="text"
                  placeholder="Trait name (JP)"
                  value={newTrait.name_jp || ''}
                  onChange={(e) => setNewTrait(prev => ({ ...prev, name_jp: e.target.value }))}
                  className="w-full px-2 py-1 text-sm bg-gray-700 border border-gray-500 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gold"
                />
              </td>
              <td className="px-4 py-3">
                <CustomSelect
                  value={newTrait.type}
                  onChange={(val) => setNewTrait(prev => ({ ...prev, type: val as TraitType }))}
                  options={TRAIT_TYPE_LIST.map(type => ({ key: type.key, name: type.name }))}
                  placeholder="Select type"
                />
              </td>
              <td className="px-4 py-3">
                <CustomSelect
                  value={newTrait.target}
                  onChange={(val) => setNewTrait(prev => ({ ...prev, target: val as TraitTarget }))}
                  options={TRAIT_TARGET_LIST.map(target => ({ key: target.key, name: target.name }))}
                  placeholder="Select target"
                />
              </td>
              <td className="px-4 py-3">
                <textarea
                  placeholder="Description (EN)"
                  value={newTrait.description_en || ''}
                  onChange={(e) => setNewTrait(prev => ({ ...prev, description_en: e.target.value }))}
                  className="w-full px-2 py-1 text-sm bg-gray-700 border border-gray-500 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gold"
                  rows={2}
                />
              </td>
              <td className="px-4 py-3">
                <textarea
                  placeholder="Description (JP)"
                  value={newTrait.description_jp || ''}
                  onChange={(e) => setNewTrait(prev => ({ ...prev, description_jp: e.target.value }))}
                  className="w-full px-2 py-1 text-sm bg-gray-700 border border-gray-500 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gold"
                  rows={2}
                />
              </td>
              <td className="px-4 py-3 text-center">
                <TraitBox
                  trait={{
                    id: 0,
                    name_en: newTrait.name_en || 'New Trait',
                    name_jp: newTrait.name_jp,
                    type: newTrait.type || TraitType.NEUTRAL,
                    target: newTrait.target || TraitTarget.SELF,
                    created_at: new Date().toISOString()
                  }}
                  locale={locale}
                />
              </td>
              <td className="px-4 py-3">
                <div className="flex space-x-2">
                  <button
                    onClick={handleCreateTrait}
                    className="p-2 text-green-400 hover:text-green-300 hover:bg-green-900/20 rounded transition-colors"
                    title="Create trait"
                  >
                    <CheckIcon className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleCancelCreate}
                    className="p-2 text-red-400 hover:text-red-300 hover:bg-red-900/20 rounded transition-colors"
                    title="Cancel"
                  >
                    <XMarkIcon className="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          )}

          {filteredAndSortedTraits.map((trait) => (
            <tr key={trait.id} className="border-b border-gray-800 hover:bg-gray-800/30">
              {/* Name EN Column */}
              <td className="px-4 py-3">
                {renderEditableField(trait, 'name_en', trait.name_en, 'text')}
              </td>

              {/* Name JP Column */}
              <td className="px-4 py-3">
                {renderEditableField(trait, 'name_jp', trait.name_jp, 'text')}
              </td>

              {/* Name JP Furigana Column */}
              <td className="px-4 py-3">
                <KanjiReadingFields
                  readings={trait.name_jp_furigana || []}
                  onChange={(updated) => handleEditStart(trait.id, "name_jp_furigana", updated)}
                />
              </td>

              {/* Type Column */}
              <td className="px-4 py-3">
                {renderEditableField(trait, 'type', trait.type, 'select', TRAIT_TYPE_LIST.map(type => ({ key: type.key, name: type.name })))}
              </td>

              {/* Target Column */}
              <td className="px-4 py-3">
                {renderEditableField(trait, 'target', trait.target, 'select', TRAIT_TARGET_LIST.map(target => ({ key: target.key, name: target.name })))}
              </td>

              {/* Description EN Column */}
              <td className="px-4 py-3">
                {renderEditableField(trait, 'description_en', trait.description_en, 'textarea')}
              </td>

              {/* Description JP Column */}
              <td className="px-4 py-3">
                {renderEditableField(trait, 'description_jp', trait.description_jp, 'textarea')}
              </td>

              {/* Description JP Furigana Column */}
              <td className="px-4 py-3">
                <KanjiReadingFields
                  readings={trait.name_jp_furigana || []}
                  onChange={(updated) => handleEditStart(trait.id, "name_jp_furigana", updated)}
                />
              </td>

              {/* Preview Column */}
              <td className="px-4 py-3 text-center">
                <TraitBox
                  trait={trait}
                  locale={locale}
                />
              </td>

              {/* Actions Column */}
              <td className="px-4 py-3">
                <div className="flex space-x-2">
                  <button
                    onClick={() => confirmTraitDelete(trait)}
                    className="p-2 text-red-400 hover:text-red-300 hover:bg-red-900/20 rounded transition-colors"
                    title="Delete trait"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default TraitsTable;
