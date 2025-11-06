import React, { useState, useEffect, useContext, useMemo } from 'react';
import { Servant, ServantFilterState } from '@shared/types';
import { ServantAPI } from '../../services/api';
import ServantsTableFilters from './ServantsTableFilters';
import ServantsTable from './ServantsTable';
import ServantForm from '../forms/ServantForm'
import { ToastContext } from '../ToastProvider';
import { Trait } from '@shared/types';
import { PlusIcon, FunnelIcon } from '@heroicons/react/24/outline';

const clearFilterState = {
  name: '',
  class: '',
  rarity: 0,
  level: '',
  bond_level: '', 
  all_traits: [],
  servant_traits: [],
  skill_traits: [],
  np_traits: []
};

const Servants: React.FC = () => {
  const { showToast } = useContext(ToastContext);

  const [servants, setServants] = useState<Servant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalServants, setTotalServants] = useState(0);
  const [editedServant, setEditedServant] = useState<Servant | null | undefined>(null);

  // Filtering state
  const [filters, setFilters] = useState<ServantFilterState>(clearFilterState);

  useEffect(() => {
    loadServants();
  }, []);

  const loadServants = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await ServantAPI.getServants();
      setServants(response.data);
      setTotalServants(response.data.length);
    } catch (err) {
      setError('Failed to load servants. Please try again.');
      console.error('Error loading servants:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFormSave = async (servant: Partial<Servant>, isUpdate: boolean) => {
    if (servant.id && isUpdate) {
      handleServantUpdate(servant);
    } else {
      handleServantCreate(servant);
    }
  }

  const handleServantCreate = async (createServantData: Partial<Servant>) => {
    try {
      const response = await ServantAPI.createServant(createServantData);
      const createdServant = response.data;
      setServants(prev => [...prev, createdServant]);
      showToast("Servant created successfully", "success")
    } catch (err) {
      console.error('Error creating servant:', err);
      showToast("Error creating servant", "error");
    }
  }

  const handleServantUpdate = async (updateServantData: Partial<Servant>) => {
    try {
      const response = await ServantAPI.updateServant(updateServantData.id!, updateServantData);
      const updatedServant = response.data;
      setServants(prev => prev.map(servant =>
        servant.id === updatedServant.id ? updatedServant : servant
      ));
      showToast("Servant updated successfully", "success");
    } catch (err) {
      console.error('Error updating servant:', err);
      showToast("Error updating servant", "error");
    }
  };

  const handleServantDelete = async (id: number) => {
    try {
      await ServantAPI.deleteServant(id);
      setServants(prev => prev.filter(servant => servant.id !== id));
      setTotalServants(prev => prev - 1);
      showToast("Servant deleted successfully", "success")
    } catch (err) {
      console.error('Error deleting servant:', err);
      showToast("Error deleting servant", "error")
      loadServants();
    }
  };

  const handleFilterTraitSelect = (field: keyof ServantFilterState, trait: Trait) => {
    setFilters(prev => ({
      ...prev,
      [field]: [...(prev[field] as Trait[] || []), trait]
    }));
  };

  const handleFilterTraitRemove = (field: keyof ServantFilterState, traitId: number) => {
    setFilters(prev => ({
      ...prev,
      [field]: (prev[field] as Trait[]).filter(t => t.id !== traitId)
    }));
  };

  const servantHasAnyOfTheseTraits = (s: Servant, traitList: Trait[]): boolean => {
    return (
      (traitList.length > 0 && (
        ((s.traits || []).some(t => traitList.some(sel => sel.id === t.id))) ||
        ((s.skills || []).some(skill => (skill.traits || []).some(t => traitList.some(sel => sel.id === t.id)))) ||
        ((s.noble_phantasms || []).some(np => (np.traits || []).some(t => traitList.some(sel => sel.id === t.id))))
      )) || false
    );
  }

  const servantHasAllTraits = (traitsArr: Trait[] = [], selected: Trait[]): boolean => {
    return selected.every(sel => traitsArr.some(t => t.id === sel.id));
  }

  const filteredServants = useMemo(() => {
    let filtered = servants;

    if (filters.all_traits.length > 0) {
      filtered = filtered.filter(s => servantHasAnyOfTheseTraits(s, filters.all_traits));
    }

    if (filters.servant_traits.length > 0) {
      filtered = filtered.filter(s => servantHasAllTraits(s.traits || [], filters.servant_traits));
    }

    if (filters.skill_traits.length > 0) {
      filtered = filtered.filter(s =>
        (s.skills || []).some(skill => servantHasAllTraits(skill.traits || [], filters.skill_traits))
      );
    }

    if (filters.np_traits.length > 0) {
      filtered = filtered.filter(s =>
        (s.noble_phantasms || []).some(np => servantHasAllTraits(np.traits || [], filters.np_traits))
      );
    }


    filtered = filtered.filter(servant => {
      if (filters.name && !servant.name_en.toLowerCase().includes(filters.name.toLowerCase()) &&
        !(servant.name_jp?.toLowerCase().includes(filters.name.toLowerCase()))) {
        return false;
      }

      if (filters.class && servant.class !== filters.class) {
        return false;
      }

      if (filters.rarity && servant.rarity !== filters.rarity) {
        return false;
      }

      if (filters.level) {
        const level = parseInt(filters.level);
        if (isNaN(level) || servant.level !== level) {
          return false;
        }
      }

      if (filters.bond_level) {
        const bondLevel = parseInt(filters.bond_level);
        if (isNaN(bondLevel) || servant.bond_level !== bondLevel) {
          return false;
        }
      }

      return true;
    });

    return filtered;

  }, [servants, filters]);

  if (loading && servants.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gold mx-auto"></div>
          <p className="mt-4 text-gray-400">Loading servants...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <div className="text-red-400 text-lg mb-4">{error}</div>
        <button
          onClick={loadServants}
          className="px-4 py-2 bg-gold text-gray-900 font-semibold rounded-lg hover:bg-yellow-400 transition-colors duration-200"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-36">
      {/* Page Header */}
      <div className="bg-gray-900 border border-gray-700 rounded-lg p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">Servant Collection</h1>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-gold">{totalServants}</div>
            <div className="text-sm text-gray-400">Total Sevants</div>
          </div>
        </div>
      </div>

      <ServantsTableFilters
        filters={filters}
        setTrait={handleFilterTraitSelect}
        removeTrait={handleFilterTraitRemove}
      />

      {/* Acction Buttons */}
      <div className="flex justify-between">
        <button
          className="px-3 py-2 flex items-center bg-gold text-gray-900 font-semibold rounded-lg hover:bg-yellow-400 transition-colors duration-200 mt-4 sm:mt-0"
          onClick={() => setFilters(clearFilterState)}
        >
          <FunnelIcon className="h-5 w-5 mr-1" />
          Clear Filters
        </button>

        <button
          className="px-3 py-2 flex items-center bg-gold text-gray-900 font-semibold rounded-lg hover:bg-yellow-400 transition-colors duration-200 mt-4 sm:mt-0"
          onClick={() => setEditedServant(undefined)}
        >
          <PlusIcon className="h-5 w-5 mr-1" />
          Add New Servant
        </button>
      </div>

      <ServantsTable
        servants={filteredServants}
        setEditedServant={setEditedServant}
        deleteServant={handleServantDelete}
        filters={filters}
        setFilters={setFilters}
      />

      {/* Empty state */}
      {servants.length === 0 && !loading && (
        <div className="text-center py-12">
          <div className="text-gray-400 text-lg mb-2">No servants found</div>
          <p className="text-gray-500">Try adjusting your filters or add some servants to get started.</p>
        </div>
      )}

      {/* Edit Form Modal */}
      {editedServant !== null && (
        <ServantForm
          servant={editedServant}
          setServant={setEditedServant}
          onSave={handleFormSave}
        />
      )}
    </div>
  );
};

export default Servants;
