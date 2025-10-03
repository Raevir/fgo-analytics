
interface BondCrystalProps {
  level: number;
  progress: number;
}

export const BondCrystal: React.FC<BondCrystalProps> = ({
  level,
  progress
}) => {
  const gradients: Record<number, JSX.Element> = {
    0: (
      <linearGradient id="bond0" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#4b5563" />
        <stop offset="100%" stopColor="#1f2937" />
      </linearGradient>
    ),
    1: (
      <linearGradient id="bond1" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#1e3a8a" />
        <stop offset="50%" stopColor="#60a5fa" />
        <stop offset="100%" stopColor="#1e3a8a" />
      </linearGradient>
    ),
    2: (
      <linearGradient id="bond2" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#065f46" />
        <stop offset="50%" stopColor="#34d399" />
        <stop offset="100%" stopColor="#065f46" />
      </linearGradient>
    ),
    3: (
      <linearGradient id="bond3" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#84cc16" />
        <stop offset="50%" stopColor="#d9f99d" />
        <stop offset="100%" stopColor="#84cc16" />
      </linearGradient>
    ),
    4: (
      <linearGradient id="bond4" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#ca8a04" />
        <stop offset="50%" stopColor="#fde68a" />
        <stop offset="100%" stopColor="#ca8a04" />
      </linearGradient>
    ),
    5: (
      <linearGradient id="bond5" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#be185d" />
        <stop offset="50%" stopColor="#fda4af" />
        <stop offset="100%" stopColor="#be185d" />
      </linearGradient>
    ),
    6: (
      <linearGradient id="bond6" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#7e22ce" />
        <stop offset="50%" stopColor="#e9d5ff" />
        <stop offset="100%" stopColor="#7e22ce" />
      </linearGradient>
    ),
    7: (
      <linearGradient id="bond7" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#0c4a6e" />
        <stop offset="50%" stopColor="#38bdf8" />
        <stop offset="100%" stopColor="#0c4a6e" />
      </linearGradient>
    ),
    8: (
      <linearGradient id="bond8" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#15803d" />
        <stop offset="50%" stopColor="#84f49d" />
        <stop offset="100%" stopColor="#15803d" />
      </linearGradient>
    ),
    9: (
      <linearGradient id="bond9" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#fcd34d" />
        <stop offset="50%" stopColor="#fde68a" />
        <stop offset="100%" stopColor="#fcd34d" />
      </linearGradient>
    ),
    10: (
      <linearGradient id="bond10" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="50%" stopColor="#e9d5ff" />
        <stop offset="100%" stopColor="#ffffff" />
      </linearGradient>
    ),
    11: (
      <linearGradient id="bond11" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#1e3a8a" />
        <stop offset="50%" stopColor="#60a5fa" />
        <stop offset="100%" stopColor="#1e3a8a" />
      </linearGradient>
    ),
    12: (
      <linearGradient id="bond12" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#065f46" />
        <stop offset="50%" stopColor="#34d399" />
        <stop offset="100%" stopColor="#065f46" />
      </linearGradient>
    ),
    13: (
      <linearGradient id="bond13" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#84cc16" />
        <stop offset="50%" stopColor="#d9f99d" />
        <stop offset="100%" stopColor="#84cc16" />
      </linearGradient>
    ),
    14: (
      <linearGradient id="bond14" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#ca8a04" />
        <stop offset="50%" stopColor="#fde68a" />
        <stop offset="100%" stopColor="#ca8a04" />
      </linearGradient>
    ),
    15: (
      <linearGradient id="bond15" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#be185d" />
        <stop offset="50%" stopColor="#fda4af" />
        <stop offset="100%" stopColor="#be185d" />
      </linearGradient>
    ),
  };

  return (
    <svg viewBox="0 0 100 100" className="h-7 w-7">
      <defs>{gradients[level]}</defs>

      {/* Empty crystal border */}
      <polygon
        points="50,0 100,50 50,100 0,50"
        fill="#1f2937" // dark gray
        stroke="#374151" // subtle border
        strokeWidth="3"
      />

      {/* Clipped gradient fill */}
      <clipPath id="crystal-clip">
        <polygon points="50,0 100,50 50,100 0,50" />
      </clipPath>

      <rect
        x="0"
        y="0"
        width={`${progress}%`}
        height="100"
        fill={`url(#bond${level})`}
        clipPath="url(#crystal-clip)"
      />
    </svg>
  );
};
