import { useEffect, useRef } from 'react';
import { saveScrollPosition, getScrollPosition } from '../services/navigationState';

/**
 * Hook to automatically track & restore scroll position for any view or container
 * @param viewKey Unique key identifying the view or sub-view
 * @param enabled Whether scroll restoration is active
 * @param targetRef Optional container ref if scrolling inside a custom scrollable div
 */
export function useScrollRestoration(
  viewKey: string,
  enabled = true,
  targetRef?: React.RefObject<HTMLElement | null>
) {
  const isRestored = useRef(false);

  useEffect(() => {
    if (!enabled || !viewKey) return;

    const getScrollY = () => {
      if (targetRef && targetRef.current) {
        return targetRef.current.scrollTop;
      }
      return window.scrollY || document.documentElement.scrollTop || 0;
    };

    const setScrollY = (y: number) => {
      if (targetRef && targetRef.current) {
        targetRef.current.scrollTop = y;
      } else {
        window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
      }
    };

    // Restore saved scroll position on mount
    const savedY = getScrollPosition(viewKey);
    if (savedY > 0 && !isRestored.current) {
      // Use requestAnimationFrame to ensure DOM layout has rendered before scrolling
      requestAnimationFrame(() => {
        setScrollY(savedY);
        isRestored.current = true;
      });
    } else {
      isRestored.current = true;
    }

    // Scroll listener with debouncing to save current position
    let timer: NodeJS.Timeout | null = null;
    const handleScroll = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const currentY = getScrollY();
        saveScrollPosition(viewKey, currentY);
      }, 100);
    };

    const scrollTarget = targetRef && targetRef.current ? targetRef.current : window;
    scrollTarget.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      if (timer) clearTimeout(timer);
      scrollTarget.removeEventListener('scroll', handleScroll);
      // Final save on unmount
      const finalY = getScrollY();
      saveScrollPosition(viewKey, finalY);
    };
  }, [viewKey, enabled, targetRef]);
}
