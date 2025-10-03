import { Fragment, useMemo } from "react";
import { Listbox, Transition } from "@headlessui/react";
import { ChevronUpDownIcon } from "@heroicons/react/20/solid";
import { AppendSkill } from "@shared/types";

interface AppendSkillSelectProps {
  position: number;
  value: AppendSkill | null | undefined;
  onChange: (value: AppendSkill | null) => void;
  allAppendSkills: AppendSkill[];
  placeholder?: string;
  className?: string;
}

export default function AppendSkillSelect({
  position,
  value,
  onChange,
  allAppendSkills,
  placeholder = "Select append skill",
  className = "",
}: AppendSkillSelectProps) {

  const optionsForPosition = useMemo(
    () => allAppendSkills.filter((s) => s.position === position),
    [allAppendSkills, position]
  );

  const selected = value ?? null;

  return (
    <div className={`w-full ${className}`}>
      <Listbox value={selected} onChange={onChange}>
        <div className="relative">
          <Listbox.Button className="relative w-full h-12 cursor-default rounded-lg bg-gray-700 py-2 pl-3 pr-10 text-left border border-gray-600 focus:outline-none focus:ring-2 focus:ring-gold sm:text-sm">
            <span className="flex items-center gap-2">
              {selected?.icon_url && (
                <img src={selected.icon_url} alt="" className="h-8 w-8" />
              )}
              <span className="block truncate text-base">
                {selected?.name_en || placeholder}
              </span>
            </span>
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
              <ChevronUpDownIcon className="h-5 w-5 text-gray-400" aria-hidden="true" />
            </span>
          </Listbox.Button>
          <Transition
            as={Fragment}
            leave="transition ease-in duration-100"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <Listbox.Options className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-lg bg-gray-800 py-1 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none sm:text-sm">
              {optionsForPosition.map((opt, index) => (
                <Listbox.Option
                  key={`${opt.id ?? opt.name_en}_${index}`}
                  className={({ active }) =>
                    `relative cursor-pointer select-none py-2 px-4 ${active ? "bg-gold text-gray-900" : "text-white"
                    }`
                  }
                  value={opt}
                >
                  {({ selected }) => (
                    <div className="flex items-center gap-2">
                      {opt.icon_url && (
                        <img src={opt.icon_url} alt="" className="h-6 w-6" />
                      )}
                      <span className={`block truncate text-base ${selected ? "font-semibold" : "font-normal"}`}>
                        {opt.name_en}
                      </span>
                    </div>
                  )}
                </Listbox.Option>
              ))}
            </Listbox.Options>
          </Transition>
        </div>
      </Listbox>
    </div>
  );
}


