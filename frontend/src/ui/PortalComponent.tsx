import { useState, useRef, useCallback, useEffect, useLayoutEffect } from 'react';
import ReactDOM from 'react-dom';

interface UsePortalComponentOptions {
  wrapperRef?: React.MutableRefObject<HTMLElement | null>;
  container?: Element | DocumentFragment;
  className?: string;
  style?: React.CSSProperties;
  motionProps?: {
    initial?: any;
    animate?: any;
    exit?: any;
  };
  zIndex?: number;
  initialOpen?: boolean;
}

export default function usePortalComponent({
  wrapperRef,
  container = document.body,
  className = "",
  style = {},
  zIndex = 99999,
  initialOpen = false
}: UsePortalComponentOptions) {
  const [isPortalOpen, setIsPortalOpen] = useState(initialOpen);
  const [portalStyle, setPortalStyle] = useState<{ top: number; left: number; width?: number; }>({
    top: 0,
    left: 0,
  });

  const portalRef = useRef<HTMLDivElement | null>(null);

  const updatePortalPosition = useCallback(() => {
    if (!wrapperRef) return;
    const wr = wrapperRef.current;
    if (!wr) return;

    const rect = wr.getBoundingClientRect();
    setPortalStyle({
      top: rect.bottom + window.scrollY,
      left: rect.left + window.scrollX,
      width: rect.width
    });
  }, [wrapperRef]);

  // Update position on mount and when dependencies change
  useLayoutEffect(() => {
    if (isPortalOpen) {
      updatePortalPosition();
    }
  }, [isPortalOpen, updatePortalPosition]);

  // Handle resize and scroll events
  useEffect(() => {
    if (!isPortalOpen) return;

    const handleResize = () => updatePortalPosition();
    const handleScroll = () => updatePortalPosition();

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [isPortalOpen, updatePortalPosition]);

  // Handle click outside and escape key
  useEffect(() => {
    if (!isPortalOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;

      // don't close if clicking on trigger or portal content
      if (wrapperRef?.current?.contains(target)) return;
      if (portalRef?.current?.contains(target)) return;

      setIsPortalOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsPortalOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isPortalOpen, wrapperRef]);

  const openPortal = useCallback(() => setIsPortalOpen(true), []);
  const closePortal = useCallback(() => setIsPortalOpen(false), []);
  const togglePortal = useCallback(() => setIsPortalOpen(prev => !prev), []);

  const PortalComponent = ({ children }: { children: React.ReactNode }) => {
    const portalContent = (
      isPortalOpen && (
        <div
          ref={portalRef}
          className={className}
          style={{
            position: 'absolute',
            ...portalStyle,
            ...style,
            zIndex
          }}
        >
          {children}
        </div>
      )
    );

    return typeof document !== 'undefined' ? (
      ReactDOM.createPortal(portalContent, container)
    ) : null;
  };

  return {
    isPortalOpen,
    openPortal,
    closePortal,
    togglePortal,
    setPortalStyle,
    updatePortalPosition,
    PortalComponent,
    portalRef
  };
}