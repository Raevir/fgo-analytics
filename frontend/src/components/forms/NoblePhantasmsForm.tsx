import React, { useCallback } from "react";
import { NoblePhantasm, Servant, Trait } from "@shared/types";
import TraitSelect from "../../ui/TraitSelect";
import KanjiReadingFields from "../utils/KanjiReadingFields";
import Expandable from "../../ui/Expandable";
import { PlusIcon } from '@heroicons/react/24/outline';

interface NoblePhantasmsFormProps {
  form: Partial<Servant>;
  setForm: React.Dispatch<React.SetStateAction<Partial<Servant>>>;
  errors: Record<string, string>;
}

const NoblePhantasmsForm: React.FC<NoblePhantasmsFormProps> = ({
  form,
  setForm,
  errors

}) => {
  const emptyNoblePhantasm: NoblePhantasm = {
    servant_id: form.id,
    name_en: "",
    name_jp: "",
    name_jp_furigana: [],
    description_en: "",
    description_jp: "",
    description_jp_furigana: [],
    level: 1,
    upgrade: 0,
    traits: []
  };

  const noblePhantasms = form.noble_phantasms || [emptyNoblePhantasm];

  const updateField = useCallback(
    (index: number, field: keyof NoblePhantasm, value: any) => {
      setForm((prev) => {
        const updatedNPs = [...(prev.noble_phantasms || [])];
        updatedNPs[index] = { ...updatedNPs[index], [field]: value };
        return { ...prev, noble_phantasms: updatedNPs };
      });
    },
    [setForm]
  );

  const traitSelect = (index: number, trait: Trait) => {
    setForm(prevForm => {
      const noblePhantasms = [...(prevForm.noble_phantasms || [])];
      const target = noblePhantasms[index];
      noblePhantasms[index] = {
        ...target,
        traits: [...(target.traits || []), trait],
      };
      return { ...prevForm, noble_phantasms: noblePhantasms };
    });
  };

  const traitRemove = (index: number, traitId: number) => {
    setForm(prevForm => {
      const noblePhantasms = [...(prevForm.noble_phantasms || [])];
      const target = noblePhantasms[index];
      noblePhantasms[index] = {
        ...target,
        traits: (target.traits || []).filter(t => t.id !== traitId),
      };
      return { ...prevForm, noble_phantasms: noblePhantasms };
    });
  };

  const addNoblePhantasm = () => {
    setForm(prev => {
      return {
        ...prev,
        noble_phantasms: [...(prev.noble_phantasms || []), emptyNoblePhantasm],
      };
    });
  };

  const removeNoblePhantasm = (index: number) => {
    if (window.confirm("Are you sure you want to remove this Noble Phantasm?")) {
      setForm((prev) => {
        const updatedNPs = [...(prev.noble_phantasms || [])];
        updatedNPs.splice(index, 1);
        return { ...prev, noble_phantasms: updatedNPs };
      });
    }
  };

  return (
    <>
      <div className="flex justify-end mb-4">
        <button
          onClick={addNoblePhantasm}
          className="flex items-center px-3 py-2 z-8 bg-emerald-700 rounded-lg hover:bg-emerald-600 text-sm cursor-pointer"
        >
          <PlusIcon className="h-4 w-4 mr-1" strokeWidth={2} />
          Add Noble Phantasm
        </button>
      </div>

      {noblePhantasms.map((np, index) => (
        <Expandable
          label={np.name_en || ""}
          key={index}
          className="mb-2"
          headerClassName="z-8 !bg-gray-900 !border-1 !border-slate-600"
        >
          <div className="flex justify-end items-center mb-3">
            <button
              onClick={() => removeNoblePhantasm(index)}
              className="px-3 py-2 z-8 bg-rose-800 hover:bg-rose-700 rounded-lg text-sm"
            >
              ✕ Remove Noble Phantasm
            </button>
          </div>

          {/* Name Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm mb-1">English Name</label>
              <input
                value={np.name_en || ""}
                onChange={(e) => updateField(index, "name_en", e.target.value)}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`np_name_en_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
              />
              {errors[`np_name_en_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`np_name_en_${index}`]}
                </span>
              )}
            </div>

            <div>
              <label className="block text-sm mb-1">Japanese Name</label>
              <input
                value={np.name_jp || ""}
                onChange={(e) => updateField(index, "name_jp", e.target.value)}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`np_name_jp_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
              />
              {errors[`np_name_jp_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`np_name_jp_${index}`]}
                </span>
              )}
            </div>
          </div>


          {/* Name Kanji Readings */}
          <KanjiReadingFields
            readings={np.name_jp_furigana || []}
            onChange={(updated) => updateField(index, "name_jp_furigana", updated)}
          />

          {/* Description Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm mb-1">English Description</label>
              <textarea
                value={np.description_en || ""}
                onChange={(e) => updateField(index, "description_en", e.target.value)}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`np_description_en_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
                rows={2}
              />
              {errors[`np_description_en_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`np_description_en_${index}`]}
                </span>
              )}
            </div>

            <div>
              <label className="block text-sm mb-1">Japanese Description</label>
              <textarea
                value={np.description_jp || ""}
                onChange={(e) => updateField(index, "description_jp", e.target.value)}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`np_description_jp_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
                rows={2}
              />
              {errors[`np_description_jp_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`np_description_jp_${index}`]}
                </span>
              )}
            </div>
          </div>


          {/* Description Kanji Readings */}
          <KanjiReadingFields
            readings={np.description_jp_furigana || []}
            onChange={(updated) => updateField(index, "description_jp_furigana", updated)}
          />

          {/* Other Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            {/* Level */}
            <div>
              <label htmlFor="level" className="block text-sm mb-1">Level</label>
              <input
                id="level"
                type="number"
                min={1}
                max={5}
                value={np.level || 1}
                onChange={(e) => updateField(index, "level", parseInt(e.target.value))}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`np_level_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
              />
              {errors[`np_level_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`np_level_${index}`]}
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
                value={np.upgrade || 0}
                onChange={(e) => updateField(index, "upgrade", parseInt(e.target.value))}
                className={`
                  px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                  ${errors[`np_upgrade_${index}`] ? 'border-red-500' : 'border-gray-600'}
                `}
              />
              {errors[`np_upgrade_${index}`] && (
                <span className="text-red-400 text-sm">
                  {errors[`np_upgrade_${index}`]}
                </span>
              )}
            </div>
          </div>

          {/* Traits */}
          <div>
            <label className="block text-sm mb-1">
              Traits
            </label>
            <TraitSelect
              junction="noble_phantasm"
              selectedTraits={np.traits || []}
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

export default NoblePhantasmsForm;
