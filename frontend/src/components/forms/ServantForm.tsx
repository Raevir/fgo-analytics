import React, { useCallback, useContext, useEffect, useState } from "react";
import { Servant, Trait } from "@shared/types";
import CustomSelect, { SelectOption } from "../../ui/CustomSelect";
import { ServantAPI } from "../../services/api";
import TraitSelect from "../../ui/TraitSelect";
import Expandable from "../../ui/Expandable";
import KanjiReadingFields from "../utils/KanjiReadingFields";
import NoblePhantasmsForm from "./NoblePhantasmsForm";
import SkillsForm from "./SkillsForm";
import { ToastContext } from "../ToastProvider";

import {
  SERVANT_CLASS_LIST,
  ServantClass,
} from "@shared/constants/classes";
import AppendSkillsForm from "./AppendSkillsForm";

interface ServantFormProps {
  servant?: Servant;
  setServant: (servant: Servant | null) => void;
  onSave: (data: Partial<Servant>, isUpdate: boolean) => Promise<void>;
}

const emptyServant: Partial<Servant> = {
  external_id: 0,
  name_en: "",
  name_jp: "",
  name_jp_furigana: [],
  class: ServantClass.SABER,
  rarity: 1,
  bond_level: 1,
  bond_exp: 0,
  level: 1
};

