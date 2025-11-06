import { useMemo, useState, useRef, useCallback, KeyboardEvent } from "react";
import { ChevronUpDownIcon } from "@heroicons/react/20/solid";
import usePortalComponent from "./PortalComponent"; // Import the portal hook for dropdown functionality

export interface SelectOption<T = string> {
  key: T;
  name: string;
  icon?: string;
}

interface CustomSelectProps<T = string> {
  value: T | null | undefined;
  onChange: (value: T | null) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  className?: string;
}

export default function CustomSelect<T = string>({
  value,
  onChange,
  options,
  placeholder = "Select an option",
  className = "",
}: CustomSelectProps<T>) {
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1); // For keyboard navigation
  const normalizedValue = value ?? null;
  const selectedOption = options.find(option => option.key === normalizedValue);

  // Refs for portal and input management
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Use portal component for dropdown (similar to TraitSelect.tsx)
  const { openPortal, closePortal, PortalComponent } = usePortalComponent({
    wrapperRef,
    className: "absolute z-10 mt-1 max-h-96 w-full overflow-auto rounded-lg bg-gray-800 py-1 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none sm:text-sm", // Match original dropdown styling
  });

  // Filtered options based on search query (similar to TraitSelect.tsx)
  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return options;
    return options.filter(o => o.name.toLowerCase().includes(normalizedQuery));
  }, [options, query]);

  // Handle option selection (close portal and reset state)
  const handleOptionSelect = useCallback((option: SelectOption<T>) => {
    onChange(option.key);
    setQuery("");
    setHighlightedIndex(-1);
    closePortal();
  }, [onChange, closePortal]);

  // Keyboard navigation (ArrowDown, ArrowUp, Enter, Escape)
  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex(prev => (prev < filteredOptions.length - 1 ? prev + 1 : prev));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(prev => (prev > 0 ? prev - 1 : -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
          handleOptionSelect(filteredOptions[highlightedIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        closePortal();
        setHighlightedIndex(-1);
        break;
    }
  }, [highlightedIndex, filteredOptions, handleOptionSelect, closePortal]);

  // Handle search input changes and open portal
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    openPortal();
    setHighlightedIndex(-1);
  }, [openPortal]);

  // Open portal on focus or click
  const handleFocus = () => openPortal();

  return (
    <div ref={wrapperRef} className={`w-full ${className}`}>
      {/* Main clickable container (similar to TraitSelect.tsx's wrapper) */}
      <div
        className="relative w-full h-12 cursor-default rounded-lg bg-gray-700 py-2 pl-3 pr-10 text-left border border-gray-600 focus:outline-none focus:ring-2 focus:ring-gold sm:text-sm"
        onClick={(e) => {
          e.stopPropagation();
          openPortal();
          inputRef.current?.focus();
        }}
      >
        <span className="flex items-center gap-2">
          {selectedOption?.icon && (
            <img
              src={selectedOption.icon}
              alt=""
              loading="lazy"
              className="h-8 w-8"
            />
          )}
          <span className="block truncate text-base">
            {selectedOption?.name || placeholder}
          </span>
        </span>
        <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
          <ChevronUpDownIcon className="h-5 w-5 text-gray-400" aria-hidden="true" />
        </span>
        {/* Hidden input for search in portal (focus management) */}
        <input
          ref={inputRef}
          type="text"
          className="sr-only" // Screen reader only, managed via portal
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          autoComplete="off"
        />
      </div>

      {/* Portal for dropdown options (moved from inline to portal) */}
      <PortalComponent>
        <div className="sticky -top-1 z-11 bg-gray-800 p-2 border-b border-gray-700">
          <input
            type="text"
            value={query}
            onChange={handleInputChange}
            className="w-full rounded-md bg-gray-700 text-white placeholder-gray-400 px-3 py-2 text-sm outline-none ring-1 ring-inset ring-gray-600 focus:ring-2 focus:ring-gold"
            placeholder="Search..."
          />
        </div>
        {filteredOptions.length === 0 ? (
          <div className="px-4 py-3 text-sm text-gray-400">No results</div>
        ) : (
          filteredOptions.map((option, index) => (
            <div
              key={`${option.key}_${index}`}
              className={`relative cursor-pointer select-none py-2 px-4 ${
                index === highlightedIndex ? 'bg-gray-700' : ''
              } hover:bg-gray-700`}
              onClick={() => handleOptionSelect(option)}
            >
              <div className="flex items-center gap-2">
                {option.icon && (
                  <img
                    src={option.icon}
                    alt=""
                    loading="lazy"
                    className="h-6 w-6"
                  />
                )}
                <span
                  className={`block truncate text-base ${
                    option.key === normalizedValue ? 'font-semibold' : 'font-normal'
                  }`}
                >
                  {option.name}
                </span>
              </div>
            </div>
          ))
        )}
      </PortalComponent>
    </div>
  );
}