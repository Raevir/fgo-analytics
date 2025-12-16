import React, { useState, useEffect, useContext, useCallback } from 'react';
import { Servant, ServantFilterState, ServantFilterRequest, PaginationMetadata } from '@shared/types';
import { ServantAPI } from '../../services/api';
import ServantsTableFilters from './ServantsTableFilters';
import ServantsTable from './ServantsTable';
import ServantForm from '../forms/ServantForm'
import { ToastContext } from '../ToastProvider';
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from '@heroicons/react/24/outline';
import { LocalizedName } from '../../utils/localeUtils';
import { useLocale } from '../../context/LocaleContext';

const clearFilterState = {
  name: '',
  class: [],
  rarity: [],
  level_from: '',
  level_to: '',
  bond_level: '',
  bond_exp_full: false,
  all_traits: [],
  servant_traits: [],
  skill_traits: [],
  np_traits: [],
  limit: 50,
  page: 1
};

function PaginationControls({
  pagination,
  handlePageChange
}: {
  pagination: PaginationMetadata | null;
  handlePageChange: (page: number) => void;
}) {
  if (!pagination || pagination.total_pages <= 1) return null;

  const { page, total_pages } = pagination;
  const pages = [];
  
  const startPage = Math.max(1, page - 2);
  const endPage = Math.min(total_pages, page + 2);
  
  for (let i = startPage; i <= endPage; i++) {
    pages.push(i);
  }

  return (
    <div className="flex items-center justify-between bg-gray-900 border border-gray-700 rounded-lg p-4 mt-6">
      <div className="text-sm text-gray-400">
        Showing {((page - 1) * pagination.limit) + 1} to {Math.min(page * pagination.limit, pagination.total)} of {pagination.total} servants
      </div>
      
      <div className="flex items-center space-x-2">
        <button
          onClick={() => handlePageChange(page - 1)}
          disabled={page <= 1}
          className="px-3 py-2 flex items-center bg-gray-700 text-gray-300 rounded-lg hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
        >
          <ChevronLeftIcon className="h-4 w-4 mr-1" />
          Previous
        </button>
        
        <div className="flex space-x-1">
          {startPage > 1 && (
            <>
              <button
                onClick={() => handlePageChange(1)}
                className="px-3 py-2 bg-gray-700 text-gray-300 rounded-lg hover:bg-gray-600 transition-colors duration-200"
              >
                1
              </button>
              {startPage > 2 && <span className="px-2 py-2 text-gray-500">...</span>}
            </>
          )}
          
          {pages.map(pageNum => (
            <button
              key={pageNum}
              onClick={() => handlePageChange(pageNum)}
              className={`px-3 py-2 rounded-lg transition-colors duration-200 ${
                pageNum === page
                  ? 'bg-gold text-gray-900 font-semibold'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              {pageNum}
            </button>
          ))}
          
          {endPage < total_pages && (
            <>
              {endPage < total_pages - 1 && <span className="px-2 py-2 text-gray-500">...</span>}
              <button
                onClick={() => handlePageChange(total_pages)}
                className="px-3 py-2 bg-gray-700 text-gray-300 rounded-lg hover:bg-gray-600 transition-colors duration-200"
              >
                {total_pages}
              </button>
            </>
          )}
        </div>
        
        <button
          onClick={() => handlePageChange(page + 1)}
          disabled={page >= total_pages}
          className="px-3 py-2 flex items-center bg-gray-700 text-gray-300 rounded-lg hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
        >
          Next
          <ChevronRightIcon className="h-4 w-4 ml-1" />
        </button>
      </div>
    </div>
  );
};

const Servants: React.FC = () => {
  const { locale } = useLocale();
  const { showToast } = useContext(ToastContext);

  const [filters, setFilters] = useState<ServantFilterState>(clearFilterState);
  const [servants, setServants] = useState<Servant[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<PaginationMetadata | null>(null);
  const [totalServants, setTotalServants] = useState(0);
  const [editedServant, setEditedServant] = useState<Servant | null | undefined>(null);

  useEffect(() => {
    loadServants();
  }, []);

  const loadServants = useCallback(async (filters?: ServantFilterState) => {
    try {
      setLoading(true);
      setError(null);

      const filterState = filters || clearFilterState;

      const transformedFilters = {
        ...filterState,
        all_traits: (filterState.all_traits || []).map(trait => trait?.id).filter(id => id !== undefined),
        servant_traits: (filterState.servant_traits || []).map(trait => trait?.id).filter(id => id !== undefined),
        skill_traits: (filterState.skill_traits || []).map(trait => trait?.id).filter(id => id !== undefined),
        np_traits: (filterState.np_traits || []).map(trait => trait?.id).filter(id => id !== undefined)
      } as ServantFilterRequest;

      const response = await ServantAPI.getServants(transformedFilters);
      setServants(response.data.data);
      setPagination(response.data.pagination);
      setTotalServants(response.data.pagination.total);
    } catch (err) {
      console.error('Error loading servants:', err);
      setError('Failed to load servants');
    } finally {
      setLoading(false);
    }
  }, []);

  const handlePageChange = useCallback((newPage: number) => {
    if (!filters) return;

    const updatedFilters = {
      ...filters,
      page: newPage
    };

    loadServants(updatedFilters);
  }, [filters, loadServants]);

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

      if (pagination && pagination.page === 1 && servants.length < pagination.limit) {
        setServants(prev => [createdServant, ...prev]);
        setPagination(prev => prev ? { ...prev, total: prev.total + 1 } : null);
      } else {
        loadServants(filters || undefined);
      }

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

      setPagination(prev => prev ? {
        ...prev,
        total: prev.total - 1,
        total_pages: Math.ceil((prev.total - 1) / prev.limit)
      } : null);

      setTotalServants(prev => prev - 1);
      showToast("Servant deleted successfully", "success")
    } catch (err) {
      console.error('Error deleting servant:', err);
      showToast("Error deleting servant", "error")
      loadServants(filters || undefined);
    }
  };

  return (
    <div className="space-y-6 pb-36">
      {/* Page Header */}
      <div className="bg-gray-900 border border-gray-700 rounded-lg p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">FGO Collection</h1>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-gold">{totalServants}</div>
            <div className="text-sm text-gray-400">Total Servants</div>
          </div>
        </div>
      </div>

      <ServantsTableFilters
        filters={filters}
        setFilters={setFilters}
        clearFilterState={clearFilterState}
        isLoading={loading}
        loadServants={loadServants}
      />

      {/* Acction Buttons */}
      <div className="flex justify-between">
        <button
          className="px-3 py-2 flex items-center bg-gold text-gray-900 font-semibold rounded-lg hover:bg-yellow-500 transition-colors duration-200 cursor-pointer mt-4 sm:mt-0"
          onClick={() => setEditedServant(undefined)}
        >
          <PlusIcon className="h-5 w-5 mr-1" />
          <LocalizedName
            text_en="Add New Servant"
            text_jp="新規サーヴァント追加"
            locale={locale}
          />
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center min-h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gold mx-auto"></div>
            <p className="mt-4 text-gray-400">Loading servants...</p>
          </div>
        </div>
      ) : error ? (
        <div className="text-center py-8">
          <div className="text-red-400 text-lg mb-4">{error}</div>
          <button
            onClick={() => loadServants()}
            className="px-4 py-2 bg-gold text-gray-900 font-semibold rounded-lg hover:bg-yellow-400 transition-colors duration-200"
          >
            Try Again
          </button>
        </div>
      ) : servants.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-gray-400 text-lg mb-2">No servants found</div>
          <p className="text-gray-500">Try adjusting your filters or add some servants to get started.</p>
        </div>
      ) : (
        <>
          <PaginationControls
            pagination={pagination}
            handlePageChange={handlePageChange}
          />

          <ServantsTable
            servants={servants}
            setEditedServant={setEditedServant}
            deleteServant={handleServantDelete}
          />

          <PaginationControls
            pagination={pagination}
            handlePageChange={handlePageChange}
          />
        </>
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
