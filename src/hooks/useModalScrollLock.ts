import { useEffect } from 'react';

/**
 * Custom hook to lock body scrolling when a modal/popup is active.
 * Prevents background scrolling, layout shifts, and jumping when mobile keyboard opens.
 */
export function useModalScrollLock(isOpen: boolean = true) {
  useEffect(() => {
    if (!isOpen) return;

    // Record initial inline styles
    const originalOverflow = document.body.style.overflow;
    const originalOverscroll = document.body.style.overscrollBehavior;

    // Lock background page
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.overscrollBehavior = originalOverscroll;
    };
  }, [isOpen]);
}
