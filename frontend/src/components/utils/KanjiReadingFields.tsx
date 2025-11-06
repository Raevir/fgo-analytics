import React from "react";
import { KanjiReading } from "@shared/types";
import { XMarkIcon, PlusIcon } from '@heroicons/react/24/outline';

interface KanjiReadingFieldsProps {
  readings: KanjiReading[];
  onChange: (updated: KanjiReading[]) => void;
  isEditable?: boolean;
}

const KanjiReadingFields: React.FC<KanjiReadingFieldsProps> = ({
  readings,
  onChange,
  isEditable = true
}) => {
  const updateReading = (i: number, key: keyof KanjiReading, value: string) => {
    const updated = [...readings];
    updated[i] = { ...updated[i], [key]: value };
    onChange(updated);
  };

  const addReading = () => {
    onChange([...readings, { kanji: "", reading: "" }]);
  };

  const removeReading = (i: number) => {
    const updated = [...readings];
    updated.splice(i, 1);
    onChange(updated);
  };

  return (
    <div className="mt-2 mb-8">
      {isEditable && (
        <button
          type="button"
          onClick={addReading}
          className="flex items-center mb-3 px-2 py-1 bg-emerald-700 rounded-lg hover:bg-emerald-600 text-sm"
        >
          <PlusIcon className="h-4 w-4 mr-1" strokeWidth={2} />
          Add Reading
        </button>
      )}

      <div className="space-y-2">
        {readings.map((kr, i) => (
          <div key={i} className="flex gap-2 items-center">
            <input
              placeholder="漢字"
              value={kr.kanji}
              onChange={(e) => updateReading(i, "kanji", e.target.value)}
              className="px-3 py-2 w-24 rounded-lg bg-gray-700 border border-gray-600"
              disabled={!isEditable}
            />
            <input
              placeholder="Reading"
              value={kr.reading}
              onChange={(e) => updateReading(i, "reading", e.target.value)}
              className="px-3 py-2 w-24 rounded-lg bg-gray-700 border border-gray-600"
              disabled={!isEditable}
            />
            {isEditable && (
              <button
                type="button"
                onClick={() => removeReading(i)}
                className="text-red-400 hover:text-red-300 px-2"
              >
                <XMarkIcon className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default KanjiReadingFields;
