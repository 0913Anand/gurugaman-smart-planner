'use client';

import {
  Route as RouteIcon,
  Bus,
  Map as MapIcon,
  Languages,
  Moon,
  Sun,
  HelpCircle,
  CheckCircle2,
  WifiOff,
} from 'lucide-react';
import type { Language, Translations } from '../../lib/i18n';

export type ActiveTab = 'planner' | 'routes' | 'map';

interface HeaderNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  gmcblRouteCount: number;
  lang: Language;
  onToggleLang: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  isLargeText: boolean;
  onToggleLargeText: () => void;
  onOpenHelp: () => void;
  offlineReady: boolean;
  isOnline: boolean;
  t: Translations;
}

export function HeaderNav({
  activeTab,
  onSelectTab,
  gmcblRouteCount,
  lang,
  onToggleLang,
  isDark,
  onToggleTheme,
  isLargeText,
  onToggleLargeText,
  onOpenHelp,
  offlineReady,
  isOnline,
  t,
}: HeaderNavProps) {
  const tabClass = (active: boolean) =>
    active
      ? 'inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary shadow-sm font-label text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary'
      : 'inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface font-label text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary';

  return (
    <header className="glass-bar sticky top-0 z-40 w-full border-x-0 border-t-0 rounded-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Brand */}
        <button
          type="button"
          onClick={() => onSelectTab('planner')}
          className="flex items-center gap-2.5 text-left min-w-0 shrink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-md"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-[#0B2545] to-[#163B6B] dark:from-[#1E2B42] dark:to-[#0B1320] flex items-center justify-center text-white shadow-sm ring-1 ring-champagne-gold/35 shrink-0">
            <svg className="w-5 h-5 sm:w-6 sm:h-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="4" y="4" width="16" height="13" rx="3" stroke="currentColor" strokeWidth="1.8" />
              <path d="M4 11H20" stroke="currentColor" strokeWidth="1.6" />
              <circle cx="8" cy="14" r="1.1" fill="currentColor" />
              <circle cx="16" cy="14" r="1.1" fill="currentColor" />
              <path d="M7 17V19.5M17 17V19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M8.5 7.5H15.5" stroke="#E5C158" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-sm sm:text-base font-bold text-light-on-surface dark:text-dark-on-surface leading-tight truncate">
              <span className="sm:hidden">{t.brandTitle.split(' ')[0]}</span>
              <span className="hidden sm:inline">{t.brandTitle}</span>
            </span>
            <span className="hidden sm:block font-body text-[11px] sm:text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant leading-tight truncate">
              {t.brandSubtitle}
            </span>
          </div>
        </button>

        {/* Center: Desktop Segmented Tabs */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center">
          <div
            role="tablist"
            aria-label="Transit views"
            className="glass-input flex items-center gap-1 p-1 rounded-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'planner'}
              onClick={() => onSelectTab('planner')}
              className={tabClass(activeTab === 'planner')}
            >
              <RouteIcon className="w-4 h-4" aria-hidden="true" />
              <span>{t.tabPlanner}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'routes'}
              onClick={() => onSelectTab('routes')}
              className={tabClass(activeTab === 'routes')}
            >
              <Bus className="w-4 h-4" aria-hidden="true" />
              <span className="tabular-nums">
                {t.tabRoutes} ({gmcblRouteCount})
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'map'}
              onClick={() => onSelectTab('map')}
              className={tabClass(activeTab === 'map')}
            >
              <MapIcon className="w-4 h-4" aria-hidden="true" />
              <span>{t.tabMap}</span>
            </button>
          </div>
        </nav>

        {/* Right: Utilities */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Offline status indicator (desktop) */}
          <span
            className={`hidden xl:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap border ${
              !isOnline
                ? 'bg-light-tertiary-container text-light-on-tertiary-container border-warm-amber/40 dark:bg-dark-tertiary-container dark:text-dark-on-tertiary-container'
                : offlineReady
                  ? 'bg-light-live-container text-light-on-live-container border-light-live/20 dark:bg-dark-live-container dark:text-dark-on-live-container'
                  : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant dark:bg-dark-surface-container-low dark:text-dark-on-surface-variant'
            }`}
            title={!isOnline ? t.offlineActive : t.offlineReady}
          >
            {!isOnline ? (
              <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{!isOnline ? t.offlineActive : t.offlineReady}</span>
          </span>

          <button
            type="button"
            onClick={onToggleLang}
            aria-label="Switch language between English and Hindi"
            className="glass-input inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 min-h-[34px] rounded-full text-light-on-surface dark:text-dark-on-surface text-xs font-semibold whitespace-nowrap hover:opacity-85 transition-opacity"
          >
            <Languages className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary" aria-hidden="true" />
            <span>{lang === 'en' ? 'EN | हिं' : 'हिं | EN'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLargeText}
            aria-pressed={isLargeText}
            aria-label={t.largeTextToggle}
            title={t.largeTextToggle}
            className={`hidden sm:inline-flex items-center justify-center px-2.5 py-1.5 min-h-[34px] rounded-full text-xs font-bold whitespace-nowrap transition-all ${
              isLargeText
                ? 'bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary shadow-sm'
                : 'glass-input text-light-on-surface dark:text-dark-on-surface hover:opacity-85'
            }`}
          >
            A+
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle dark or light mode"
            className="glass-input inline-flex items-center justify-center w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 min-h-[34px] rounded-full text-light-on-surface dark:text-dark-on-surface text-xs font-semibold hover:opacity-85 transition-opacity"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-dark-tertiary" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-light-primary" aria-hidden="true" />
            )}
            <span className="hidden sm:inline ml-1.5">
              {isDark ? t.lightLabel : t.darkLabel}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenHelp}
            aria-label={t.helpAndFares}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 min-h-[34px] rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border border-light-primary/20 dark:border-dark-primary/30 text-xs font-semibold whitespace-nowrap hover:opacity-90 transition-opacity"
          >
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">{t.helpAndFares}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
