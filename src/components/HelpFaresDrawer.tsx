'use client';

import {
  X,
  ArrowLeft,
  Shield,
  Phone,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  CreditCard,
  WifiOff,
  Download,
  Smartphone,
} from 'lucide-react';
import { useBackClose } from '../../lib/useBackClose';
import type { FaresData } from '../../lib/types';
import type { Language, Translations } from '../../lib/i18n';
import { triggerTimetableRefresh } from './ServiceWorkerRegistrar';
import { useState } from 'react';

interface HelpFaresDrawerProps {
  open: boolean;
  onClose: () => void;
  fares: FaresData;
  lang: Language;
  offlineReady: boolean;
  isOnline: boolean;
  lastSynced: number | null;
  routeCount: number;
  canInstallAndroid: boolean;
  isIos: boolean;
  isStandalone: boolean;
  onInstallAndroid: () => void;
  onOpenIosGuide: () => void;
  t: Translations;
}

export function HelpFaresDrawer({
  open,
  onClose,
  fares,
  lang,
  offlineReady,
  isOnline,
  lastSynced,
  routeCount,
  canInstallAndroid,
  isIos,
  isStandalone,
  onInstallAndroid,
  onOpenIosGuide,
  t,
}: HelpFaresDrawerProps) {
  const [refreshMsg, setRefreshMsg] = useState<string | null>(null);

  useBackClose(open, onClose, 'help');

  if (!open) return null;

  const handleRefresh = () => {
    const ok = triggerTimetableRefresh();
    setRefreshMsg(ok ? 'Refreshing cached official timetables…' : 'Reload page while online to refresh cache.');
    setTimeout(() => setRefreshMsg(null), 4000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t.faresAndSafetyTitle}
      onClick={onClose}
    >
      <aside
        className="glass-modal safe-bottom-overlay w-full max-w-md h-full overflow-y-auto border-y-0 border-r-0 flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="safe-top-overlay sticky top-0 z-20 px-5 pb-3.5 border-b border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/90 backdrop-blur-xl flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={t.backBtn}
              className="inline-flex items-center gap-1 px-2.5 py-2 min-h-[40px] rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border border-light-primary/20 dark:border-dark-primary/30 text-xs font-semibold hover:opacity-90 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden xs:inline">{t.backBtn}</span>
            </button>
            <div className="w-8 h-8 rounded-md bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <h2 className="font-title text-sm sm:text-base font-bold text-light-on-surface dark:text-dark-on-surface leading-tight truncate">
              {t.faresAndSafetyTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            title={t.closeBtn}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:opacity-85 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 sm:px-6 flex flex-col gap-6">

        {/* Emergency & Helplines */}
        <section className="flex flex-col gap-2.5">
          <h3 className="font-title text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
            {t.emergencyHelplines}
          </h3>
          <div className="flex flex-col gap-2">
            {fares.helplines.map((h) => {
              const isDanger = h.type === 'emergency' || h.type === 'women';
              return (
                <a
                  key={h.id}
                  href={h.telHref}
                  className={`rounded-lg border px-4 py-3 flex items-center justify-between gap-3 transition-opacity hover:opacity-90 ${
                    isDanger
                      ? 'bg-light-error-container/60 dark:bg-dark-error-container/40 border-light-error/25 dark:border-dark-error/30'
                      : 'bg-light-primary-container/60 dark:bg-dark-primary-container/40 border-light-primary/20 dark:border-dark-primary/30'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className={`font-title text-sm font-bold ${
                        isDanger
                          ? 'text-light-on-error-container dark:text-dark-on-error-container'
                          : 'text-light-on-primary-container dark:text-dark-on-primary-container'
                      }`}
                    >
                      {lang === 'hi' ? h.nameHi : h.name}
                    </div>
                    <div className="text-xs font-semibold tabular-nums text-light-on-surface dark:text-dark-on-surface mt-0.5">
                      {h.number}
                    </div>
                    <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {lang === 'hi' ? h.descriptionHi : h.description}
                    </div>
                  </div>
                  <span
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-white ${
                      isDanger ? 'bg-light-error dark:bg-dark-error dark:text-slate-950' : 'bg-light-primary dark:bg-dark-primary dark:text-dark-on-primary'
                    }`}
                  >
                    <Phone className="w-4 h-4" />
                  </span>
                </a>
              );
            })}
          </div>
        </section>

        {/* Official Fare Slabs */}
        <section className="flex flex-col gap-2.5">
          <h3 className="font-title text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
            {t.officialFareSlabs}
          </h3>
          <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-light-surface-container-low dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant">
                <tr>
                  <th className="px-3 py-2 font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">Distance</th>
                  <th className="px-3 py-2 font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">Non-AC</th>
                  <th className="px-3 py-2 font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">AC Bus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {fares.busSlabs.map((slab) => (
                  <tr key={slab.label}>
                    <td className="px-3 py-2 text-light-on-surface dark:text-dark-on-surface">
                      {lang === 'hi' ? slab.labelHi : slab.label}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">₹{slab.nonAcFare}</td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-light-secondary dark:text-dark-secondary">
                      ₹{slab.acFare}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-lg bg-light-secondary-container/60 dark:bg-dark-secondary-container/40 border border-metro-teal/25 p-3 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-light-on-secondary-container dark:text-dark-on-secondary-container">
              <CreditCard className="w-4 h-4 shrink-0" />
              <span>{t.fareRules}</span>
            </div>
            <ul className="list-disc pl-4 flex flex-col gap-1 text-xs text-light-on-secondary-container dark:text-dark-on-secondary-container">
              {fares.rules.map((r, i) => (
                <li key={i}>{lang === 'hi' ? r.hi : r.en}</li>
              ))}
            </ul>
          </div>

          <a
            href={fares.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-light-primary dark:text-dark-primary hover:underline"
          >
            <span>Official GMCBL Fare Chart Page</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </section>

        {/* Install App (Android & iPhone) */}
        <section className="rounded-lg bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div>
              <div className="font-title text-sm font-bold text-light-on-surface dark:text-dark-on-surface">
                {t.installSectionTitle}
              </div>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                {isStandalone ? t.installedStandaloneLabel : t.installSectionDesc}
              </p>
            </div>
          </div>

          {isStandalone ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-light-live dark:text-dark-live">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.installedStandaloneLabel}</span>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {canInstallAndroid && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onInstallAndroid();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary text-xs font-semibold hover:opacity-90 transition-opacity"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.installNow}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenIosGuide();
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-opacity hover:opacity-90 ${
                  isIos && !canInstallAndroid
                    ? 'bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary'
                    : 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border border-light-primary/20 dark:border-dark-primary/30'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{t.iosInstallBtn}</span>
              </button>
            </div>
          )}
        </section>

        {/* Offline PWA Cache Status */}
        <section className="rounded-lg bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3">
          <div className="flex items-start gap-2.5">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                !isOnline
                  ? 'bg-light-tertiary-container text-light-on-tertiary-container'
                  : 'bg-light-live-container text-light-on-live-container dark:bg-dark-live-container dark:text-dark-on-live-container'
              }`}
            >
              {!isOnline ? <WifiOff className="w-4 h-4" /> : <CheckCircle2 className="w-5 h-5" />}
            </div>
            <div>
              <div className="font-title text-sm font-bold text-light-on-surface dark:text-dark-on-surface">
                {!isOnline ? t.offlineActive : offlineReady ? t.offlineReady : 'Caching for offline use…'}
              </div>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                All {routeCount} official GMCBL routes &amp; Metro corridors cached locally for Metro stations and underpasses.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {lastSynced ? `Synced ${new Date(lastSynced).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Ready'}
            </span>
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Timetables</span>
            </button>
          </div>
          {refreshMsg && <p className="text-[11px] text-light-live dark:text-dark-live">{refreshMsg}</p>}
        </section>
        </div>
      </aside>
    </div>
  );
}
