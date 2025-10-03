export const BOND_EXP_REQUIREMENTS = {
	11: 1000000,
	12: 1200000,
	13: 1400000,
	14: 1600000,
	15: 1800000,
} as const;
  
export const getBondExpRequired = (level: number): number => {
	return BOND_EXP_REQUIREMENTS[level as keyof typeof BOND_EXP_REQUIREMENTS] || 0;
};

export const getBondProgressPercentage = (currentLevel: number, currentExp: number): number => {
	if (currentExp === 0) return 100;

	const nextLevel = Math.min(currentLevel + 1, 15);
	const expRequired = BOND_EXP_REQUIREMENTS[nextLevel as keyof typeof BOND_EXP_REQUIREMENTS];
	return expRequired > 0 ? (1- currentExp / expRequired) * 100 : 100;
};

export const getBondClasses = (level: number): string => {
	const bondClasses: { [key: number]: string } = {
	  0: 'bg-gray-600',
	  
	  1: 'bg-conic-135 from-blue-800 via-blue-400 to-blue-800 border-2 border-blue-800',
	  
	  2: 'bg-conic-135 from-emerald-800 via-emerald-400 to-emerald-800 border-2 border-emerald-800',
	  
	  3: 'bg-conic-135 from-lime-600 via-lime-200 to-lime-600 border-2 border-lime-600',
	  
	  4: 'bg-conic-135 from-yellow-600 via-yellow-200 to-yellow-600 border-2 border-yellow-600',
	  
	  5: 'bg-conic-135 from-rose-500 via-rose-200 to-rose-500 border-2 border-rose-500',
	  
	  6: 'bg-conic-135 from-purple-500 via-purple-200 to-purple-500 border-2 border-purple-500',

	  7: 'bg-conic-135 from-sky-800 via-sky-400 to-sky-800 border-2 border-sky-800',
	  
	  8: 'bg-conic-135 from-lime-800 via-lime-400 to-lime-800 border-2 border-lime-800',
	  
	  9: 'bg-conic-135 from-yellow-300 via-yellow-200 to-yellow-300 border-2 border-yellow-400',

	  10: 'bg-conic-40 from-white via-purple-200 to-white border-2 border-sky-200',

	  11: 'bg-conic-135 from-blue-800 via-blue-400 to-blue-800 shadow-[inset_0_0_12px_theme(colors.blue.600)] border-2 border-blue-800',
	  
	  12: 'bg-conic-135 from-emerald-800 via-emerald-400 to-emerald-800 shadow-[inset_0_0_12px_theme(colors.emerald.600)] border-2 border-emerald-800',
	  
	  13: 'bg-conic-135 from-lime-600 via-lime-200 to-lime-600 border-2 border-lime-600',
	  
	  14: 'bg-conic-135 from-yellow-600 via-yellow-200 to-yellow-600 border-2 border-yellow-600',
	  
	  15: 'bg-conic-135 from-rose-500 via-rose-200 to-rose-500 border-2 border-rose-500',
	  
	};
	
	return `${bondClasses[level] || bondClasses[0]}`;
};