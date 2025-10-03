import React, { useState, useEffect } from 'react';
import { ServantFilters as ServantFiltersType, Trait } from '@shared/types';
import { ServantAPI } from '../../services/api';
import { MagnifyingGlassIcon, FunnelIcon } from '@heroicons/react/24/outline';

interface ServantFiltersProps {
  filters: ServantFiltersType;
  onFiltersChange: (filters: ServantFiltersType) => void;
}

const ServantFilters: React.FC<ServantFiltersProps> = ({ filters, onFiltersChange }) => {
  const [classes, setClasses] = useState<string[]>([]);
  const [traits, setTraits] = useState<Trait[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    loadFilterOptions();
  }, []);

  const loadFilterOptions = async () => {
    try {
      const [classesData, traitsData] = await Promise.all([
        ServantAPI.getClasses(),
        ServantAPI.getTraits()
      ]);
      setClasses(classesData);
      setTraits(traitsData);
    } catch (error) {
      console.error('Error loading filter options:', error);
    }
  };

  const handleFilterChange = (key: keyof ServantFiltersType, value: any) => {
    const newFilters = { ...filters };
    
    if (value === '' || value === null || value === undefined) {
      delete newFilters[key];
    } else {
      newFilters[key] = value;
    }
    
    onFiltersChange(newFilters);
  };

  const clearFilters = () => {
    onFiltersChange({});
  };

  const hasActiveFilters = Object.keys(filters).length > 0;

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-white flex items-center">
          <FunnelIcon className="w-5 h-5 mr-2" />
          Filters
        </h3>
        <div className="flex items-center space-x-3">
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-sm text-gray-400 hover:text-white transition-colors"
            >
              Clear All
            </button>
          )}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-sm hover:text-yellow-400 transition-colors"
          >
            {isExpanded ? 'Hide' : 'Show'} Advanced
          </button>
        </div>
      </div>

      {/* Basic Filters */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        {/* Search */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Search
          </label>
          <div className="relative">
            <MagnifyingGlassIcon className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search servants..."
              value={filters.search || ''}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              className="px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent pl-10 w-full"
            />
          </div>
        </div>

        {/* Class Filter */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Class
          </label>
          <select
            value={filters.class || ''}
            onChange={(e) => handleFilterChange('class', e.target.value)}
            className="px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent w-full"
          >
            <option value="">All Classes</option>
            {classes.map((className) => (
              <option key={className} value={className}>
                {className}
              </option>
            ))}
          </select>
        </div>

        {/* Rarity Filter */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Rarity
          </label>
          <select
            value={filters.rarity || ''}
            onChange={(e) => handleFilterChange('rarity', e.target.value ? parseInt(e.target.value) : undefined)}
            className="px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent w-full"
          >
            <option value="">All Rarities</option>
            <option value="5">5★</option>
            <option value="4">4★</option>
            <option value="3">3★</option>
            <option value="2">2★</option>
            <option value="1">1★</option>
          </select>
        </div>

        {/* Level Range */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Min Level
          </label>
          <input
            type="number"
            min="1"
            max="120"
            placeholder="Min level"
            value={filters.min_level || ''}
            onChange={(e) => handleFilterChange('min_level', e.target.value ? parseInt(e.target.value) : undefined)}
            className="px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent w-full"
          />
        </div>
      </div>

      {/* Advanced Filters */}
      {isExpanded && (
        <div className="border-t border-gray-700 pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Max Level */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Max Level
              </label>
              <input
                type="number"
                min="1"
                max="120"
                placeholder="Max level"
                value={filters.max_level || ''}
                onChange={(e) => handleFilterChange('max_level', e.target.value ? parseInt(e.target.value) : undefined)}
                className="px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent w-full"
              />
            </div>

            {/* Traits Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Traits
              </label>
              <select
                multiple
                value={filters.traits || []}
                onChange={(e) => {
                  const selectedOptions = Array.from(e.target.selectedOptions, option => option.value);
                  handleFilterChange('traits', selectedOptions.length > 0 ? selectedOptions : undefined);
                }}
                className="px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent w-full h-24"
              >
                {traits.map((trait) => (
                  <option key={trait.id} value={trait.name_en}>
                    {trait.name_en}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                Hold Ctrl/Cmd to select multiple traits
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Active Filters Display */}
      {hasActiveFilters && (
        <div className="mt-4 pt-4 border-t border-gray-700">
          <div className="flex flex-wrap gap-2">
            {Object.entries(filters).map(([key, value]) => {
              if (!value || (Array.isArray(value) && value.length === 0)) return null;
              
              let displayValue = value;
              if (Array.isArray(value)) {
                displayValue = value.join(', ');
              }
              
              return (
                <span
                  key={key}
                  className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-gold text-gray-900"
                >
                  {key}: {displayValue}
                  <button
                    onClick={() => handleFilterChange(key as keyof ServantFiltersType, undefined)}
                    className="ml-2 hover:text-red-600"
                  >
                    ×
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default ServantFilters;
