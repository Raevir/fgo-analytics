import React from 'react';
import { Servant } from '@shared/types';
import { PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import { LocalizedName } from '../../utils/localeUtils';
import { BorderWrapper } from '../../ui/BorderWrapper';
import { HoverTooltip } from '../../ui/HoverTooltip';
import { HoverCard } from '../../ui/HoverCard';
import { BondCrystal } from '../../ui/BondCrystal';
import { getBondProgressPercentage } from '../../utils/bond';
import { useLocale } from '../../context/LocaleContext';
import { SERVANT_CLASSES } from '@shared/constants/classes';
import TraitBox from '../../ui/TraitBox';

interface ServantsTableProps {
  servants: Servant[];
  setEditedServant: (servant: Servant) => void;
  deleteServant: (id: number) => Promise<void>;
}

const ServantsTable: React.FC<ServantsTableProps> = ({ servants, setEditedServant, deleteServant }) => {
  const { locale } = useLocale();

  const confirmServantDelete = (servant: Servant) => {
    if (window.confirm(`Are you sure you want to delete ${servant.name_en}?`)) {
      deleteServant(servant.id);
    }
  };

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300">
      <table className="w-full border border-gray-700 rounded-lg">
        <thead className="bg-gray-700 sticky -top-0.5 z-50">
          <tr>
            <th className="px-4 py-3 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
              Servant
            </th>
            <th className="px-4 py-3 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
              Class
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Rarity
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Level
            </th>
            <th className="px-4 py-3 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
              Bond
            </th>
            <th className="px-4 py-3 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
              Cards
            </th>
            <th className="px-4 py-3 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
              Skills
            </th>
            <th className="px-4 py-3 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
              NP
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {servants.map((servant) => (
            <React.Fragment key={servant.id}>
              {/* 1st Row coherent with <th>  */}
              <tr className="border-b-1 border-gray-800">
                {/* Servant Column */}
                <td className="px-4 py-3">
                  <div className="flex items-center space-x-3">
                    {/* Servant Icon */}
                    <HoverTooltip
                      orientation='horizontal'
                      trigger={
                        <div className="w-20 h-20 rounded-lg overflow-hidden flex items-center justify-center">
                          {servant.icon_url ? (
                            <img
                              src={servant.icon_url}
                              alt={servant.name_en}
                              className="w-full h-full object-cover rounded-xl"
                            />
                          ) : null}
                        </div>
                      }
                      tooltip={
                        servant.portrait_url && (
                          <BorderWrapper
                            className="bg-gradient-to-tr from-blue-500 to-sky-500 rounded z-10"
                          >
                            <img
                              src={servant.portrait_url}
                              alt={servant.name_en}
                              className="w-full h-full object-cover"
                            />
                          </BorderWrapper>
                        )
                      }
                    />
                    {/* Servant Name */}
                    <div>
                      <HoverTooltip
                        trigger={
                          <LocalizedName
                            text_en={servant.name_en}
                            text_jp={servant.name_jp}
                            text_jp_furigana={servant.name_jp_furigana}
                            locale={locale}
                          />
                        }
                        tooltip={
                          <BorderWrapper
                            className="bg-gradient-to-tr from-blue-500 to-sky-500 rounded z-10"
                          >
                            <HoverCard
                              text_en={servant.name_en}
                              text_jp={servant.name_jp}
                              text_jp_furigana={servant.name_jp_furigana}
                            />
                          </BorderWrapper>
                        }
                      />
                      <div className="text-xs text-gray-400">
                        ID: {servant.external_id.toString().padStart(3, '0')}
                      </div>
                    </div>
                  </div>
                </td>

                {/* Class Column */}
                <td className="px-4 py-3 place-items-center">
                  {/* Class Icon */}
                  <div className={`${servant.is_grand ? 'w-16 h-16' : 'w-14 h-14'} rounded-lg overflow-hidden`}>
                    <img
                      src={servant.is_grand ? SERVANT_CLASSES[servant.class].grandIcon : SERVANT_CLASSES[servant.class].icon}
                      alt={servant.class}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </td>

                {/* Rarity Column */}
                <td className="px-4 py-3">
                  <div className="text-lg font-bold">
                    {servant.rarity}★
                  </div>
                </td>

                {/* Level Column */}
                <td className="px-4 py-3">
                  <span className="text-white font-medium">{servant.level}</span>
                </td>

                {/* Bond Column */}
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {/* Bond Level Text - on the left */}
                    <span className="text-white font-bold min-w-[20px] text-center drop-shadow-lg">
                      {servant.bond_level}
                    </span>

                    {/* Diamond-shaped Crystal */}
                    <BondCrystal
                      level={servant.bond_level}
                      progress={getBondProgressPercentage(servant.bond_level, servant.bond_exp)}
                    />

                    {/* Progress bar for levels 11-14 */}
                    {servant.bond_level >= 11 && servant.bond_level < 15 && (
                      <div className="flex-1 max-w-xs">
                        <div className="text-xs text-white mb-1 drop-shadow-md">
                          {servant.bond_exp.toLocaleString()} EXP
                        </div>
                        <div className="w-full bg-gray-800 rounded-full h-2 shadow-inner">
                          <div
                            className="h-2 rounded-full transition-all duration-500 bg-gradient-to-r from-gold via-amber-400 to-amber-300 shadow-lg"
                            style={{
                              width: `${getBondProgressPercentage(servant.bond_level, servant.bond_exp)}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Max bond indicator */}
                    {servant.bond_exp === 0 && (
                      <span className="font-bold text-sm drop-shadow-lg bg-gradient-to-r from-amber-600 to-amber-400 bg-clip-text text-transparent">
                        MAX
                      </span>
                    )}
                  </div>
                </td>

                {/* TODO */}
                {/* Command Card Column */}
                <td className="px-4 py-3">
                  {/* <div className='flex items-center'>
                    {Array.from({ length: 5 }, (_, i) => (
                      <div
                        key={i}
                        className="w-20 h-20 rounded-lg overflow-hidden flex items-center justify-center hover:scale-110 transition duration-300"
                      >
                        <img
                          src={"/media/icons/np/Arts.webp"}
                          alt={`CC_ICON_${i}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div> */}
                </td>

                {/* Skills Column */}
                <td className="px-4 py-3">
                  <div className="flex flex-col items-center w-fit">

                    {/* Regular Skills (3 columns) */}
                    <div className='grid grid-cols-3 gap-5'>
                      {[1, 2, 3].map((pos) => {
                        const skillsAtPos = servant.skills?.filter((s) => s.position === pos) ?? [];

                        return skillsAtPos.length > 0 && (
                          <div
                            key={pos} className="flex flex-col gap-y-2 items-center"
                          >
                            {skillsAtPos.map((skill) => (
                              <HoverTooltip
                                key={skill.id}
                                trigger={
                                  <div className="relative w-11 h-11 overflow-hidden flex items-center justify-center hover:scale-110 rounded transition duration-300">
                                    <img
                                      src={skill.icon_url}
                                      alt="SKILL_ICON"
                                      className="w-full h-full object-cover"
                                    />
                                    {skill.level !== 0 && (
                                      <div className={`
                                        absolute bottom-1 left-1 cursor-default transform -translate-x-1/4 translate-y-1/4 z-10
                                        text-lg font-bold [-webkit-text-stroke:1px_black] [text-shadow:0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000]
                                        ${skill.upgrade === 1 ? "text-maize" : skill.upgrade === 2 ? "text-safety-orange" : "text-platinum"} 
                                      `}>
                                        {skill.level}
                                      </div>
                                    )}
                                  </div>
                                }
                                tooltip={
                                  <BorderWrapper className="bg-gradient-to-tr from-blue-500 to-sky-500 rounded z-10">
                                    <HoverCard
                                      text_en={skill.name_en}
                                      text_jp={skill.name_jp}
                                      text_jp_furigana={skill.name_jp_furigana}
                                      text_2_en={skill.description_en}
                                      text_2_jp={skill.description_jp}
                                      text_2_jp_furigana={skill.description_jp_furigana}
                                      imageURL={skill.icon_url}
                                      traits={skill.traits}
                                      imageOverlay={
                                        skill.level !== 0 ? (
                                          <div className={`
                                            absolute bottom-2 left-2 transform -translate-x-1/4 translate-y-1/4 z-10
                                            text-2xl font-bold [-webkit-text-stroke:1px_black] [text-shadow:0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000]
                                            ${skill.upgrade === 1 ? "text-maize" : skill.upgrade === 2 ? "text-safety-orange" : "text-platinum"} 
                                          `}>
                                            {skill.level}
                                          </div>
                                        ) : undefined
                                      }
                                      cardOverlay={
                                        <div className={`
                                          absolute top-2 right-2 transform -translate-y-1/4 z-10
                                          text-2xl font-bold text-white
                                        `}>
                                          CD: {skill.cooldown}
                                        </div>
                                      }
                                    />
                                  </BorderWrapper>
                                }
                              />
                            ))}
                          </div>
                        );
                      })}
                    </div>

                    <div className="w-full border-t mb-2 mt-1 border-gray-600" />

                    {/* Append Skills (5 columns) */}
                    <div className="grid grid-cols-5 gap-1">
                      {servant.append_skills?.slice().sort((a, b) => a.position - b.position).map((appendSkill) => (
                        <HoverTooltip
                          key={appendSkill.id}
                          trigger={
                            <div className="relative w-8 h-8 overflow-hidden flex items-center justify-center hover:scale-105 rounded transition duration-300">
                              <img
                                src={appendSkill.icon_url}
                                alt={`APPEND_${appendSkill.position}`}
                                className={`
                                  w-full h-full object-cover
                                  ${appendSkill.level === 0 && "saturate-0 opacity-25"}
                                `}
                              />
                              {appendSkill.level !== 0 && (
                                <div className={`
                                  absolute bottom-1 left-1 cursor-default transform -translate-x-1/4 translate-y-1/4 z-10
                                  font-bold text-white [-webkit-text-stroke:1px_black] [text-shadow:0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000]
                                `}>
                                  {appendSkill.level}
                                </div>
                              )}
                            </div>
                          }
                          tooltip={
                            <BorderWrapper className="bg-gradient-to-tr from-blue-500 to-sky-500 rounded z-10">
                              <HoverCard
                                text_en={appendSkill.name_en}
                                text_jp={appendSkill.name_jp}
                                text_jp_furigana={appendSkill.name_jp_furigana}
                                text_2_en={appendSkill.description_en}
                                text_2_jp={appendSkill.description_jp}
                                text_2_jp_furigana={appendSkill.description_jp_furigana}
                                imageURL={appendSkill.icon_url}
                                imageOverlay={
                                  appendSkill.level !== 0 ? (
                                    <div className={`
                                      absolute bottom-2 left-2 transform -translate-x-1/4 translate-y-1/4 z-10
                                      text-2xl font-bold text-white [-webkit-text-stroke:1px_black] [text-shadow:0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000]
                                    `}>
                                      {appendSkill.level}
                                    </div>
                                  ) : undefined
                                }
                              />
                            </BorderWrapper>
                          }
                        />
                      ))}
                    </div>
                  </div>
                </td>

                {/* Noble Phantasm Column */}
                <td className="px-4 py-3">
                  {servant.noble_phantasms?.map((np, index) => (
                    <div
                      key={index}
                      className="flex items-center space-x-3"
                    >
                      <HoverTooltip
                        trigger={
                          <div className="w-20 h-20 rounded-lg overflow-hidden flex items-center justify-center hover:scale-110 transition duration-300">
                            <img
                              src={np.icon_url}
                              alt="NP_ICON"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        }
                        tooltip={
                          <BorderWrapper
                            className="bg-gradient-to-tr from-blue-500 to-sky-500 rounded z-10"
                          >
                            <HoverCard
                              text_en={np.name_en}
                              text_jp={np.name_jp}
                              text_jp_furigana={np.name_jp_furigana}
                              text_2_en={np.description_en}
                              text_2_jp={np.description_jp}
                              text_2_jp_furigana={np.description_jp_furigana}
                              imageURL={np.icon_url}
                              traits={np.traits}
                            />
                          </BorderWrapper>
                        }
                      />
                    </div>
                  ))}
                </td>

                {/* Actions Column */}
                <td className="px-4 py-3">
                  <div className="flex space-x-2">
                    <button
                      onClick={() => setEditedServant(servant)}
                      className="p-2 text-blue-400 hover:text-blue-300 hover:bg-blue-900/20 rounded transition-colors"
                      title="Edit servant"
                    >
                      <PencilIcon className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => confirmServantDelete(servant)}
                      className="p-2 text-red-400 hover:text-red-300 hover:bg-red-900/20 rounded transition-colors"
                      title="Delete servant"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>

              {/* 2nd Row */}
              <tr className='border-b-1 border-gray-600'>
                <td className='px-4 py-3' colSpan={8}>
                  <div className="flex flex-wrap items-center">
                    {/* Passive Skills */}
                    <div className="w-1/2 p-2">
                      {servant.skills && servant.skills
                        .filter((s) => s.position === 0)
                        .map((skill) => (
                          <HoverTooltip
                            key={skill.id}
                            trigger={
                              <div className="relative w-15 h-15 overflow-hidden flex items-center justify-center hover:scale-110 rounded transition duration-300">
                                <img
                                  src={skill.icon_url}
                                  alt="SKILL_ICON"
                                  className="w-full h-full object-cover"
                                />
                                {skill.level !== 0 && (
                                  <div className={`
                                    absolute bottom-1 left-1 cursor-default transform -translate-x-1/4 translate-y-1/4 z-10
                                    text-lg font-bold [-webkit-text-stroke:1px_black] [text-shadow:0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000]
                                    ${skill.upgrade === 1 ? "text-maize" : skill.upgrade === 2 ? "text-safety-orange" : "text-platinum"} 
                                  `}>
                                    {skill.level}
                                  </div>
                                )}
                              </div>
                            }
                            tooltip={
                              <BorderWrapper className="bg-gradient-to-tr from-blue-500 to-sky-500 rounded z-10">
                                <HoverCard
                                  text_en={skill.name_en}
                                  text_jp={skill.name_jp}
                                  text_jp_furigana={skill.name_jp_furigana}
                                  text_2_en={skill.description_en}
                                  text_2_jp={skill.description_jp}
                                  text_2_jp_furigana={skill.description_jp_furigana}
                                  imageURL={skill.icon_url}
                                  traits={skill.traits}
                                  imageOverlay={
                                    skill.level !== 0 ? (
                                      <div className={`
                                        absolute bottom-2 left-2 transform -translate-x-1/4 translate-y-1/4 z-10
                                        text-2xl font-bold [-webkit-text-stroke:1px_black] [text-shadow:0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000,0_0_3px_#000]
                                        ${skill.upgrade === 1 ? "text-maize" : skill.upgrade === 2 ? "text-safety-orange" : "text-platinum"} 
                                      `}>
                                        {skill.level}
                                      </div>
                                    ) : undefined
                                  }
                                  cardOverlay={
                                    <div className={`
                                      absolute top-2 right-2 transform -translate-y-1/4 z-10
                                      text-2xl font-bold text-white
                                    `}>
                                      CD: {skill.cooldown}
                                    </div>
                                  }
                                />
                              </BorderWrapper>
                            }
                          />
                        ))
                      }
                    </div>

                    {/* Servant Traits */}
                    {servant.traits && servant.traits.length > 0 && (
                      <div className="w-1/2 p-2">
                        <div className="flex flex-wrap gap-1">
                          {servant.traits.map((trait, index) => (
                            <div key={index} className="relative group">
                              <HoverTooltip
                                key={index}
                                trigger={
                                  <TraitBox
                                    trait={trait}
                                    locale={locale}
                                  />
                                }
                                tooltip={
                                  <BorderWrapper
                                    className="bg-gradient-to-tr from-blue-500 to-sky-500 rounded z-10"
                                  >
                                    <HoverCard
                                      text_en={trait.name_en}
                                      text_jp={trait.name_jp}
                                      text_jp_furigana={trait.name_jp_furigana}
                                      text_2_en={trait.description_en}
                                      text_2_jp={trait.description_jp}
                                      text_2_jp_furigana={trait.description_jp_furigana}
                                    />
                                  </BorderWrapper>
                                }
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default ServantsTable;