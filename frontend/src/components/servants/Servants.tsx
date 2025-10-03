import React, { useState, useEffect, useContext } from 'react';
import { Servant, ServantFilters } from '@shared/types';
import { ServantAPI } from '../../services/api';
import ServantFiltersComponent from './ServantFilters';
import ServantsTable from './ServantsTable';
import ServantForm from '../forms/ServantForm'
import { ToastContext } from '../ToastProvider';

const Servants: React.FC = () => {
  const { showToast } = useContext(ToastContext);

  const [servants, setServants] = useState<Servant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ServantFilters>({});
  const [pagination, setPagination] = useState({ page: 1, limit: 20 });
  const [totalPages, setTotalPages] = useState(1);
  const [totalServants, setTotalServants] = useState(0);
  const [editedServant, setEditedServant] = useState<Servant | null | undefined>(null);

  useEffect(() => {
    loadServants();
  }, [filters, pagination]);

  const loadServants = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await ServantAPI.getServants(filters, pagination);
      setServants(response.data);
      setTotalPages(response.pagination.total_pages);
      setTotalServants(response.pagination.total);
    } catch (err) {
      setError('Failed to load servants. Please try again.');
      console.error('Error loading servants:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFiltersChange = (newFilters: ServantFilters) => {
    setFilters(newFilters);
    setPagination({ ...pagination, page: 1 }); // Reset to first page when filters change
  };

  const handlePageChange = (newPage: number) => {
    setPagination({ ...pagination, page: newPage });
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

      <div
        className="flex justify-end"
      >
        <button
          className="px-4 py-2 flex justify-end bg-gold text-gray-900 font-semibold rounded-lg hover:bg-yellow-400 transition-colors duration-200 mt-4 sm:mt-0"
          onClick={() => setEditedServant(undefined)}
        >
          Add New Servant
        </button>
      </div>

      {/* Filters */}
      <ServantFiltersComponent
        filters={filters}
        onFiltersChange={handleFiltersChange}
      />

      {/* Table */}
      <ServantsTable
        servants={servants}
        setEditedServant={setEditedServant}
        deleteServant={handleServantDelete}
      />

      {/* Empty state */}
      {servants.length === 0 && !loading && (
        <div className="text-center py-12">
          <div className="text-gray-400 text-lg mb-2">No servants found</div>
          <p className="text-gray-500">Try adjusting your filters or add some servants to get started.</p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-400">
            Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, totalServants)} of {totalServants} results
          </div>
          <div className="flex space-x-2">
            <button
              onClick={() => handlePageChange(pagination.page - 1)}
              disabled={pagination.page === 1}
              className="px-4 py-2 bg-gray-600 text-white font-semibold rounded-lg hover:bg-gray-500 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <span className="px-3 py-2 text-gray-400">
              Page {pagination.page} of {totalPages}
            </span>
            <button
              onClick={() => handlePageChange(pagination.page + 1)}
              disabled={pagination.page === totalPages}
              className="px-4 py-2 bg-gray-600 text-white font-semibold rounded-lg hover:bg-gray-500 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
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
