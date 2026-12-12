// The module's language: English (the default) or Japanese with furigana. F1 switches while the
// module is open, as in the old app; the filters have it too (phones have no F1). Remembered
// on the device. The furigana dictionaries load the first time Japanese is shown.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Lang } from "../servants/filter";
import { buildIndex, segment, type DictEntry, type FuriganaIndex, type Segment } from "./furigana";

const LANG_KEY = "fgo:lang";

interface LangContext {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Null until the dictionary has loaded (or while English is shown and it never has). */
  furigana: FuriganaIndex | null;
}

const Context = createContext<LangContext>({ lang: "en", setLang: () => {}, furigana: null });

function savedLang(): Lang {
  try { return localStorage.getItem(LANG_KEY) === "jp" ? "jp" : "en"; } catch { return "en"; }
}

let dictionary: Promise<FuriganaIndex> | null = null;
// The words generated from the game's texts, with my hand-made ones over them.
const loadDictionary = () => (dictionary ??= Promise.all([import("../data/furigana-words.json"), import("../data/furigana.json")])
  .then(([words, hand]) => buildIndex({ ...(words.default as unknown as Record<string, DictEntry>), ...hand.default })));

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(savedLang);
  const [furigana, setFurigana] = useState<FuriganaIndex | null>(null);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try { localStorage.setItem(LANG_KEY, next); } catch { /* not remembered */ }
  }, []);

  useEffect(() => {
    if (lang !== "jp" || furigana) return;
    let active = true;
    loadDictionary().then(index => active && setFurigana(index)).catch(() => { dictionary = null; });
    return () => { active = false; };
  }, [lang, furigana]);

  // F1, only while the module is open (this provider goes with it).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "F1" || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
      e.preventDefault();
      setLang(lang === "en" ? "jp" : "en");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lang, setLang]);

  const value = useMemo(() => ({ lang, setLang, furigana }), [lang, setLang, furigana]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const useLang = () => useContext(Context);

/**
 * Plain text and words with their reading over them (60% of the text's size, never under 11px),
 * and the meaning on hover where the dictionary has one. `spaced`: a hair between words.
 */
function Rubies({ parts, spaced = false }: { parts: Segment[]; spaced?: boolean }) {
  return (
    <>
      {parts.map((p, i) => ("text" in p ? <span key={i}>{p.text}</span> : (
        <ruby key={i} title={p.meaning} className={spaced ? "mx-px" : undefined}>
          {p.base}<rp>(</rp><rt className="text-[max(0.6em,11px)] font-normal tracking-normal opacity-75">{p.reading}</rt><rp>)</rp>
        </ruby>
      )))}
    </>
  );
}

/** Japanese text with furigana over the words the dictionary knows; the meaning on hover. */
export function JpText({ text }: { text: string }) {
  const { furigana } = useLang();
  const parts = useMemo(() => (furigana ? segment(text, furigana) : [{ text }]), [text, furigana]);
  return (
    // Room above each line for the readings, only where there are some.
    <span lang="ja" className={parts.some(p => "base" in p) ? "leading-[2.1]" : undefined}>
      <Rubies parts={parts} spaced />
    </span>
  );
}

/**
 * A Japanese name with furigana over each kanji, as the sync split it (`parts`: [text, reading?],
 * scripts/furigana.mjs). Plain without them, or when they aren't this name (one I've corrected).
 */
export function JpName({ text, parts, className }: { text: string; parts: [string, string?][] | null | undefined; className?: string }) {
  const segments: Segment[] = parts && parts.map(p => p[0]).join("") === text
    ? parts.map(([base, reading]) => (reading ? { base, reading } : { text: base }))
    : [{ text }];
  return <span lang="ja" className={className}><Rubies parts={segments} /></span>;
}

/**
 * Text in the chosen language: Japanese with furigana, or English, falling back to the Japanese
 * (without furigana) where there's no English yet.
 */
export function L({ en, jp }: { en: string | null | undefined; jp: string | null | undefined }) {
  const { lang } = useLang();
  if (lang === "jp" && jp) return <JpText text={jp} />;
  if (en) return <>{en}</>;
  return jp ? <span lang="ja">{jp}</span> : null;
}
