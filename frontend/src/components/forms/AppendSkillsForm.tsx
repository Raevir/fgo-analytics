import React, { useCallback, useEffect, useState } from "react";
import { AppendSkill, Servant } from "@shared/types";
import AppendSkillSelect from "../../ui/AppendSkillSelect";
import Expandable from "../../ui/Expandable";
import { ServantAPI } from "../../services/api";

interface AppendSkillsFormProps {
  form: Partial<Servant>;
  setForm: React.Dispatch<React.SetStateAction<Partial<Servant>>>;
  errors: Record<string, string>;
}

const AppendSkillsForm: React.FC<AppendSkillsFormProps> = ({
  form,
  setForm,
  errors: _errors
}) => {
  const [allAppendSkills, setAllAppendSkills] = useState<AppendSkill[]>([]);
  const appendskills = form.append_skills || [];

  // get all append skills data from api
  useEffect(() => {
    const getAppendSkills = async () => {
      try {
        const response = await ServantAPI.getAppendSkills();
        const skillsWithLevel = (response.data || []).map(skill => ({
          ...skill,
          level: 0
        }));
        setAllAppendSkills(skillsWithLevel);
      } catch (err) {
        console.error('Error getting traits:', err);
      }
    };
    getAppendSkills();
  }, []);

  const getAppendSkillAtPosition = useCallback(
    (position: number): AppendSkill | null => {
      return (appendskills.find((s) => s.position === position) as AppendSkill | undefined) ?? null;
    },
    [appendskills]
  );

  const handleChange = (position: number, value: AppendSkill | null) => {
    setForm((prev) => {
      const updated = [...(prev.append_skills || [])];
      const idx = updated.findIndex((s) => s.position === position);
      if (value == null) {
        if (idx >= 0) updated.splice(idx, 1);
      } else {
        if (idx >= 0) {
          updated[idx] = { ...value, position };
        } else {
          updated.push({ ...value, position });
        }
      }
      return { ...prev, append_skills: updated };
    });
  };

  const handleLevelChange = (position: number, level: number) => {
    setForm((prev) => {
      const updated = [...(prev.append_skills || [])];
      const idx = updated.findIndex((s) => s.position === position);
      if (idx >= 0) {
        updated[idx] = { ...updated[idx], level };
        return { ...prev, append_skills: updated };
      }
      return prev;
    });
  };

  return (
    <div>
      {allAppendSkills.length > 0 && [1, 2, 3, 4, 5].map((pos) => (
        <Expandable
          label={`#${pos}`}
          key={pos}
          className="mb-2"
          headerClassName="z-8 !bg-gray-900 !border-1 !border-slate-600"
        >
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm mb-1">Append Skill</label>
              <AppendSkillSelect
                position={pos}
                value={getAppendSkillAtPosition(pos)}
                onChange={(val) => handleChange(pos, val)}
                allAppendSkills={allAppendSkills}
                placeholder={`Select append skill for position ${pos}`}
              />
            </div>
            <div>
              <label htmlFor={`append_level_${pos}`} className="block text-sm mb-1">Level</label>
              <input
                id={`append_level_${pos}`}
                type="number"
                min={0}
                max={10}
                value={getAppendSkillAtPosition(pos)?.level ?? 0}
                onChange={(e) => handleLevelChange(pos, parseInt(e.target.value) || 0)}
                className="px-3 py-2 w-full h-12 rounded-lg bg-gray-700 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-gold"
                disabled={!getAppendSkillAtPosition(pos)}
              />
            </div>
          </div>
        </Expandable>
      ))}
    </div>
  );
};

export default AppendSkillsForm;
