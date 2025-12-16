import React, { useLayoutEffect, useRef, useCallback } from "react";
import usePortalComponent from "./PortalComponent";

interface HoverTooltipProps {
  trigger: React.ReactNode;
  tooltip: React.ReactNode;
  className?: string;
  tooltipClassName?: string;
  orientation?: "vertical" | "horizontal";
  mode?: "click" | "hover";
  margin?: number;
}

export const HoverTooltip: React.FC<HoverTooltipProps> = ({
  trigger,
  tooltip,
  className = '',
  tooltipClassName = '',
  orientation = 'vertical',
  mode = 'hover',
  margin = 8
}) => {
  const triggerRef = useRef<HTMLDivElement>(null);

  const {
    isPortalOpen,
    openPortal,
    closePortal,
    setPortalStyle,
    PortalComponent,
    portalRef
  } = usePortalComponent({
    className: `
      max-w-96 ${tooltipClassName}
    `,
    zIndex: 50
  });

  const calculatePosition = useCallback(() => {
    const portalEl = portalRef.current;
    if (!portalEl) return;

    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const portalRect = portalEl.getBoundingClientRect();
    const portalWidth = portalRect.width;
    const portalHeight = portalRect.height;

    const viewScrollX = window.scrollX;
    const viewScrollY = window.scrollY;
    const viewWidth = document.documentElement.clientWidth;
    const viewHeight = document.documentElement.clientHeight;

    const triggerRect = triggerEl.getBoundingClientRect();
    const triggerTop = triggerRect.top;
    const triggerLeft = triggerRect.left;
    const triggerWidth = triggerRect.width;
    const triggerHeight = triggerRect.height;
    
    let portalTop = triggerTop;
    let portalLeft = triggerLeft;

    if (orientation == 'vertical') {
      // VERTICAL POSITIONING
      const spaceTop = triggerTop - margin;
      const spaceBottom = viewHeight - triggerTop - triggerHeight - margin; 

      const fitsBottom = portalHeight <= spaceBottom;
      const fitsTop = portalHeight <= spaceTop;

      if (fitsBottom) {
        portalTop += triggerHeight + margin;
      } else if (fitsTop) {
        portalTop -= portalHeight + margin;
      } else {
        if (spaceTop <= spaceBottom) {
          portalTop += triggerHeight + margin;
        } else {
          portalTop -= portalHeight + margin;
        }
      }

      // HORIZONTAL ALIGNMENT
      portalLeft -= (portalWidth - triggerWidth) / 2;
      if (portalLeft < 0) {
        portalLeft = 0;
      } else if (portalLeft + portalWidth > viewWidth) { 
        portalLeft = viewWidth - portalWidth;
      }
    } else if (orientation == 'horizontal') {
      // HORIZONTAL ALIGNMENT
      const spaceLeft = triggerLeft;
      const spaceRight = viewWidth - triggerLeft - triggerWidth; 

      const fitsLeft = portalWidth <= spaceLeft;
      const fitsRight = portalWidth <= spaceRight;

      if (fitsRight) {
        portalLeft += triggerWidth + margin;
      } else if (fitsLeft) {
        portalLeft -= portalWidth + margin;
      } else {
        if (spaceLeft <= spaceRight) {
          portalLeft += triggerWidth + margin;
        } else {
          portalLeft -= portalWidth + margin;
        }
      }

      // VERTICAL POSITIONING
      portalTop -= (portalHeight - triggerHeight) / 2;
      if (portalTop < 0) {
        portalTop = 0;
      } else if (portalTop + portalHeight > viewHeight) { 
        portalTop = viewHeight - portalHeight;
      }
    }

    setPortalStyle({
      top: portalTop + viewScrollY,
      left: portalLeft + viewScrollX
    });
  }, [orientation, portalRef]);

  useLayoutEffect(() => {
    if (isPortalOpen) {
      calculatePosition();
    }
  }, [isPortalOpen, calculatePosition]);

  return (
    <>
      <div className={`inline-block ${className}`}>
        <div
          ref={triggerRef}
          className="inline-block"
          {...(mode === 'click'
            ? { onClick: () => openPortal() }
            : {
              onMouseEnter: () => openPortal(),
              onMouseLeave: () => {
                setTimeout(() => closePortal(), 100);
              }
            }
          )}
        >
          {trigger}
        </div>
      </div>

      <PortalComponent>
        <div
          {...(mode === 'hover' ? {
            onMouseEnter: () => openPortal(),
            onMouseLeave: () => {
              setTimeout(() => closePortal(), 100);
            }
          } : {})}
        >
          {tooltip}
        </div>
      </PortalComponent>
    </>
  );
};