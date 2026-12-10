// The module's language: English (the default) or Japanese with furigana. F1 switches while the
// module is open, as in the old app; the toolbar has a button too (phones have no F1). Remembered
// on the device. The furigana dictionary loads the first time Japanese is shown.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Lang } from "../servants/filter";
import { buildIndex, segment, type FuriganaIndex } from "./furigana";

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
const loadDictionary = () => (dictionary ??= import("../data/furigana.json").then(m => buildIndex(m.default)));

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

/** Japanese text with furigana over the words the dictionary knows; the meaning on hover. */
export function JpText({ text }: { text: string }) {
  const { furigana } = useLang();
  const parts = useMemo(() => (furigana ? segment(text, furigana) : [{ text }]), [text, furigana]);
  return (
    // Room above each line for the readings, only where there are some.
    <span lang="ja" className={parts.some(p => "base" in p) ? "leading-[2.1]" : undefined}>
      {parts.map((p, i) => ("text" in p ? <span key={i}>{p.text}</span> : (
        <ruby key={i} title={p.meaning} className="mx-px">
          {p.base}<rt className="text-[0.62em] text-current opacity-70">{p.reading}</rt>
        </ruby>
      )))}
    </span>
  );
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

/** The EN / JP switch. */
export function LangSwitch() {
  const { lang, setLang } = useLang();
  return (
    <div className="inline-flex shrink-0 rounded-xl bg-white/[0.04] p-1" role="group" aria-label="Language (F1)" title="Language (F1)">
      {(["en", "jp"] as const).map(l => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
          className={`h-8 rounded-lg px-2.5 text-sm transition-colors ${lang === l ? "bg-white/[0.12] text-white" : "text-gray-400 hover:text-gray-200"}`}
        >
          {l === "en" ? "EN" : "JP"}
        </button>
      ))}
    </div>
  );
}
