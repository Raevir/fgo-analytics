// The module's language: English (the default) or Japanese with furigana. F1 switches while the
// module is open, as in the old app; the filters have it too (phones have no F1). Remembered
// on the device. The furigana dictionaries load the first time Japanese is shown.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePortal } from "@reavir/ui";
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

type Word = Extract<Segment, { base: string }>;

/** A word's reading over it: 60% of the text's size, never under 11px. */
const Reading = ({ word }: { word: Word }) => (
  <>{word.base}<rp>(</rp><rt className="text-[max(0.6em,11px)] font-normal tracking-normal opacity-75">{word.reading}</rt><rp>)</rp></>
);

/**
 * A word with its meaning: a tap (a click, or Enter on desktop) shows it in a small panel under the
 * word, where phones can read it too; a tap elsewhere, Escape or scrolling it away closes it.
 */
function MeaningWord({ word, spaced }: { word: Word; spaced: boolean }) {
  const ref = useRef<HTMLElement | null>(null);
  const { isPortalOpen, togglePortal, panelProps } = usePortal({ wrapperRef: ref });
  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    togglePortal();
  };
  return (
    <>
      <ruby
        ref={ref}
        role="button"
        tabIndex={0}
        aria-expanded={isPortalOpen}
        aria-label={`${word.base}: ${word.meaning}`}
        // Not the row or card it's in: only the word.
        onClick={e => { e.stopPropagation(); togglePortal(); }}
        onKeyDown={onKeyDown}
        className={`cursor-pointer rounded-sm underline decoration-white/25 decoration-dotted underline-offset-[3px] hover:decoration-white/60 focus-visible:outline-2 focus-visible:outline-white/70 ${isPortalOpen ? "bg-white/10" : ""} ${spaced ? "mx-px" : ""}`}
      >
        <Reading word={word} />
      </ruby>
      {isPortalOpen && panelProps && createPortal(
        <div {...panelProps} className="mt-1 max-w-xs rounded-lg bg-gray-900 px-3 py-2 shadow-xl ring-1 ring-white/10" onClick={e => e.stopPropagation()}>
          <p lang="ja" className="text-base text-white">{word.base} <span className="text-sm text-gray-400">{word.reading}</span></p>
          <p className="text-sm text-gray-300 sm:text-base">{word.meaning}</p>
        </div>,
        document.body,
      )}
    </>
  );
}

/** Plain text and words with their reading over them, and their meaning on a tap where the dictionary has one. `spaced`: a hair between words. */
function Rubies({ parts, spaced = false }: { parts: Segment[]; spaced?: boolean }) {
  return (
    <>
      {parts.map((p, i) => ("text" in p ? <span key={i}>{p.text}</span>
        : p.meaning ? <MeaningWord key={i} word={p} spaced={spaced} />
        : <ruby key={i} className={spaced ? "mx-px" : undefined}><Reading word={p} /></ruby>))}
    </>
  );
}

/** Japanese text with furigana over the words the dictionary knows; the meaning on a tap. */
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
