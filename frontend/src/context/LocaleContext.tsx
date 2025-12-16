import React, { createContext, useContext, useEffect, useState, useMemo, useCallback, ReactNode } from 'react';

type Locale = 'en' | 'jp';

interface LocaleContextType {
  locale: Locale;
  translate: boolean;
  toggleLocale: () => void
  toggleTranslate: () => void
  readingDict?: Record<string, { reading: string; meaning?: string }>
  sortedDictEntries?: Array<[string, { reading: string; meaning?: string }]>
}

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

export const LocaleProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [locale, setLocale] = useState<Locale>('en');
  const [translate, setTranslate] = useState(false);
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
    const handleKeyDownLocale = (event: KeyboardEvent) => {
      if (event.key === 'F1' && !event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey) {
        event.preventDefault();
        toggleLocale();
      }
    };

    window.addEventListener('keydown', handleKeyDownLocale);
    return () => {
      window.removeEventListener('keydown', handleKeyDownLocale);
    };
  }, [toggleLocale]);

  const toggleTranslate = useCallback(() => {
    setTranslate(prev => !prev);
  }, []);

  useEffect(() => {
    const handleKeyDownTranslate = (event: KeyboardEvent) => {
      if (event.key === 'F2' && !event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey) {
        event.preventDefault();
        toggleTranslate();
      }
    };

    window.addEventListener('keydown', handleKeyDownTranslate);
    return () => {
      window.removeEventListener('keydown', handleKeyDownTranslate);
    };
  }, [toggleTranslate]);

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
        console.error("Could not load the dictionary: ", e);
      }
    };
    load();
    return () => { isActive = false; };
  }, []);


  const value = useMemo(() => ({
    locale,
    translate,
    toggleLocale,
    toggleTranslate,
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