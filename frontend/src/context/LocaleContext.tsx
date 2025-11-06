import React, { createContext, useContext, useEffect, useState, useMemo, useCallback, ReactNode } from 'react';

type Locale = 'en' | 'jp';

interface LocaleContextType {
  locale: Locale;
  toggleLocale: () => void
  readingDict?: Record<string, { reading: string; meaning?: string }>
  sortedDictEntries?: Array<[string, { reading: string; meaning?: string }]>
}

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

export const LocaleProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [locale, setLocale] = useState<Locale>('en');
  const [readingDict, setReadingDict] = useState<Record<string, { reading: string; meaning?: string }> | undefined>(undefined);

  // Pre-sort dictionary entries once when dict loads (longest match first)
  const sortedDictEntries = useMemo(() => {
    if (!readingDict) return undefined;
    return Object.entries(readingDict)
      .filter(([key]) => key && key.length > 0)
      .sort((a, b) => b[0].length - a[0].length);
  }, [readingDict]);

  const toggleLocale = useCallback(() => {
    setLocale(prev => prev === 'en' ? 'jp' : 'en');
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'F1' && !event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey) {
        event.preventDefault();
        toggleLocale();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [toggleLocale]);

  // Load the dictionary
  useEffect(() => {
    let isActive = true;
    const load = async () => {
      try {
        const res = await fetch('/media/dictionary.json', { cache: 'default' });
        if (!res.ok) return;
        const data = await res.json();
        if (isActive) setReadingDict(data);
      } catch (e) {
        // ignore failures; feature is optional
      }
    };
    load();
    return () => { isActive = false; };
  }, []);


  const value = useMemo(() => ({
    locale,
    toggleLocale,
    readingDict,
    sortedDictEntries,
  }), [locale, toggleLocale, readingDict, sortedDictEntries]);

  return (
    <LocaleContext.Provider value={value}>
      {children}
    </LocaleContext.Provider>
  );
};

export const useLocale = () => {
  const context = useContext(LocaleContext);
  if (context === undefined) {
    throw new Error('useLocale must be used within a LocaleProvider');
  }
  return context;
};