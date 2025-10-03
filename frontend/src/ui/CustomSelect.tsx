import { Fragment, useMemo, useState } from "react";
import { Listbox, Transition } from "@headlessui/react";
import { ChevronUpDownIcon } from "@heroicons/react/20/solid";

export interface SelectOption<T = string> {
  key: T;
  name: string;
  icon?: string;
}

interface CustomSelectProps<T = string> {
  value: T | null | undefined;
  onChange: (value: T | null) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  className?: string;
}

export default function CustomSelect<T = string>({
  value,
  onChange,
  options,
  placeholder = "Select an option",
  className = "",
}: CustomSelectProps<T>) {
  const [query, setQuery] = useState("");
  const normalizedValue = value ?? null;
  const selectedOption = options.find(option => option.key === normalizedValue);

  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return options;
    return options.filter(o => o.name.toLowerCase().includes(normalizedQuery));
  }, [options, query]);

  return (
    <div className={`w-full ${className}`}>
      <Listbox value={normalizedValue} onChange={onChange}>
        {() => (
          <div className="relative">
            <Listbox.Button className="relative w-full h-12 cursor-default rounded-lg bg-gray-700 py-2 pl-3 pr-10 text-left border border-gray-600 focus:outline-none focus:ring-2 focus:ring-gold sm:text-sm">
              <span className="flex items-center gap-2">
                {selectedOption?.icon && (
                  <img src={selectedOption.icon} alt="" className="h-8 w-8" />
                )}
                <span className="block truncate text-base">
                  {selectedOption?.name || placeholder}
                </span>
              </span>
              <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
                <ChevronUpDownIcon
                  className="h-5 w-5 text-gray-400"
                  aria-hidden="true"
                />
              </span>
            </Listbox.Button>
            <Transition
              as={Fragment}
              leave="transition ease-in duration-100"
              leaveFrom="opacity-100"
              leaveTo="opacity-0"
              afterLeave={() => setQuery("")}
            >
              <Listbox.Options className="absolute z-10 mt-1 max-h-96 w-full overflow-auto rounded-lg bg-gray-800 py-1 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none sm:text-sm">
                <div className="sticky -top-1 z-11 bg-gray-800 p-2 border-b border-gray-700">
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="w-full rounded-md bg-gray-700 text-white placeholder-gray-400 px-3 py-2 text-sm outline-none ring-1 ring-inset ring-gray-600 focus:ring-2 focus:ring-gold"
                    placeholder="Search..."
                  />
                </div>
                {filteredOptions.length === 0 && (
                  <div className="px-4 py-3 text-sm text-gray-400">No results</div>
                )}
                {filteredOptions.map((option, index) => (
                  <Listbox.Option
                    key={`${option.key}_${index}`}
                    className={({ active }) =>
                      `relative cursor-pointer select-none py-2 px-4 ${active && "bg-gray-700"
                      }`
                    }
                    value={option.key}
                  >
                    {({ selected }) => (
                      <div className="flex items-center gap-2">
                        {option.icon && (
                          <img src={option.icon} alt="" className="h-6 w-6" />
                        )}
                        <span
                          className={`block truncate text-base ${selected ? "font-semibold" : "font-normal"
                            }`}
                        >
                          {option.name}
                        </span>
                      </div>
                    )}
                  </Listbox.Option>
                ))}
              </Listbox.Options>
            </Transition>
          </div>
        )}
      </Listbox>
    </div>
  );
}