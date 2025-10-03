import React, { useContext, useState, useEffect } from 'react';
import { Trait } from '@shared/types';
import { TraitAPI } from '../../services/api';
import TraitsTable from './TraitsTable';
import { ToastContext } from '../ToastProvider';

const Traits: React.FC = () => {
  const [traits, setTraits] = useState<Trait[]>([]);
  const [loading, setLoading] = useState(true);
  const { showToast } = useContext(ToastContext);

  // Load traits on component mount
  useEffect(() => {
    loadTraits();
  }, []);

  const loadTraits = async () => {
    try {
      setLoading(true);
      const response = await TraitAPI.getTraits();
      setTraits(response.data);
    } catch (error) {
      console.error('Error loading traits:', error);
      showToast('Failed to load traits', 'error');
    } finally {
      setLoading(false);
    }
  };

  const createTrait = async (traitData: Partial<Trait>) => {
    try {
      const response = await TraitAPI.createTrait(traitData);
      if (response.success) {
        setTraits(prev => [...prev, response.data]);
        showToast('Trait created successfully', 'success');
      }
    } catch (error) {
      console.error('Error creating trait:', error);
      showToast('Failed to create trait', 'error');
    }
  };

  const updateTrait = async (id: number, traitData: Partial<Trait>) => {
    try {
      const response = await TraitAPI.updateTrait(id, traitData);
      if (response.success) {
        setTraits(prev => prev.map(trait =>
          trait.id === id ? { ...trait, ...response.data } : trait
        ));
        showToast('Trait updated successfully', 'success');
      }
    } catch (error) {
      console.error('Error updating trait:', error);
      showToast('Failed to update trait', 'error');
    }
  };

  const deleteTrait = async (id: number) => {
    try {
      await TraitAPI.deleteTrait(id);
      setTraits(prev => prev.filter(trait => trait.id !== id));
      showToast('Trait deleted successfully', 'success');
    } catch (error) {
      console.error('Error deleting trait:', error);
      showToast('Failed to delete trait', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gold mx-auto mb-4"></div>
          <p className="text-gray-300">Loading traits...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-gray-900 border border-gray-700 rounded-lg p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">Traits Collection</h1>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-gold">{traits.length}</div>
            <div className="text-sm text-gray-400">Total Traits</div>
          </div>
        </div>
      </div>

      {/* Traits Table */}
      <TraitsTable
        traits={traits}
        createTrait={createTrait}
        updateTrait={updateTrait}
        deleteTrait={deleteTrait}
      />
    </div>
  );
};

export default Traits;
