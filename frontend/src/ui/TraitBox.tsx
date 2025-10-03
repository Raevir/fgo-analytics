import React from 'react';
import { Trait } from '@shared/types';
import { LocalizedName } from '../utils/localeUtils';
import { BorderWrapper } from './BorderWrapper';

interface TraitBoxProps {
  trait: Trait;
  locale?: 'en' | 'jp';
  className?: string;
  innerClassName?: string;
  children?: React.ReactNode;
}

const typeBorderColorMap = {
  BUFF: "bg-gradient-to-br from-emerald-400/20 to-green-600/30 backdrop-blur-sm border border-emerald-300/30 shadow-md shadow-emerald-500/20",
  DEBUFF: "bg-gradient-to-br from-purple-400/20 to-indigo-600/30 backdrop-blur-sm border border-purple-300/30 shadow-md shadow-purple-500/20",
  NEUTRAL: "bg-gradient-to-br from-slate-400/20 to-gray-600/30",
  ATTRIBUTE: "bg-gradient-to-br from-gray-200/20 to-slate-300/30 backdrop-blur-sm border border-slate-100/40 shadow-md shadow-slate-300/20",
  ALIGNMENT: "bg-gradient-to-br from-amber-200/25 to-yellow-500/30 backdrop-blur-sm border border-amber-300/40 shadow-md shadow-amber-400/20",
};

const getBorderWrapperClass = (traitType?: string): string => {
  if (traitType && typeBorderColorMap[traitType as keyof typeof typeBorderColorMap]) {
    return typeBorderColorMap[traitType as keyof typeof typeBorderColorMap];
  }
  return typeBorderColorMap.NEUTRAL;
};


const TraitBox: React.FC<TraitBoxProps> = ({
  trait,
  locale,
  className = '',
  innerClassName = '',
  children
}) => {
  const borderClass = getBorderWrapperClass(trait.type);

  const renderTraitLocale = (displayLocale: 'en' | 'jp', showBorderRadius = true) => (
    <div className={`flex items-center gap-2 hover:opacity-80 transition-colors bg-gray-800 ${innerClassName} text-gray-100 ${showBorderRadius ? 'rounded' : ''}`}>
      <LocalizedName
        text_en={trait.name_en}
        text_jp={trait.name_jp}
        text_jp_furigana={trait.name_jp_furigana}
        locale={displayLocale}
        className="px-2 py-1"
      />
      {trait.applies_to && (
        <span className="text-xs bg-black/50 rounded px-2 py-0.5 mr-1 border border-white/30 backdrop-blur-sm">
          {trait.applies_to}
        </span>
      )}
      {children}
    </div>
  );

  const renderTraitDouble = () => (
    <>
      <div className={`flex flex-col items-center gap-2 hover:opacity-80 transition-colors bg-gray-800 ${innerClassName} text-gray-100 rounded`}>
        <LocalizedName
          text_en={trait.name_en}
          text_jp={trait.name_jp}
          text_jp_furigana={trait.name_jp_furigana}
          locale={'en'}
          className="px-2 py-1"
        />
        <LocalizedName
          text_en={trait.name_en}
          text_jp={trait.name_jp}
          text_jp_furigana={trait.name_jp_furigana}
          locale={'jp'}
          className="px-2 py-1"
        />
      </div>
      {children}
    </>
  );

  return (
    <div className={`relative group ${className}`}>
      <BorderWrapper className={`${borderClass} rounded`}>
        {locale ? (
          renderTraitLocale(locale)
        ) : (
          renderTraitDouble()
        )}
      </BorderWrapper>
    </div>
  );
};

export default TraitBox;