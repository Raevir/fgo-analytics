import { useMemo, useState, useRef, useCallback, KeyboardEvent, useEffect, useLayoutEffect } from "react";
import { XMarkIcon } from '@heroicons/react/20/solid';
import { ChevronUpDownIcon } from "@heroicons/react/20/solid";
import usePortalComponent from "./PortalComponent";

export interface SelectOption<T = string> {
  key: T;
  name: string;
  icon?: string;
}

interface CustomSelectProps<T = string> {
  value: T[] | T | null | undefined;
  onChange: (value: T[] | T | null) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  className?: string;
  multiple?: boolean;
}

export default function CustomSelect<T = string>({
  value,
  onChange,
  options,
  placeholder = "Select an option",
  className = "",
  multiple = false,
}: CustomSelectProps<T>) {
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const normalizedValue = multiple
    ? (Array.isArray(value) ? value : (value ? [value] : []))
    : (Array.isArray(value) ? value[0] || null : value ?? null);

    const selectedOptions = useMemo(() => 
      multiple
        ? options.filter(option => (normalizedValue as T[]).includes(option.key))
        : (normalizedValue ? [options.find(option => option.key === normalizedValue)!].filter(Boolean) : []),
      [multiple, options, normalizedValue]
    );
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const portalInputRef = useRef<HTMLInputElement | null>(null);

  const { openPortal, closePortal, PortalComponent, updatePortalPosition, isPortalOpen } = usePortalComponent({
    wrapperRef,
    className: "absolute z-10 max-h-96 w-full overflow-auto rounded-lg bg-gray-800 py-1 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none sm:text-sm",
  });

  const shouldMaintainFocusRef = useRef(false);

  useEffect(() => {
    if (isPortalOpen && portalInputRef.current) {
      setTimeout(() => {
        portalInputRef.current?.focus();
      }, 0);
    }
  }, [isPortalOpen]);

  useLayoutEffect(() => {
    if (isPortalOpen && shouldMaintainFocusRef.current && portalInputRef.current) {
      const input = portalInputRef.current;
      if (document.activeElement !== input) {
        input.focus();
        const length = input.value.length;
        input.setSelectionRange(length, length);
      }
    }
  });

  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return options;
    return options.filter(o => o.name.toLowerCase().includes(normalizedQuery));
  }, [options, query]);

  const handleOptionSelect = useCallback((option: SelectOption<T>) => {
    if (multiple) {
      const currentValues = normalizedValue as T[];
      const isSelected = currentValues.includes(option.key);

      let newValue: T[];
      if (isSelected) {
        newValue = currentValues.filter(v => v !== option.key);
      } else {
        newValue = [...currentValues, option.key];
      }

      onChange(newValue.length > 0 ? newValue : null);
      setQuery("");
      setHighlightedIndex(-1);
      shouldMaintainFocusRef.current = true;
      setTimeout(() => updatePortalPosition(), 0);
    } else {
      onChange(option.key);
      setQuery("");
      setHighlightedIndex(-1);
      shouldMaintainFocusRef.current = false;
      closePortal();
    }
  }, [onChange, closePortal, multiple, normalizedValue]);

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
        shouldMaintainFocusRef.current = false;
        break;
    }
  }, [highlightedIndex, filteredOptions, handleOptionSelect, closePortal]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setQuery(newValue);
    if (!isPortalOpen) {
      openPortal();
    }
    setHighlightedIndex(-1);
    shouldMaintainFocusRef.current = true;
  }, [openPortal, isPortalOpen]);

  const handlePortalInputFocus = useCallback(() => {
    shouldMaintainFocusRef.current = true;
  }, []);

  const handlePortalInputBlur = useCallback(() => {
    setTimeout(() => {
      if (document.activeElement !== portalInputRef.current &&
        !wrapperRef.current?.contains(document.activeElement) &&
        !portalInputRef.current?.parentElement?.parentElement?.contains(document.activeElement)) {
        shouldMaintainFocusRef.current = false;
      }
    }, 100);
  }, []);

  const handleInputFocus = () => openPortal();

  return (
    <div ref={wrapperRef} className={`relative w-full ${className}`}>
      <div
        className={`relative w-full ${multiple ? 'min-h-12' : 'h-12'} cursor-default rounded-lg bg-gray-700 py-2 pl-3 pr-10 text-left border border-gray-600 focus:outline-none focus:ring-2 focus:ring-gold sm:text-sm`}
        onClick={(e) => {
          e.stopPropagation();
          openPortal();
          inputRef.current?.focus();
        }}
      >
        {multiple ? (
          <div className="flex flex-wrap items-center gap-1">
            {selectedOptions.length > 0 ? (
              selectedOptions.map((option) => (
                <span
                  key={option.key as string}
                  className="inline-flex items-center gap-1 hover:opacity-80 transition-colors bg-gray-800 text-gray-100 px-2 py-1 rounded"
                >
                  {option.icon && (
                    <img
                      src={option.icon}
                      alt=""
                      loading="lazy"
                      className="h-6 w-6"
                    />
                  )}
                  <span className="truncate text-base">
                    {option.name}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const currentValues = normalizedValue as T[];
                      onChange(currentValues.filter(v => v !== option.key));
                    }}
                    className="ml-1 hover:bg-black hover:bg-opacity-20 rounded-full p-0.5"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                </span>
              ))
            ) : (
              <span className="truncate text-base self-center text-gray-400">{placeholder}</span>
            )}
          </div>
        ) : (
          <span className="flex items-center gap-2">
            {selectedOptions[0]?.icon && (
              <img
                src={selectedOptions[0].icon}
                alt=""
                loading="lazy"
                className="h-8 w-8"
              />
            )}
            <span className="block truncate text-base self-center">
              {selectedOptions[0]?.name || placeholder}
            </span>
          </span>
        )}


        <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
          <ChevronUpDownIcon className="h-4 w-4 text-gray-400" aria-hidden="true" />
        </span>
        <input
          ref={inputRef}
          type="text"
          className="sr-only"
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={handleInputFocus}
          autoComplete="off"
        />
      </div>

      <PortalComponent>
        <div className="sticky -top-1 z-11 bg-gray-800 p-2 border-b border-gray-700">
          <input
            ref={portalInputRef}
            type="text"
            value={query}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={handlePortalInputFocus}
            onBlur={handlePortalInputBlur}
            className="w-full rounded-md bg-gray-700 text-white placeholder-gray-400 px-3 py-2 text-sm outline-none ring-1 ring-inset ring-gray-600 focus:ring-2 focus:ring-gold"
            placeholder="Search..."
            autoComplete="off"
          />
        </div>
        {filteredOptions.length === 0 ? (
          <div className="px-4 py-3 text-sm text-gray-400">No results</div>
        ) : (
          filteredOptions.map((option, index) => (
            <div
              key={`${option.key}_${index}`}
              className={`relative cursor-pointer select-none py-2 px-4 ${index === highlightedIndex ? 'bg-gray-700' : ''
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
                  className={`block truncate text-base ${option.key === normalizedValue ? 'font-semibold' : 'font-normal'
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