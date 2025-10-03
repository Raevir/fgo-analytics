import React, { useCallback } from "react";
import { Skill, Servant, Trait } from "@shared/types";
import TraitSelect from "../../ui/TraitSelect";
import KanjiReadingFields from "../utils/KanjiReadingFields";
import CustomSelect, { SelectOption } from "../../ui/CustomSelect";
import Expandable from "../../ui/Expandable";
import { PlusIcon } from '@heroicons/react/24/outline';

interface SkillsFormProps {
  form: Partial<Servant>;
  setForm: React.Dispatch<React.SetStateAction<Partial<Servant>>>;
  errors: Record<string, string>;
  skillIcons: SelectOption[];
}

const SkillsForm: React.FC<SkillsFormProps> = ({
  form,
  setForm,
  errors,
  skillIcons

}) => {
  const emptySkill: Skill = {
    servant_id: form.id,
    name_en: "",
    name_jp: "",
    name_jp_furigana: [],
    description_en: "",
    description_jp: "",
    description_jp_furigana: [],
    position: 1,
    cooldown: 1,
    level: 1,
    upgrade: 0,
    icon_url: ''
  };

  const skills = form.skills || [emptySkill];

  const updateField = useCallback(
    (index: number, field: keyof Skill, value: any) => {
      setForm((prev) => {
        const updatedSkills = [...(prev.skills || [])];
        updatedSkills[index] = { ...updatedSkills[index], [field]: value };
        return { ...prev, skills: updatedSkills };
      });
    },
    [setForm]
  );

  const traitSelect = (index: number, trait: Trait) => {
    setForm(prevForm => {
      const skills = [...(prevForm.skills || [])];
      const target = skills[index];
      skills[index] = {
        ...target,
        traits: [...(target.traits || []), trait],
      };
      return { ...prevForm, skills: skills };
    });
  };

  const traitRemove = (index: number, traitId: number) => {
    setForm(prevForm => {
      const skills = [...(prevForm.skills || [])];
      const target = skills[index];
      skills[index] = {
        ...target,
        traits: (target.traits || []).filter(t => t.id !== traitId),
      };
      return { ...prevForm, skills: skills };
    });
  };

  const addSkill = () => {
    setForm(prev => {
      return {
        ...prev,
        skills: [...(prev.skills || []), emptySkill],
      };
    });
  };

  const removeSkill = (index: number) => {
    if (window.confirm("Are you sure you want to remove this Skill?")) {
      setForm((prev) => {
        const updatedSkills = [...(prev.skills || [])];
        updatedSkills.splice(index, 1);
        return { ...prev, skills: updatedSkills };
      });
    }
  };

  return (
    <>
      <div className="flex justify-end items-center mb-4">
        <button
          onClick={addSkill}
          className="flex items-center px-3 py-2 z-8 bg-emerald-700 hover:bg-emerald-600 rounded-lg text-sm cursor-pointer"
        >
          <PlusIcon className="h-4 w-4 mr-1" strokeWidth={2} />
          Add Skill
        </button>
      </div>

      {skills.map((skill, index) => (
        <Expandable
          label={skill.name_en || ""}
          key={index}
          className="mb-2"
          headerClassName="z-8 !bg-gray-900 !border-1 !border-slate-600"
        >
          <div className="flex justify-end items-center mb-3">
            <button
              onClick={() => removeSkill(index)}
              className="px-3 py-2 z-8 bg-rose-800 hover:bg-rose-700 rounded-lg text-sm"
            >
              ✕ Remove Skill
            </button>
          </div>

          {/* Name Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm mb-1">English Name</label>
              <input
                value={skill.name_en || ""}
                onChange={(e) => updateField(index, "name_en", e.target.value)}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`skill_name_en_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
              />
              {errors[`skill_name_en_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`skill_name_en_${index}`]}
                </span>
              )}
            </div>

            <div>
              <label className="block text-sm mb-1">Japanese Name</label>
              <input
                value={skill.name_jp || ""}
                onChange={(e) => updateField(index, "name_jp", e.target.value)}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`skill_name_jp_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
              />
              {errors[`skill_name_jp_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`skill_name_jp_${index}`]}
                </span>
              )}
            </div>
          </div>


          {/* Name Kanji Readings */}
          <KanjiReadingFields
            readings={skill.name_jp_furigana || []}
            onChange={(updated) => updateField(index, "name_jp_furigana", updated)}
          />

          {/* Description Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm mb-1">English Description</label>
              <textarea
                value={skill.description_en || ""}
                onChange={(e) => updateField(index, "description_en", e.target.value)}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`skill_description_en_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
                rows={2}
              />
              {errors[`skill_description_en_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`skill_description_en_${index}`]}
                </span>
              )}
            </div>

            <div>
              <label className="block text-sm mb-1">Japanese Description</label>
              <textarea
                value={skill.description_jp || ""}
                onChange={(e) => updateField(index, "description_jp", e.target.value)}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`skill_description_jp_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
                rows={2}
              />
              {errors[`skill_description_jp_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`skill_description_jp_${index}`]}
                </span>
              )}
            </div>
          </div>


          {/* Description Kanji Readings */}
          <KanjiReadingFields
            readings={skill.description_jp_furigana || []}
            onChange={(updated) => updateField(index, "description_jp_furigana", updated)}
          />

          {/* Other Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            {/* Position */}
            <div>
              <label htmlFor="position" className="block text-sm mb-1">Position</label>
              <input
                id="position"
                type="number"
                min={0}
                max={5}
                value={skill.position || 0}
                onChange={(e) => updateField(index, "position", parseInt(e.target.value))}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`skill_position_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
              />
              {errors[`skill_position_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`skill_position_${index}`]}
                </span>
              )}
            </div>

            {/* Cooldown */}
            <div>
              <label htmlFor="cooldown" className="block text-sm mb-1">Cooldown</label>
              <input
                id="cooldown"
                type="number"
                min={0}
                max={5}
                value={skill.cooldown || 0}
                onChange={(e) => updateField(index, "cooldown", parseInt(e.target.value))}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`skill_cooldown_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
              />
              {errors[`skill_cooldown_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`skill_cooldown_${index}`]}
                </span>
              )}
            </div>

            {/* Level */}
            <div>
              <label htmlFor="level" className="block text-sm mb-1">Level</label>
              <input
                id="level"
                type="number"
                min={1}
                max={5}
                value={skill.level || 1}
                onChange={(e) => updateField(index, "level", parseInt(e.target.value))}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`skill_level_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
              />
              {errors[`skill_level_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`skill_level_${index}`]}
                </span>
              )}
            </div>

            {/* Upgrade */}
            <div>
              <label htmlFor="upgrade" className="block text-sm mb-1">Upgrade</label>
              <input
                id="upgrade"
                type="number"
                min={0}
                max={5}
                value={skill.upgrade || 0}
                onChange={(e) => updateField(index, "upgrade", parseInt(e.target.value))}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`skill_upgrade_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
              />
              {errors[`skill_upgrade_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`skill_upgrade_${index}`]}
                </span>
              )}
            </div>

            {/* Icon select*/}
            <div>
              <label className="block text-sm mb-1">Icon</label>
              <CustomSelect
                value={skill.icon_url}
                onChange={(val) => updateField(index, "icon_url", val)}
                options={skillIcons}
                placeholder="Select icon url"
              />
            </div>
          </div>

          {/* Traits */}
          <div>
            <label className="block text-sm mb-1">
              Traits
            </label>
            <TraitSelect
              junction="skill"
              selectedTraits={skill.traits || []}
              traitSelect={(trait) => traitSelect(index, trait)}
              traitRemove={(traitId) => traitRemove(index, traitId)}
              placeholder="Search traits..."
              className="mb-4"
            />
          </div>

        </Expandable>
      ))}
    </>
  );
};

export default SkillsForm;
