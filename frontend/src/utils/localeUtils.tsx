import { KanjiReading } from "@shared/types";

export const applyFurigana = (
  characters: string,
  furiganaData: KanjiReading[]
): JSX.Element => {
  let output: JSX.Element[] = [];
  let cursor = 0;
  furiganaData.map((item, index) => {
    const { kanji, reading } = item;
    if (cursor < characters.indexOf(kanji, cursor)) {
      const plainText = characters.slice(cursor, characters.indexOf(kanji, cursor));
      output.push(<span key={`plain-${index}`}>{plainText}</span>);
      cursor += plainText.length;
    }

    output.push(
      <span className="mx-0.5" key={`kanji-${index}`}>
        <ruby>
          {kanji}
          <rt className="mb-0.5 text-base text-current opacity-70">
            {reading}
          </rt>
        </ruby>
      </span>
    );

    cursor += kanji.length;
  });

  if (cursor < characters.length) {
    output.push(<span key="rest">{characters.slice(cursor)}</span>);
  }

  return <div className="text-lg" style={{ textShadow: '2px 2px 4px rgba(0,0,0,0.8), -2px -2px 4px rgba(0,0,0,0.8), 2px -2px 4px rgba(0,0,0,0.8), -2px 2px 4px rgba(0,0,0,0.8)' }}>{output}</div>;
};

export const LocalizedName: React.FC<{
  text_en?: string;
  text_jp?: string;
  text_jp_furigana?: KanjiReading[];
  locale: 'en' | 'jp';
  className?: string;
}> = ({
  text_en,
  text_jp,
  text_jp_furigana,
  locale,
  className = ''
}) => {
    if (locale === 'jp' && text_jp) {
      if (text_jp_furigana) {
        return (
          <div className={`${className}`}>
            {applyFurigana(text_jp, text_jp_furigana)}
          </div>
        );
      }
      return (
        <div className={`text-lg ${className}`} style={{ textShadow: '2px 2px 4px rgba(0,0,0,0.8), -2px -2px 4px rgba(0,0,0,0.8), 2px -2px 4px rgba(0,0,0,0.8), -2px 2px 4px rgba(0,0,0,0.8)' }}>
          {text_jp}
        </div>
      );
    }

    return (
      <div className={`${className}`} style={{ textShadow: '2px 2px 4px rgba(0,0,0,0.8), -2px -2px 4px rgba(0,0,0,0.8), 2px -2px 4px rgba(0,0,0,0.8), -2px 2px 4px rgba(0,0,0,0.8)' }}>
        {text_en ? text_en : ""}
      </div>
    );
  };