import { useEffect, useRef, useState, useMemo, useCallback, KeyboardEvent } from 'react';
import { XMarkIcon } from '@heroicons/react/20/solid';
import { VALID_JUNCTIONS } from '@shared/constants/traits';
import { Trait } from '@shared/types';
import { ServantAPI } from '../services/api';
import TraitBox from './TraitBox';
import { useLocale } from '../context/LocaleContext';
import { HoverTooltip } from './HoverTooltip';
import { HoverCard } from './HoverCard';
import { BorderWrapper } from './BorderWrapper';
import usePortalComponent from './PortalComponent';

interface TraitSelectProps {
  junction: (typeof VALID_JUNCTIONS)[number];
  selectedTraits: Trait[];
  traitSelect: (...args: any[]) => void;
  traitRemove: (...args: any[]) => void;
  useApplyTo?: boolean;
  placeholder?: string;
  className?: string;
}

export default function TraitSelect({
  junction,
  selectedTraits,
  traitSelect,
  traitRemove,
  useApplyTo = false,
  placeholder = "Search traits...",
  className = ""
}: TraitSelectProps) {
  const { locale } = useLocale();

  const [traits, setTraits] = useState<Trait[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [appliesTo, setAppliesTo] = useState<string>('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const { openPortal, PortalComponent, updatePortalPosition } = usePortalComponent({
    wrapperRef: wrapperRef,
    className: "overflow-auto max-h-96 rounded-lg bg-gray-800 py-1 shadow-xl ring-1 ring-black ring-opacity-5 border border-gray-600"
  });

  // get traits data from api
  useEffect(() => {
    const getTraits = async () => {
      try {
        setLoading(true);
        const response = await ServantAPI.getTraitsUseCount(junction);
        setTraits(response.data || []);
      } catch (err) {
        console.error('Error getting traits:', err);
      } finally {
        setLoading(false);
      }
    };

    getTraits();
  }, []);

  const filteredTraits = useMemo(
    () => traits.filter(trait =>
      trait.name_en.toLowerCase().includes(query.toLowerCase()) &&
      !selectedTraits.some(selected => selected.id === trait.id)),
    [query, traits, selectedTraits]
  );

  const handleTraitSelect = useCallback((trait: Trait) => {
    traitSelect({ ...trait, applies_to: appliesTo || undefined });
    setQuery('');
    setHighlightedIndex(-1);
    setTimeout(() => updatePortalPosition(), 0);
    inputRef.current?.focus();
  }, [traitSelect, appliesTo]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex(prev => {
          const next = prev < filteredTraits.length - 1 ? prev + 1 : prev;
          return next;
        });
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(prev => {
          const next = prev > 0 ? prev - 1 : -1;
          return next;
        });
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && filteredTraits[highlightedIndex]) {
          handleTraitSelect(filteredTraits[highlightedIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setHighlightedIndex(-1);
        break;
    }
  }, [highlightedIndex, filteredTraits, handleTraitSelect]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    openPortal();
    setHighlightedIndex(-1);
  }, []);

  const handleInputFocus = () => {
    openPortal();
  };

  return (
    <div ref={wrapperRef} className={`relative w-full ${className}`}>
      <div
        className="flex flex-wrap w-full gap-2 p-3 bg-gray-700 border border-gray-600 rounded-lg min-h-[52px] items-center"
        onClick={(e) => {
          e.stopPropagation();
          openPortal();
          inputRef.current?.focus();
        }}
      >
        {useApplyTo && (
          <input
            className="w-24 bg-gray-800 border border-gray-600 rounded px-2 py-1 text-sm text-gray-200"
            value={appliesTo}
            placeholder='Applies to...'
            onChange={(e) => setAppliesTo(e.target.value)}
            onClick={(e) => e.stopPropagation()}
          />
        )}

        {selectedTraits.map(trait => (
          <div key={trait.id} className="relative group">
            <HoverTooltip
              trigger={
                <TraitBox
                  key={trait.id}
                  trait={trait}
                  locale={locale}
                  children={
                    <div
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        traitRemove(trait.id);
                      }}
                      className="mr-1 hover:text-blue-300 transition-colors cursor-pointer"
                    >
                      <XMarkIcon className="h-4 w-4" />
                    </div>
                  }
                />
              }
              tooltip={
                <BorderWrapper
                  className="bg-gradient-to-tr from-blue-500 to-sky-500 rounded z-10"
                >
                  <HoverCard
                    text_en={trait.name_en}
                    text_jp={trait.name_jp}
                    text_jp_furigana={trait.name_jp_furigana}
                    text_2_en={trait.description_en}
                    text_2_jp={trait.description_jp}
                    text_2_jp_furigana={trait.description_jp_furigana}
                  />
                </BorderWrapper>
              }
            />
          </div>
        ))}

        <div className="flex-1">
          <input
            ref={inputRef}
            type="text"
            className="w-full outline-none bg-transparent placeholder-gray-400 text-base"
            placeholder={selectedTraits.length === 0 ? placeholder : ""}
            value={query}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={handleInputFocus}
            autoComplete="off"
          />
        </div>
      </div>

      <PortalComponent>
        {loading ? (
          <div className="cursor-default select-none py-2 px-4 text-gray-400">Loading traits...</div>
        ) : filteredTraits.length === 0 && query !== '' ? (
          <div className="cursor-default select-none py-2 px-4 text-gray-400">No traits found for "{query}"</div>
        ) : (
          filteredTraits.map((trait, index) => (
            <div
              key={trait.id}
              className={`relative cursor-pointer select-none py-2 px-4 ${index === highlightedIndex ? 'bg-gray-700' : ''} hover:bg-gray-700`}
              onClick={() => handleTraitSelect(trait)}
            >
              <div className="flex items-center justify-between">
                <TraitBox
                  key={trait.id}
                  trait={trait}
                  locale={locale}
                  innerClassName="!flex-row"
                />
                {trait.usage_count !== undefined && (
                  <span className="text-sm">
                    {trait.usage_count}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </PortalComponent>
    </div>
  );
}