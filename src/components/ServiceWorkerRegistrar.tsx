'use client';

import { useEffect } from 'react';

interface Props {
  onStatusChange: (status: { swReady: boolean; online: boolean; lastSynced: number | null }) => void;
}

export function ServiceWorkerRegistrar({ onStatusChange }: Props) {
  useEffect(() => {
    let swReady = false;
    let lastSynced: number | null = null;
    try {
      const stored = window.localStorage.getItem('gurugaman_last_synced');
      if (stored) lastSynced = Number(stored);
    } catch {
      // ignore
    }

    const emit = () => onStatusChange({ swReady, online: navigator.onLine, lastSynced });
    emit();

    const handleOnline = () => emit();
    const handleOffline = () => emit();
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'TIMETABLES_REFRESHED') {
        lastSynced = event.data.timestamp || Date.now();
        try {
          window.localStorage.setItem('gurugaman_last_synced', String(lastSynced));
        } catch {
          // ignore
        }
        swReady = true;
        emit();
      }
    };

    if ('serviceWorker' in navigator) {
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
      navigator.serviceWorker.addEventListener('message', handleMessage);
      navigator.serviceWorker
        .register(`${basePath}/sw.js`)
        .then(async (reg) => {
          await navigator.serviceWorker.ready;
          swReady = Boolean(reg.active || navigator.serviceWorker.controller);
          if (!lastSynced) {
            lastSynced = Date.now();
            try {
              window.localStorage.setItem('gurugaman_last_synced', String(lastSynced));
            } catch {
              // ignore
            }
          }
          emit();
        })
        .catch(() => {
          swReady = false;
          emit();
        });
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleMessage);
      }
    };
  }, [onStatusChange]);

  return null;
}

export function triggerTimetableRefresh() {
  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'REFRESH_TIMETABLES' });
    return true;
  }
  return false;
}
