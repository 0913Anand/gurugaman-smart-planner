'use client';

import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import type { Translations } from '../../lib/i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'gurugaman_pwa_install_dismissed_v1';

export function PwaInstallBanner({ t }: { t: Translations }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    try {
      if (window.localStorage.getItem(DISMISS_KEY) === '1') return;
    } catch {
      // ignore
    }

    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua) && !('MSStream' in window);
    if (isIos) {
      setShowIosHint(true);
      setDismissed(false);
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setDismissed(false);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (dismissed || (!deferredPrompt && !showIosHint)) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setDismissed(true);
    setDeferredPrompt(null);
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-3">
      <div className="rounded-lg bg-light-primary-container/80 dark:bg-dark-primary-container/50 border border-light-primary/25 dark:border-dark-primary/30 px-3.5 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Download className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-light-on-primary-container dark:text-dark-on-primary-container truncate">
              {t.installAppTitle}
            </div>
            <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {showIosHint && !deferredPrompt
                ? 'Safari Share → Add to Home Screen'
                : t.installAppDesc}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="px-3 py-1 rounded-full bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary text-xs font-semibold hover:opacity-90"
            >
              {t.installNow}
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={t.dismiss}
            className="p-1 rounded-full text-light-on-surface-variant hover:text-light-on-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
