import React, { useMemo } from 'react';
import { useLocale } from '../context/LocaleContext';
import { DictEntries } from '@shared/types';

const renderTextWithBreaks = (text: string): JSX.Element[] => {
  return text.split('\n').map((line, index) => (
    <React.Fragment key={index}>
      {line}
      {index < text.split('\n').length - 1 && <br />}
    </React.Fragment>
  ));
};

export const applyFurigana = (
  text: string,
  entries: DictEntries
): JSX.Element => {
  const isKana = (s: string) => /^(?:[\u3040-\u309F\u30A0-\u30FF\uFF66-\uFF9D\u30FC])+$/u.test(s);

  const renderLine = (line: string, lineKey: string) => {
    const output: JSX.Element[] = [];
    let indexInLine = 0;

    while (indexInLine < line.length) {
      let matched = false;

      for (const [term, info] of entries) {
        if (line.startsWith(term, indexInLine)) {
          const termCodepoints = Array.from(term);
          const readingParts = info.reading.includes('|')
            ? info.reading.split('|')
            : null;

          if (isKana(term)) {
            output.push(<span key={`${lineKey}-plain-${indexInLine}`}>{term}</span>);
          } else if (readingParts && readingParts.length === termCodepoints.length) {
            termCodepoints.forEach((char, idx) => {
              if (isKana(char)) {
                output.push(
                  <span key={`${lineKey}-plain-${indexInLine}-${idx}`}>{char}</span>
                );
              } else {
                output.push(
                  <span className="mx-0.5" key={`${lineKey}-ruby-${indexInLine}-${idx}`}>
                    <ruby title={info.meaning || undefined}>
                      {char}
                      <rt className="mb-0.5 text-base text-current opacity-70">{readingParts[idx]}</rt>
                    </ruby>
                  </span>
                );
              }
            });
          } else {
            output.push(
              <span className="mx-0.5" key={`${lineKey}-ruby-${indexInLine}`}>
                <ruby title={info.meaning || undefined}>
                  {term}
                  <rt className="mb-0.5 text-base text-current opacity-70">
                    {info.reading}
                  </rt>
                </ruby>
              </span>
            );
          }

          indexInLine += term.length;
          matched = true;
          break;
        }
      }

      if (!matched) {
        const start = indexInLine;
        indexInLine += 1;
        while (indexInLine < line.length) {
          let foundNext = false;
          for (const [term] of entries) {
            if (line.startsWith(term, indexInLine)) {
              foundNext = true;
              break;
            }
          }
          if (foundNext) break;
          indexInLine += 1;
        }
        output.push(<span key={`${lineKey}-plain-${start}`}>{line.slice(start, indexInLine)}</span>);
      }
    }

    return output;
  };

  const lines = text.split('\n');
  const lineElements: JSX.Element[] = [];
  lines.forEach((line, lineIndex) => {
    lineElements.push(<span key={`line-${lineIndex}`}>{renderLine(line, `l-${lineIndex}`)}</span>);
    if (lineIndex < lines.length - 1) {
      lineElements.push(<br key={`br-${lineIndex}`} />);
    }
  });

  return <div className="text-lg">{lineElements}</div>;
};

export const LocalizedName: React.FC<{
  text_en?: string;
  text_jp?: string;
  locale: 'en' | 'jp';
  className?: string;
}> = ({
  text_en,
  text_jp,
  locale,
  className = ''
}) => {
  const { sortedDictEntries } = useLocale();

  const jpContent = useMemo(() => {
    if (locale !== 'jp' || !text_jp) return null;

    if (sortedDictEntries) {
      return (
        <div
          style={{
            fontFamily: 'sans-serif, "Hiragino Kaku Gothic Pro", "ヒラギノ角ゴ Pro W3", "Meiryo", "メイリオ", "Osaka", "MS PGothic", arial, helvetica, sans-serif'
          }}
          className={`${className}`}
        >
          {applyFurigana(text_jp, sortedDictEntries)}
        </div>
      );
    }

    return (
      <div className={`text-lg ${className}`}>
        {renderTextWithBreaks(text_jp)}
      </div>
    );
  }, [locale, text_jp, sortedDictEntries, className]);

  const enContent = useMemo(() => {
    if (locale !== 'en') return null;
    return (
      <div className={`${className}`}>
        {text_en ? renderTextWithBreaks(text_en) : ""}
      </div>
    );
  }, [locale, text_en, className]);

  return (
    <div style={{ minHeight: '1em' }}>
      {jpContent || enContent || '⚠️NO CONTENT⚠️'}
    </div>
  )
};