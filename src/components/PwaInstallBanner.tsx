'use client';

import { useEffect, useState } from 'react';
import {
  Download,
  X,
  Check,
  Copy,
  Smartphone,
  AlertTriangle,
} from 'lucide-react';
import type { Translations } from '../../lib/i18n';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'gurugaman_pwa_install_dismissed_v1';

interface PwaInstallBannerProps {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isIos: boolean;
  isStandalone: boolean;
  onTriggerAndroidInstall: () => void;
  onOpenIosGuide: () => void;
  t: Translations;
}

export function PwaInstallBanner({
  deferredPrompt,
  isIos,
  isStandalone,
  onTriggerAndroidInstall,
  onOpenIosGuide,
  t,
}: PwaInstallBannerProps) {
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined' || isStandalone) {
      setDismissed(true);
      return;
    }
    try {
      if (window.localStorage.getItem(DISMISS_KEY) === '1') {
        setDismissed(true);
        return;
      }
    } catch {
      // ignore
    }
    if (deferredPrompt || isIos) {
      setDismissed(false);
    }
  }, [deferredPrompt, isIos, isStandalone]);

  if (dismissed || isStandalone || (!deferredPrompt && !isIos)) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  const showIosAction = isIos && !deferredPrompt;

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-3">
      <div className="glass-surface rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-light-primary-container dark:bg-dark-primary-container text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
            {showIosAction ? (
              <Smartphone className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-light-on-surface dark:text-dark-on-surface truncate">
              {t.installAppTitle}
            </div>
            <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {showIosAction ? t.iosBannerHint : t.installAppDesc}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {deferredPrompt ? (
            <button
              type="button"
              onClick={onTriggerAndroidInstall}
              className="px-3 py-1.5 rounded-full bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              {t.installNow}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenIosGuide}
              className="px-3 py-1.5 rounded-full bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              {t.iosInstallBtn}
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={t.dismiss}
            className="p-1.5 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface IosInstallModalProps {
  open: boolean;
  isNonSafariIos: boolean;
  onClose: () => void;
  t: Translations;
}

export function IosInstallModal({
  open,
  isNonSafariIos,
  onClose,
  t,
}: IosInstallModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopyLink = async () => {
    const url = typeof window !== 'undefined' ? window.location.origin + window.location.pathname : 'https://0913anand.github.io/gurugaman-smart-planner/';
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      try {
        const input = document.createElement('input');
        input.value = url;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
        setCopied(true);
      } catch {
        setCopied(false);
      }
    }
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.iosInstallModalTitle}
      onClick={onClose}
    >
      <div
        className="glass-modal w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
        style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* Mini Gurugaman App Icon Badge */}
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0B2545] to-[#163B6B] flex items-center justify-center text-white shadow-md ring-1 ring-champagne-gold/40 shrink-0">
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="4" y="4" width="16" height="13" rx="3" stroke="currentColor" strokeWidth="1.8" />
                <path d="M4 11H20" stroke="currentColor" strokeWidth="1.6" />
                <circle cx="8" cy="14" r="1.1" fill="currentColor" />
                <circle cx="16" cy="14" r="1.1" fill="currentColor" />
                <path d="M7 17V19.5M17 17V19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M8.5 7.5H15.5" stroke="#E5C158" strokeWidth="1.9" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <h2 className="font-title text-base sm:text-lg font-bold text-light-on-surface dark:text-dark-on-surface leading-tight">
                {t.iosInstallModalTitle}
              </h2>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 leading-snug">
                {t.iosInstallModalSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.dismiss}
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Non-Safari iOS browser warning */}
        {isNonSafariIos && (
          <div className="rounded-2xl bg-amber-500/15 border border-amber-500/35 p-3.5 flex flex-col gap-2.5">
            <div className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-200 leading-snug">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>{t.iosOpenInSafariWarning}</span>
            </div>
            <button
              type="button"
              onClick={handleCopyLink}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? t.iosLinkCopied : t.iosCopySafariLink}</span>
            </button>
          </div>
        )}

        {/* 3 Visual Steps */}
        <ol className="flex flex-col gap-2.5">
          {/* Step 1: Apple Share Icon */}
          <li className="glass-input rounded-2xl p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#007AFF]/12 dark:bg-[#007AFF]/20 flex items-center justify-center shrink-0 border border-[#007AFF]/25">
              <svg
                className="w-5 h-5 text-[#007AFF]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 3v12" />
                <path d="M8 7l4-4 4 4" />
                <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-light-on-surface dark:text-dark-on-surface">
                1. {t.iosStep1Title}
              </div>
              <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 leading-snug">
                {t.iosStep1Desc}
              </p>
            </div>
          </li>

          {/* Step 2: Add to Home Screen (+) */}
          <li className="glass-input rounded-2xl p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-light-secondary-container/70 dark:bg-dark-secondary-container/50 flex items-center justify-center shrink-0 border border-metro-teal/25">
              <svg
                className="w-5 h-5 text-light-secondary dark:text-dark-secondary"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="18" height="18" rx="4" />
                <path d="M12 8v8" />
                <path d="M8 12h8" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-light-on-surface dark:text-dark-on-surface">
                2. {t.iosStep2Title}
              </div>
              <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 leading-snug">
                {t.iosStep2Desc}
              </p>
            </div>
          </li>

          {/* Step 3: Tap Add */}
          <li className="glass-input rounded-2xl p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0B2545] to-[#163B6B] flex items-center justify-center shrink-0 ring-1 ring-champagne-gold/40">
              <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="4" y="4" width="16" height="13" rx="3" stroke="currentColor" strokeWidth="1.9" />
                <path d="M8.5 7.5H15.5" stroke="#E5C158" strokeWidth="2" strokeLinecap="round" />
                <circle cx="8" cy="14" r="1" fill="currentColor" />
                <circle cx="16" cy="14" r="1" fill="currentColor" />
                <path d="M7 17V19.5M17 17V19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-light-on-surface dark:text-dark-on-surface">
                3. {t.iosStep3Title}
              </div>
              <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 leading-snug">
                {t.iosStep3Desc}
              </p>
            </div>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-full bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary text-sm font-semibold hover:opacity-90 transition-opacity"
        >
          {t.iosGotIt}
        </button>
      </div>
    </div>
  );
}
