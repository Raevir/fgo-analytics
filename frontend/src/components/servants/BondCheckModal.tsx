import React, { useMemo, useState } from 'react';
import { BondFilterResult, ServantWithBondFilter } from '@shared/types';
import { CheckCircleIcon, XCircleIcon, ArrowUpIcon, ArrowDownIcon } from '@heroicons/react/24/outline';
import { BOND_20_CONDITIONS } from '../../../../shared/constants/bonds'
import { HoverTooltip } from '../../ui/HoverTooltip';
import { BorderWrapper } from '../../ui/BorderWrapper';
import { HoverCard } from '../../ui/HoverCard';
import { LocalizedName } from '../../utils/localeUtils';
import { useLocale } from '../../context/LocaleContext';

interface BondCheckModalProps {
  isOpen: boolean;
  onClose: () => void;
  servants: ServantWithBondFilter[];
  loading: boolean;
}

const BondCheckModal: React.FC<BondCheckModalProps> = ({ isOpen, onClose, servants, loading }) => {
  const { locale } = useLocale();

  const [sortConfig, setSortConfig] = useState<{ key: keyof BondFilterResult; direction: 'asc' | 'desc' } | null>(null);

  const [columnVisibility, setColumnVisibility] = useState(() => {
    const initialState: Record<string, boolean> = {};
    BOND_20_CONDITIONS.forEach(condition => {
      initialState[condition.key] = true;
    });
    return initialState;
  });


  const sortedServants = useMemo(() => {
    if (!servants) return [];
    if (!sortConfig) return servants;

    return [...servants].sort((a, b) => {
      let aValue: any, bValue: any;

      if (sortConfig.key === 'total_true') {
        const enabledColumns = Object.entries(columnVisibility)
          .filter(([_, enabled]) => enabled)
          .map(([key]) => key);

        aValue = enabledColumns.filter(col => a.bond_check[col]).length;
        bValue = enabledColumns.filter(col => b.bond_check[col]).length;
      } else if (sortConfig.key === 'name_en') {
        aValue = a.name_en.toLowerCase();
        bValue = b.name_en.toLowerCase();
      } else {
        aValue = a.bond_check[sortConfig.key];
        bValue = b.bond_check[sortConfig.key];
      }

      if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [servants, sortConfig, columnVisibility]);

  const handleSort = (key: keyof BondFilterResult | 'string') => {
    if (key !== 'name_en' && key !== 'total_true' && !columnVisibility[key]) {
      return;
    }

    setSortConfig(current => ({
      key,
      direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const handleColumnVisibilityChange = (column: string, event: React.MouseEvent) => {
    event.stopPropagation();
    setColumnVisibility(prev => ({
      ...prev,
      [column]: !prev[column]
    }));
  };

  const calculateTotalTrue = (bondCheck: BondFilterResult) => {
    return Object.entries(columnVisibility)
      .filter(([_, enabled]) => enabled)
      .filter(([key]) => bondCheck[key])
      .length;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-51 bg-black bg-opacity-50 flex items-center justify-center">
      <div className="bg-gray-900 border border-gray-700 rounded-lg w-full mx-4 max-h-[90vh] overflow-hidden">
        <div className="p-6 border-b border-gray-700 flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">20% Bond Check Results</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <XCircleIcon className="h-6 w-6" />
          </button>
        </div>

        <div className="overflow-y-auto max-h-[calc(90vh-120px)]">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gold"></div>
              <span className="ml-2 text-gray-400">Checking bond conditions...</span>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-900 mb-1 ring-1 ring-gold rounded sticky top-0 z-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xl text-gold font-semibold cursor-pointer hover:bg-gray-700" onClick={() => handleSort('name_en')}>
                    <div className="flex items-center justify-center gap-1">
                      <span>Servant</span>
                      {sortConfig?.key === 'name_en' && (
                        sortConfig.direction === 'asc' ?
                          <ArrowUpIcon className="h-4 w-4" /> :
                          <ArrowDownIcon className="h-4 w-4" />
                      )}
                    </div>
                  </th>

                  {BOND_20_CONDITIONS.map((condition) => (
                    <th
                      key={condition.key}
                      className={`px-4 py-3 text-center font-semibold cursor-pointer hover:bg-gray-700 ${!columnVisibility[condition.key] ? 'opacity-50' : ''}`}
                      onClick={() => handleSort(condition.key as keyof BondFilterResult)}
                    >
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-12 h-12 rounded overflow-hidden flex-shrink-0">
                            <img src={condition.icon_url} alt={condition.name} className="w-full h-full object-cover scale-110" />
                          </div>
                          <span className={`${columnVisibility[condition.key] ? 'text-gold' : 'text-gray-500'} text-center`}>
                            {condition.name}
                          </span>
                          {sortConfig?.key === condition.key && (
                            sortConfig.direction === 'asc' ?
                              <ArrowUpIcon className="h-4 w-4 flex-shrink-0" /> :
                              <ArrowDownIcon className="h-4 w-4 flex-shrink-0" />
                          )}
                        </div>
                        <input
                          type="checkbox"
                          checked={columnVisibility[condition.key]}
                          onClick={(e) => handleColumnVisibilityChange(condition.key, e)}
                          className="w-4 h-4 text-gold bg-gray-700 border-gray-600 rounded focus:ring-gold focus:ring-2"
                        />
                      </div>
                    </th>
                  ))}

                  <th className="px-4 py-3 text-center text-gold font-semibold cursor-pointer hover:bg-gray-700" onClick={() => handleSort('total_true')}>
                    <div className="flex items-center justify-center gap-1">
                      <span>Total</span>
                      {sortConfig?.key === 'total_true' && (
                        sortConfig.direction === 'asc' ?
                          <ArrowUpIcon className="h-4 w-4" /> :
                          <ArrowDownIcon className="h-4 w-4" />
                      )}
                    </div>
                  </th>
                </tr>
              </thead>

              <tbody>
                {sortedServants.map((servant) => (
                  <tr key={servant.id} className="border-b border-gray-700 hover:bg-gray-800">
                    <td className="px-4 py-3">
                      <div className="flex items-center space-x-3">
                        {/* Servant Icon */}
                        <HoverTooltip
                          orientation='horizontal'
                          trigger={
                            <div className="w-20 h-20 rounded-lg overflow-hidden flex items-center justify-center">
                              {servant.icon_url ? (
                                <img
                                  src={servant.icon_url}
                                  alt={servant.name_en}
                                  loading="lazy"
                                  className="w-full h-full object-cover rounded-xl"
                                />
                              ) : null}
                            </div>
                          }
                          tooltip={
                            servant.portrait_url && (
                              <BorderWrapper
                                className="bg-gradient-to-tr from-blue-500 to-sky-500 rounded z-10"
                              >
                                <img
                                  src={servant.portrait_url}
                                  alt={servant.name_en}
                                  loading="lazy"
                                  className="w-full h-full object-cover"
                                />
                              </BorderWrapper>
                            )
                          }
                        />
                        {/* Servant Name */}
                        <div>
                          <HoverTooltip
                            trigger={
                              <LocalizedName
                                text_en={servant.name_en}
                                text_jp={servant.name_jp}
                                locale={locale}
                              />
                            }
                            tooltip={
                              <BorderWrapper
                                className="bg-gradient-to-tr from-blue-500 to-sky-500 rounded z-10"
                              >
                                <HoverCard
                                  text_en={servant.name_en}
                                  text_jp={servant.name_jp}
                                />
                              </BorderWrapper>
                            }
                          />
                          <div className="text-xs text-gray-400">
                            ID: {servant.external_id.toString().padStart(3, '0')}
                          </div>
                        </div>
                      </div>
                    </td>

                    {BOND_20_CONDITIONS.map((condition) => (
                      <td key={condition.key} className={`px-4 py-3 text-center ${!columnVisibility[condition.key] ? 'opacity-50' : ''}`}>
                        {servant.bond_check[condition.key] ?
                          <CheckCircleIcon className="h-5 w-5 text-green-500 mx-auto" /> :
                          <XCircleIcon className="h-5 w-5 text-red-500 mx-auto" />
                        }
                      </td>
                    ))}

                    <td className="px-4 py-3 text-center text-white font-semibold">
                      {calculateTotalTrue(servant.bond_check)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default BondCheckModal;