const ServantForm: React.FC<ServantFormProps> = ({
  servant,
  setServant,
  onSave
}) => {
  const { showToast } = useContext(ToastContext);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<Partial<Servant>>(emptyServant);
  const [icons, setIcons] = useState<SelectOption[]>([])
  const [portraits, setPortraits] = useState<SelectOption[]>([])

  const [skillIcons, setSkillIcons] = useState<SelectOption[]>([])


  // get icon data from api
  useEffect(() => {
    const getIcons = async () => {
      try {
        const response = await ServantAPI.getImages("icons/servant");
        setIcons(response.data.map((image: string, index: number) => ({
          key: image || `icon-${index}`,
          name: image.split("/").pop()?.replace(/\.[^/.]+$/, "") || "Unknown",
          icon: image
        })));
      } catch (err) {
        console.error('Error getting icons:', err);
      } finally {
      }
    };
    getIcons();
  }, []);

  // get portrait data from api
  useEffect(() => {
    const getPortraits = async () => {
      try {
        const response = await ServantAPI.getImages("portraits/servant");
        setPortraits(response.data.map((image: string, index: number) => ({
          key: image || `skill-${index}`,
          name: image.split("/").pop()?.replace(/\.[^/.]+$/, "") || "Unknown",
          icon: image
        })));
      } catch (err) {
        console.error('Error getting skill icons:', err);
      } finally {
      }
    };
    getPortraits();
  }, []);

  // get skill icon data from api
  useEffect(() => {
    const getSkillIcons = async () => {
      try {
        const response = await ServantAPI.getImages("icons/skill");
        setSkillIcons(response.data.map((image: string, index: number) => ({
          key: image || `skill-${index}`,
          name: image.split("/").pop()?.replace(/\.[^/.]+$/, "") || "Unknown",
          icon: image
        })));
      } catch (err) {
        console.error('Error getting skill icons:', err);
      } finally {
      }
    };
    getSkillIcons();
  }, []);

  // Remove scroll from main view
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // Set initial servant data to form hanlder
  useEffect(() => {
    if (servant) {
      setForm(servant);
    } else {
      setForm(emptyServant);
    }
  }, [servant]);

  // Keyboard navigation
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setServant(null);
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [setServant])

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!form.external_id) newErrors.external_id = "External ID is required";
    if (form.external_id && form.external_id < 1) newErrors.rarity = "Rarity must be > 0";
    if (!form.name_en?.trim()) newErrors.name_en = "English name is required";
    if (!form.name_jp?.trim()) newErrors.name_jp = "Japanese name is required";
    if (form.rarity && (form.rarity < 1 || form.rarity > 5)) newErrors.rarity = "Rarity must be 1-5";
    if (form.level && (form.level < 1 || form.level > 120)) newErrors.level = "Level must be 1-120";
    if (form.bond_level && (form.bond_level < 0 || form.bond_level > 15)) newErrors.bond_level = "Bond level must be 0-15";

    form.noble_phantasms?.forEach((np, i) => {
      if (!np.name_en?.trim()) newErrors[`np_name_en_${i}`] = "English name is required";
      if (!np.name_jp?.trim()) newErrors[`np_name_jp_${i}`] = "Japanese name is required";
      if (np.level && (np.level < 1 || np.level > 5)) newErrors[`np_level_${i}`] = "Level must be 1-5";
      if (np.upgrade && (np.upgrade < 0 || np.upgrade > 3)) newErrors[`np_upgrade_${i}`] = "Upgrade must be 0-3";
    });

    Object.entries(newErrors).forEach(([key, value]) => {
      showToast(`${key}: ${value}`, "warning")
    })

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const updateField = useCallback((field: keyof Servant, value: any) =>
    setForm((prev) => ({ ...prev, [field]: value })),
    []
  );

  const traitSelect = (trait: Trait) => {
    setForm(prevForm => ({
      ...prevForm,
      traits: [...(prevForm.traits || []), trait]
    }));
  };

  const traitRemove = (traitId: number) => {
    setForm(prevForm => ({
      ...prevForm,
      traits: (prevForm.traits || []).filter(t => t.id !== traitId)
    }));
  };

  const servantClassOptions: SelectOption[] = [
    ...SERVANT_CLASS_LIST.map(cls => ({
      key: cls.key,
      name: cls.name,
      icon: cls.icon
    })),
    ...SERVANT_CLASS_LIST.map(cls => ({
      key: `GRAND_${cls.key}` as ServantClass,
      name: `Grand ${cls.name}`,
      icon: cls.grandIcon
    }))
  ];

  const handleSave = async () => {
    if (!validateForm()) return;

    await onSave(form, Boolean(servant?.id));
    setServant(null);
  };

  return (
    <div className="fixed flex flex-col inset-0 z-50 bg-black/70 items-center justify-center p-4">
      <div className="relative bg-gray-800 z-40 text-white rounded-2xl shadow-2xl max-w-3xl w-full h-[90vh] flex flex-col">

        {/* Sticky Header */}
        <h2 className="sticky top-0 bg-gray-800 text-xl font-bold p-6 z-10">
          Servant Form
        </h2>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 pb-24">
          {/* Servant */}
          <Expandable
            label="Servant"
            headerClassName="z-9 top-0 border-2"
          >
            <>
              {/* Name Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="name_en" className="block text-sm mb-1">English Name</label>
                  <input
                    id="name_en"
                    value={form.name_en || ""}
                    onChange={(e) => updateField("name_en", e.target.value)}
                    className={`
                      px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                      ${errors["name_en"] ? 'border-red-500' : 'border-gray-600'}
                    `}
                  />
                  {errors.name_en && (
                    <span id="name_en_error" className="text-red-400 text-sm">
                      {errors.name_en}
                    </span>
                  )}
                </div>

                <div>
                  <label htmlFor="name_jp" className="block text-sm mb-1">Japanese Name</label>
                  <input
                    id="name_jp"
                    value={form.name_jp || ""}
                    onChange={(e) => updateField("name_jp", e.target.value)}
                    className={`
                      px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                      ${errors["name_jp"] ? 'border-red-500' : 'border-gray-600'}
                    `}

                  />
                  {errors.name_jp && (
                    <span id="name_jp_error" className="text-red-400 text-sm">
                      {errors.name_jp}
                    </span>
                  )}
                </div>

              </div>

              {/* Name Kanji Readings */}
              <KanjiReadingFields
                readings={form.name_jp_furigana || []}
                onChange={(updated) => updateField("name_jp_furigana", updated)}
              />

              {/* Other Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                {/* External ID */}
                <div>
                  <label htmlFor="external_id" className="block text-sm mb-1">External ID</label>
                  <input
                    id="external_id"
                    type="number"
                    min={1}
                    value={form.external_id || 1}
                    onChange={(e) => updateField("external_id", parseInt(e.target.value))}
                    className={`
                      px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                      ${errors["number"] ? 'border-red-500' : 'border-gray-600'}
                    `}
                  />
                  {errors.external_id && (
                    <span id="external_id_error" className="text-red-400 text-sm">
                      {errors.external_id}
                    </span>
                  )}
                </div>

                {/* Level */}
                <div>
                  <label htmlFor="level" className="block text-sm mb-1">Servant Level</label>
                  <input
                    id="level"
                    type="number"
                    min={1}
                    max={120}
                    value={form.level || 1}
                    onChange={(e) => updateField("level", parseInt(e.target.value))}
                    className={`
                      px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                      ${errors["level"] ? 'border-red-500' : 'border-gray-600'}
                    `}
                  />
                  {errors.level && (
                    <span id="level_error" className="text-red-400 text-sm">
                      {errors.level}
                    </span>
                  )}
                </div>

                {/* Class select with icons */}
                <div>
                  <label className="block text-sm mb-1">Class</label>
                  <CustomSelect
                    value={form.class as ServantClass}
                    onChange={(val) => updateField("class", val)}
                    options={servantClassOptions}
                    placeholder="Select a class"
                  />
                </div>

                {/* Rarity select*/}
                <div>
                  <label className="block text-sm mb-1">Rarity</label>
                  <CustomSelect<number>
                    value={form.rarity}
                    onChange={(val) => updateField("rarity", val)}
                    options={[5, 4, 3, 2, 1].map(r => ({
                      key: r,
                      name: `${r} ${'★'.repeat(r)}`
                    }))}
                    placeholder="Select rarity"
                  />
                </div>

                {/* Bond level */}
                <div>
                  <label htmlFor="bond_level" className="block text-sm mb-1">Bond Level</label>
                  <input
                    id="bond_level"
                    type="number"
                    min={1}
                    max={15}
                    value={form.bond_level || 1}
                    onChange={(e) => updateField("bond_level", parseInt(e.target.value))}
                    className={`
                      px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                      ${errors["bond_level"] ? 'border-red-500' : 'border-gray-600'}
                    `}
                  />
                  {errors.bond_level && (
                    <span id="bond_level_error" className="text-red-400 text-sm">
                      {errors.bond_level}
                    </span>
                  )}
                </div>

                {/* Bond EXP */}
                <div>
                  <label htmlFor="bond_exp" className="block text-sm mb-1">Bond Remaining EXP</label>
                  <input
                    id="bond_exp"
                    type="number"
                    value={form.bond_exp || 0}
                    onChange={(e) => updateField("bond_exp", parseInt(e.target.value))}
                    className={`
                      px-3 py-2 w-full rounded-lg bg-gray-700 border focus:outline-none focus:ring-2 focus:ring-gold
                      ${errors["bond_exp"] ? 'border-red-500' : 'border-gray-600'}
                    `}
                  />
                  {errors.bond_exp && (
                    <span id="bond_exp_error" className="text-red-400 text-sm">
                      {errors.bond_exp}
                    </span>
                  )}
                </div>

                {/* Icon select*/}
                <div>
                  <label className="block text-sm mb-1">Icon</label>
                  <CustomSelect
                    value={form.icon_url}
                    onChange={(val) => updateField("icon_url", val)}
                    options={icons}
                    placeholder="Select icon url"
                  />
                </div>

                {/* Portrait select*/}
                <div>
                  <label className="block text-sm mb-1">Portrait</label>
                  <CustomSelect
                    value={form.portrait_url}
                    onChange={(val) => updateField("portrait_url", val)}
                    options={portraits}
                    placeholder="Select portrait url"
                  />
                </div>
              </div>

              {/* Traits */}
              <div>
                <label className="block text-sm mb-1">
                  Traits
                </label>
                <TraitSelect
                  junction="servant"
                  selectedTraits={form.traits || []}
                  traitSelect={traitSelect}
                  traitRemove={traitRemove}
                  useApplyTo={true}
                  placeholder="Search traits..."
                  className="mb-4"
                />
              </div>
            </>
          </Expandable>

          {/* Noble Phantasms */}
          <Expandable
            label="Noble Phantasms"
            headerClassName="z-9 top-0 border-2"
          >
            <NoblePhantasmsForm
              form={form}
              setForm={setForm}
              errors={errors}
            />
          </Expandable>

          {/* Skills */}
          <Expandable
            label="Skills"
            headerClassName="z-9 top-0 border-2"
          >
            <SkillsForm
              form={form}
              setForm={setForm}
              errors={errors}
              skillIcons={skillIcons}
            />
          </Expandable>

          {/* Append Skills */}
          <Expandable
            label="Append Skills"
            headerClassName="z-9 top-0 border-2"
          >
            <AppendSkillsForm
              form={form}
              setForm={setForm}
              errors={errors}
            />
          </Expandable>

        </div>

        {/* Actions */}
        <div className="border-t-1 border-gray-700 bottom-0 bg-gray-800 p-4 flex gap-3 justify-end z-10">
          <button
            onClick={() => setServant(null)}
            className="px-4 py-2 bg-gray-600 rounded-lg hover:bg-gray-500 focus:outline-none focus:ring-2 focus:ring-gold"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-gold text-gray-900 font-semibold rounded-lg hover:bg-yellow-400"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};

export default ServantForm;
