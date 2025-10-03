import React, { useLayoutEffect, useRef, useState, useCallback } from "react";

interface BorderWrapperProps {
  children: React.ReactNode;
  className?: string;
}

export const BorderWrapper: React.FC<BorderWrapperProps> = ({
  children,
  className = '',
}) => {
  return (
    <div
      className={`inline-block p-[2px] ${className}`}
    >
      {children}
    </div>
  );
};

export const BorderHoverWrapper: React.FC<BorderWrapperProps> = ({ 
  children, 
  className 
}) => {
  const hoverRef = useRef<HTMLDivElement>(null);
  const [translate, setTranslate] = useState("translateX(-50%)");

  const calculatePosition = useCallback(() => {
    const el = hoverRef.current;
    if (!el) return;

    void el.offsetHeight;

    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    if (rect.right > vw) {
      const overflow = rect.right - vw;
      setTranslate(`translateX(calc(-50% - ${overflow}px))`);
    } else if (rect.left < 0) {
      setTranslate(`translateX(calc(-50% + ${-rect.left}px))`);
    } else {
      setTranslate("translateX(-50%)");
    }
  }, []);

  const handleMouseEnter = useCallback(() => {
    setTimeout(calculatePosition, 10);
  }, [calculatePosition]);

  useLayoutEffect(() => {
    const el = hoverRef.current;
    if (!el) return;

    window.addEventListener('resize', calculatePosition);
    
    return () => {
      window.removeEventListener('resize', calculatePosition);
    };
  }, [calculatePosition]);

  return (
    <div
      ref={hoverRef}
      className={`
        absolute left-1/2 top-full mt-2
        opacity-0 group-hover:opacity-100 group-hover:pointer-events-auto
        pointer-events-none transition-opacity z-50
      `}
      style={{ transform: translate }}
      onMouseEnter={handleMouseEnter}
    >
      <span className="inline-block w-max">
        <BorderWrapper className={`inline-block !w-auto ${className || ""}`}>
          <div className="bg-gray-900 p-2">
            {children}
          </div>
        </BorderWrapper>
      </span>
    </div>
  );
};
 