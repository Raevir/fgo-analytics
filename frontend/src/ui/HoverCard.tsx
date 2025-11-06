import { Trait, KanjiReading } from '@shared/types';
import { LocalizedName } from '../utils/localeUtils';
import TraitBox from './TraitBox';

export const HoverCard: React.FC<{
  text_en: string;
  text_jp: string | undefined;
  text_jp_furigana: KanjiReading[] | undefined
  text_2_en?: string | undefined;
  text_2_jp?: string | undefined;
  text_2_jp_furigana?: KanjiReading[] | undefined
  imageURL?: string;
  traits?: Trait[];
  imageOverlay?: React.ReactNode | undefined;
  topRightContent?: React.ReactNode | undefined;
}> = ({
  text_en,
  text_jp,
  text_jp_furigana,
  text_2_en,
  text_2_jp,
  text_2_jp_furigana,
  imageURL,
  traits,
  imageOverlay,
  topRightContent
}) => {
    return (
      <div className='bg-gray-900'>
        {/* Image and Names Section */}
        <div className="flex p-2">
          {imageURL && (
            <div className="relative w-16 h-16 mr-3">
              <img
                src={imageURL}
                alt="NP_ICON"
                loading="lazy"
                className="w-full h-full rounded-md object-cover border border-gray-700"
              />
              {imageOverlay}
            </div>
          )}

          <div className="flex-1">
            <p className="text-lg font-semibold mb-1">{text_en}</p>
            <LocalizedName
              text_jp={text_jp}
              text_jp_furigana={text_jp_furigana}
              locale={'jp'}
            />
          </div>

          {topRightContent && (
            <div className="shrink-0 ml-2">
              {topRightContent}
            </div>
          )}
        </div>
        
        {/* Additional Text Content Section */}
        {text_2_en && (
          <div className="flex p-2">
            <div>
              <p className="text-base mb-1">{text_2_en}</p>
              <LocalizedName
                text_jp={text_2_jp}
                text_jp_furigana={text_2_jp_furigana}
                locale={'jp'}
              />
            </div>
          </div>
        )}

        {/* Traits Section */}
        {traits && traits.length > 0 && (
          <div className="px-4 py-3 flex flex-wrap gap-1">
            {traits.map((trait, index) => (
              <div key={index} className="relative group">
                <TraitBox
                  trait={trait}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };