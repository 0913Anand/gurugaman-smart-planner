'use client';

import { useEffect, useRef } from 'react';

// Coordinates sequential overlay switches (e.g., Help Drawer -> iOS Install Modal)
// so closing overlay A and opening overlay B in the same tick replaces A's history
// entry instead of firing an async history.back() that immediately closes B.
let pendingBackTimer: number | null = null;

/**
 * Syncs an open modal, sheet, drawer, or full-screen overlay with browser history
 * so iPhone Safari / Android back gestures & Escape cleanly close the overlay
 * instead of leaving the app or getting stuck.
 */
export function useBackClose(isOpen: boolean, onClose: () => void, overlayKey: string) {
  const onCloseRef = useRef(onClose);
  const pushedRef = useRef(false);
  const closedByPopRef = useRef(false);

  onCloseRef.current = onClose;

  useEffect(() => {
    if (typeof window === 'undefined' || !isOpen) return;

    pushedRef.current = false;
    closedByPopRef.current = false;

    const currentState = (window.history.state && typeof window.history.state === 'object')
      ? window.history.state
      : {};

    if (pendingBackTimer !== null) {
      // Another overlay is closing in the same render commit — cancel its back()
      // and reuse its history slot seamlessly.
      window.clearTimeout(pendingBackTimer);
      pendingBackTimer = null;
      window.history.replaceState(
        { ...currentState, __ggOverlay: overlayKey },
        '',
        window.location.href
      );
      pushedRef.current = true;
    } else if (currentState.__ggOverlay !== overlayKey) {
      window.history.pushState(
        { ...currentState, __ggOverlay: overlayKey },
        '',
        window.location.href
      );
      pushedRef.current = true;
    }

    const handlePopState = (event: PopStateEvent) => {
      const nextState = (event.state && typeof event.state === 'object') ? event.state : {};
      if (nextState.__ggOverlay !== overlayKey) {
        closedByPopRef.current = true;
        onCloseRef.current();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);

      if (pushedRef.current && !closedByPopRef.current) {
        if (pendingBackTimer !== null) {
          window.clearTimeout(pendingBackTimer);
        }
        pendingBackTimer = window.setTimeout(() => {
          pendingBackTimer = null;
          if (
            window.history.state &&
            typeof window.history.state === 'object' &&
            window.history.state.__ggOverlay === overlayKey
          ) {
            window.history.back();
          }
        }, 0);
      }
      pushedRef.current = false;
    };
  }, [isOpen, overlayKey]);
}
