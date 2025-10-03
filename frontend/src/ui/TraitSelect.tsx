import { useEffect, useLayoutEffect, useRef, useState, useMemo } from 'react';
import ReactDOM from 'react-dom';
import { Combobox } from '@headlessui/react';
import { motion, AnimatePresence } from 'framer-motion';
import { XMarkIcon } from '@heroicons/react/20/solid';
import { Trait } from '@shared/types';
import { ServantAPI } from '../services/api';
import TraitBox from './TraitBox';

interface TraitSelectProps {
  junction: string;
  selectedTraits: Trait[];
  traitSelect: (...args: any[]) => void;
  traitRemove: (...args: any[]) => void;
  placeholder?: string;
  className?: string;
}

export default function TraitSelect({
  junction,
  selectedTraits,
  traitSelect,
  traitRemove,
  placeholder = "Search traits...",
  className = ""
}: TraitSelectProps) {
  const [traits, setTraits] = useState<Trait[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [appliesTo, setAppliesTo] = useState<string>('');

  // portal/positioning refs & state
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const optionsRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [portalStyle, setPortalStyle] = useState<{ top: number; left: number; width: number }>({ top: 0, left: 0, width: 0 });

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

  const updatePortalPosition = () => {
    const wr = wrapperRef.current;
    if (!wr) return;
    const rect = wr.getBoundingClientRect();
    setPortalStyle({
      top: rect.bottom + window.scrollY,
      left: rect.left + window.scrollX,
      width: rect.width
    });
  };

  // update on mount, resize, scroll
  useLayoutEffect(() => {
    updatePortalPosition();
  }, []);

  useEffect(() => {
    const onResize = () => updatePortalPosition();
    const onScroll = () => updatePortalPosition();

    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, true); // true to catch scroll on ancestors
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, []);

  // click outside should close portal
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        wrapperRef.current && wrapperRef.current.contains(target)
      ) {
        return;
      }
      if (optionsRef.current && optionsRef.current.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, []);

  const handleTraitSelect = (trait: Trait) => {
    traitSelect({ ...trait, applies_to: appliesTo || undefined });
    setQuery('');
    setIsOpen(false);
    inputRef.current?.focus();
  };

  const OptionsPortal = (
    typeof document !== 'undefined' ? ReactDOM.createPortal(
      <AnimatePresence>
        {isOpen && (
          <Combobox.Options
            static
            as={motion.div}
            ref={optionsRef as any}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14 }}
            className="overflow-auto max-h-96 rounded-lg bg-gray-800 py-1 shadow-xl ring-1 ring-black ring-opacity-5 border border-gray-600"
            style={{
              position: 'absolute',
              top: portalStyle.top,
              left: portalStyle.left,
              width: portalStyle.width,
              zIndex: 99999,
            }}
          >
            {loading ? (
              <div className="cursor-default select-none py-2 px-4 text-gray-400">Loading traits...</div>
            ) : filteredTraits.length === 0 && query !== '' ? (
              <div className="cursor-default select-none py-2 px-4 text-gray-400">No traits found for "{query}"</div>
            ) : (
              filteredTraits.map((trait) => (
                <Combobox.Option
                  key={trait.id}
                  value={trait}
                  className={({ active }) =>
                    `relative cursor-pointer select-none py-2 px-4 ${active ? 'bg-gray-700' : ''}`
                  }
                >
                  <div className="flex items-center justify-between">
                    <TraitBox
                      trait={trait}
                      innerClassName="!flex-row"
                    />
                    {trait.usage_count !== undefined && (
                      <span className='text-sm'>
                        {trait.usage_count}
                      </span>
                    )}
                  </div>
                </Combobox.Option>
              ))
            )}
          </Combobox.Options>
        )}
      </AnimatePresence>,
      document.body
    ) : null
  );

  return (
    <div ref={wrapperRef} className={`relative w-full ${className}`}>
      <Combobox value={null} onChange={handleTraitSelect}>
        <Combobox.Button
          className="flex flex-wrap w-full gap-2 p-3 bg-gray-700 border border-gray-600 rounded-lg min-h-[52px] items-center"
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(true);
            setTimeout(updatePortalPosition, 0);
          }}
        >
          {junction == 'servant' && (
            <input
              className="w-24 bg-gray-800 border border-gray-600 rounded px-2 py-1 text-sm text-gray-200"
              value={appliesTo}
              placeholder='Applies to...'
              onChange={(e) => setAppliesTo(e.target.value)}
              onClick={(e) => e.stopPropagation()}
            />
          )}

          {selectedTraits.map(trait => (
            <TraitBox
              trait={trait}
              locale={'en'}
              children={
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    traitRemove(trait.id);
                  }}
                  className="mr-1 hover:text-blue-300 transition-colors"
                >
                  <XMarkIcon className="h-4 w-4" />
                </div>
              }
            />
          ))}

          <div className="flex-1">
            <Combobox.Input
              ref={inputRef as any}
              className="w-full outline-none bg-transparent placeholder-gray-400 text-base"
              placeholder={selectedTraits.length === 0 ? placeholder : ""}
              onChange={(event) => {
                setQuery(event.target.value);
                if (!isOpen) {
                  setIsOpen(true);
                  setTimeout(updatePortalPosition, 0);
                } else {
                  updatePortalPosition();
                }
              }}
              displayValue={() => query}
              autoComplete="off"
              onFocus={() => {
                setIsOpen(true);
                setTimeout(updatePortalPosition, 0);
              }}
            />
          </div>
        </Combobox.Button>

        {OptionsPortal}
      </Combobox>
    </div>
  );
}
