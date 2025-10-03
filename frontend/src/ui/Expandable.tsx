import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDownIcon } from '@heroicons/react/24/outline';

interface ExpandableProps {
  children: React.ReactNode;
  className?: string;
  label?: string;
  headerClassName?: string;
  defaultExpanded?: boolean;
}

export default function Expandable({
  children,
  className = '',
  label = 'Expandable',
  headerClassName = '',
  defaultExpanded
}: ExpandableProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  return (
    <div className={`
      w-full p-1 ${className} 
      border-slate-900 rounded-lg
    `}>
      {/* Clickable header row */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className={`
          sticky flex items-center justify-between w-full p-4 mb-2
          cursor-pointer bg-slate-900 border border-slate-700 transition-colors
          ${headerClassName}
        `}
      >
        <span className="font-medium text-gray-200">{label}</span>
        <motion.div
          animate={{ rotate: isExpanded ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="text-gray-200"
        >
          <ChevronDownIcon className="w-5 h-5" />
        </motion.div>
      </div>

      {/* Expandable content */}
      <motion.div
        initial={false}
        animate={{
          height: isExpanded ? 'auto' : 0,
          opacity: isExpanded ? 1 : 0,
        }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        style={{ overflow: 'visible' }}
        className="px-1"
      >
        {children}
      </motion.div>
    </div>
  );
};
