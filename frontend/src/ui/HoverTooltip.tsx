import React, { useLayoutEffect, useRef, useState, useCallback } from "react";

interface HoverTooltipProps {
  trigger: React.ReactNode;
  tooltip: React.ReactNode;
  className?: string;
  tooltipClassName?: string;
  orientation?: "vertical" | "horizontal"
}

export const HoverTooltip: React.FC<HoverTooltipProps> = ({
  trigger,
  tooltip,
  className = '',
  tooltipClassName = '',
  orientation = 'vertical'
}) => {
  const tooltipRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<'bottom' | 'top' | 'right' | 'left'>(() => {
    return orientation === 'horizontal' ? 'right' : 'bottom';
  });
  const [transform, setTransform] = useState(() =>
    (side === 'right' || side === 'left') ? 'translateY(-50%)' : 'translateX(-50%)'
  );
  const [isHovered, setIsHovered] = useState(false);

  const calculatePosition = useCallback(() => {
    const el = tooltipRef.current;
    if (!el) return;

    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const elRect = el.getBoundingClientRect();
    const elWidth = elRect.width;
    const elHeight = elRect.height;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const triggerRect = triggerEl.getBoundingClientRect();

    if (orientation === 'horizontal') {
      const spaceRight = vw - triggerRect.right;
      const spaceLeft = triggerRect.left;

      let nextSide: 'right' | 'left';
      if (spaceRight >= elWidth) {
        nextSide = 'right';
      } else if (spaceLeft > spaceRight) {
        nextSide = 'left';
      } else {
        nextSide = 'right';
      }
      
      if (side !== nextSide && (side !== 'right' && side !== 'left')) {
        setSide(nextSide);
        return;
      } else if (side !== nextSide && (side === 'right' || side === 'left')) {
        setSide(nextSide);
        return;
      }
    } else {
      const spaceBottom = vh - triggerRect.bottom;
      const spaceTop = triggerRect.top;

      let nextSide: 'bottom' | 'top';
      if (spaceBottom >= elHeight) {
        nextSide = 'bottom';
      } else if (spaceTop > spaceBottom) {
        nextSide = 'top';
      } else {
        nextSide = 'bottom';
      }

      if (side !== nextSide && (side !== 'top' && side !== 'bottom')) {
        setSide(nextSide);
        return;
      } else if (side !== nextSide && (side === 'top' || side === 'bottom')) {
        setSide(nextSide);
        return;
      }
    }

    if (side === 'right' || side === 'left') {
      el.style.transform = 'translateY(-50%)';
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      let newTransform = 'translateY(-50%)';
      if (rect.bottom > vh) {
        const overflow = rect.bottom - vh;
        newTransform = `translateY(calc(-50% - ${overflow}px))`;
      } else if (rect.top < 0) {
        const underflow = rect.top;
        newTransform = `translateY(calc(-50% - ${underflow}px))`;
      }
      setTransform(newTransform);
    } else {
      el.style.transform = 'translateX(-50%)';
      const rect = el.getBoundingClientRect();
      const vw = window.innerWidth;
      let newTransform = 'translateX(-50%)';
      if (rect.right > vw) {
        const overflow = rect.right - vw;
        newTransform = `translateX(calc(-50% - ${overflow}px))`;
      } else if (rect.left < 0) {
        const underflow = rect.left;
        newTransform = `translateX(calc(-50% - ${underflow}px))`;
      }
      setTransform(newTransform);
    }
  }, [orientation, side]);

  useLayoutEffect(() => {
    if (isHovered) {
      calculatePosition();
    } else {
      setTransform((side === 'right' || side === 'left') ? 'translateY(-50%)' : 'translateX(-50%)');
    }
  }, [isHovered, calculatePosition, side]);

  useLayoutEffect(() => {
    if (isHovered) {
      window.addEventListener('resize', calculatePosition);
      return () => window.removeEventListener('resize', calculatePosition);
    }
  }, [isHovered, calculatePosition]);

  return (
    <div className={`relative inline-block ${className}`}>
      <div
        ref={triggerRef}
        className="inline-block"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {trigger}
      </div>

      <div
        ref={tooltipRef}
        className={`
          absolute z-50 w-max max-w-96
          ${side === 'right' ? 'left-full top-1/2 ml-2' : ''}
          ${side === 'left' ? 'right-full top-1/2 mr-2' : ''}
          ${side === 'bottom' ? 'left-1/2 top-full mt-2' : ''}
          ${side === 'top' ? 'left-1/2 bottom-full mb-2' : ''}
          ${isHovered ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}
          ${tooltipClassName}
        `}
        style={{ transform }}
      >
        {tooltip}
      </div>
    </div>
  );  
};