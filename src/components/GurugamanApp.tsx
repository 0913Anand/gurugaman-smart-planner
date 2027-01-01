'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Info, BellRing, X } from 'lucide-react';
import { DICT, type Language } from '../../lib/i18n';
import {
  findNearestStop,
  formatTime12h,
  getCurrentIstMinutes,
} from '../../lib/routingEngine';
import {
  fireBrowserNotification,
  loadReminders,
  playReminderChime,
  saveReminders,
} from '../../lib/reminders';
import type {
  BusReminder,
  FaresData,
  JourneyOption,
  SavedCommute,
  StopRecord,
  TransitRoute,
} from '../../lib/types';
import { HeaderNav, type ActiveTab } from './HeaderNav';
import { MobileBottomNav } from './MobileBottomNav';
import { PlannerTab } from './PlannerTab';
import { RoutesDirectoryTab } from './RoutesDirectoryTab';
import { TransitMapTab } from './TransitMapTab';
import { HelpFaresDrawer } from './HelpFaresDrawer';
import { ReminderModal } from './ReminderModal';
import { ServiceWorkerRegistrar } from './ServiceWorkerRegistrar';
import {
  PwaInstallBanner,
  IosInstallModal,
  type BeforeInstallPromptEvent,
} from './PwaInstallBanner';

interface GurugamanAppProps {
  initialRoutes: TransitRoute[];
  initialStops: StopRecord[];
  initialFares: FaresData;
}

const COMMUTES_KEY = 'gurugaman_saved_commutes_v1';
const RECENT_KEY = 'gurugaman_recent_stops_v1';
const LANG_KEY = 'gurugaman_lang_v1';
const THEME_KEY = 'gurugaman_theme';
const LARGE_TEXT_KEY = 'gurugaman_large_text';

export function GurugamanApp({ initialRoutes, initialStops, initialFares }: GurugamanAppProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('planner');
  const [lang, setLang] = useState<Language>('en');
  const [isDark, setIsDark] = useState(false);
  const [isLargeText, setIsLargeText] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [swStatus, setSwStatus] = useState({ swReady: false, online: true, lastSynced: null as number | null });

  // PWA install state (Android beforeinstallprompt + iOS/iPadOS Safari detection)
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isNonSafariIos, setIsNonSafariIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  const [currentIstMin, setCurrentIstMin] = useState<number>(9 * 60);
  const [selectedTimeMin, setSelectedTimeMin] = useState<number | null>(null);

  // Pick real high-demand default origin & destination from ingested stops
  const defaultStops = useMemo(() => {
    const mcc = initialStops.find((s) => /millennium city centre/i.test(s.hubName ?? ''));
    const sec55 = initialStops.find((s) => /sector.?55.?56/i.test(s.hubName ?? ''));
    return {
      fromId: mcc?.stopId || initialStops[0]?.stopId || '',
      toId: sec55?.stopId || initialStops[1]?.stopId || '',
    };
  }, [initialStops]);

  const [fromStopId, setFromStopId] = useState<string>(defaultStops.fromId);
  const [toStopId, setToStopId] = useState<string>(defaultStops.toId);
  const [activeMapJourney, setActiveMapJourney] = useState<JourneyOption | null>(null);
  const [selectedMapRoute, setSelectedMapRoute] = useState<TransitRoute | null>(null);

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [showAreaFallback, setShowAreaFallback] = useState(false);
  const [gpsTarget, setGpsTarget] = useState<'from' | 'to'>('from');

  const [recentStopIds, setRecentStopIds] = useState<string[]>([]);
  const [savedCommutes, setSavedCommutes] = useState<SavedCommute[]>([]);
  const [reminders, setReminders] = useState<BusReminder[]>([]);
  const [reminderDraft, setReminderDraft] = useState<{
    routeNumber: string;
    fromStopName: string;
    toStopName: string;
    busDepartMin: number;
    walkBufferMin?: number;
  } | null>(null);
  const [toastAlert, setToastAlert] = useState<{ title: string; body: string } | null>(null);

  const t = DICT[lang];
  const gmcblRouteCount = useMemo(
    () => initialRoutes.filter((r) => r.operator === 'GMCBL').length,
    [initialRoutes]
  );

  // Hydrate persisted client preferences, URL deep-link params & live IST clock
  useEffect(() => {
    setCurrentIstMin(getCurrentIstMinutes());
    setIsDark(document.documentElement.classList.contains('dark'));
    try {
      const savedLang = window.localStorage.getItem(LANG_KEY);
      if (savedLang === 'en' || savedLang === 'hi') setLang(savedLang);
      const savedLarge = window.localStorage.getItem(LARGE_TEXT_KEY) === '1';
      if (savedLarge) {
        setIsLargeText(true);
        document.documentElement.classList.add('text-large-mode');
      }
      const params = new URLSearchParams(window.location.search);
      const pFrom = params.get('from');
      const pTo = params.get('to');
      const pTime = params.get('t');
      if (pFrom && initialStops.some((s) => s.stopId === pFrom)) setFromStopId(pFrom);
      if (pTo && initialStops.some((s) => s.stopId === pTo)) setToStopId(pTo);
      if (pTime !== null && !Number.isNaN(Number(pTime))) {
        const tm = Number(pTime);
        if (tm >= 0 && tm < 1440) setSelectedTimeMin(tm);
      }
      const rc = JSON.parse(window.localStorage.getItem(RECENT_KEY) || '[]');
      if (Array.isArray(rc)) setRecentStopIds(rc.slice(0, 6));
      const sc = JSON.parse(window.localStorage.getItem(COMMUTES_KEY) || '[]');
      if (Array.isArray(sc)) setSavedCommutes(sc);
      setReminders(loadReminders());
    } catch {
      // ignore storage errors
    }
  }, [initialStops]);

  // #8 Sync active trip to shareable URL query string
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (fromStopId) params.set('from', fromStopId);
    else params.delete('from');
    if (toStopId) params.set('to', toStopId);
    else params.delete('to');
    if (selectedTimeMin !== null) params.set('t', String(selectedTimeMin));
    else params.delete('t');
    const qs = params.toString();
    const newUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(window.history.state, '', newUrl);
  }, [fromStopId, toStopId, selectedTimeMin]);

  // Listen to browser / iPhone swipe-back popstate so returning goes cleanly to Planner Home
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = (event: PopStateEvent) => {
      const state = (event.state && typeof event.state === 'object') ? event.state : {};
      // If an overlay is currently open, useBackClose handles closing it first
      if (state.__ggOverlay) return;
      const tab = state.__ggTab;
      if (tab === 'routes' || tab === 'map' || tab === 'planner') {
        setActiveTab(tab);
      } else {
        setActiveTab('planner');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Tick live IST clock & check due reminders every 15s
  useEffect(() => {
    const id = window.setInterval(() => {
      setCurrentIstMin(getCurrentIstMinutes());
      const now = Date.now();
      setReminders((prev) => {
        const due = prev.filter((r) => r.triggerAtMs <= now);
        if (!due.length) return prev;
        due.forEach((r) => {
          const title = `Leave for Bus ${r.routeNumber} (${formatTime12h(r.busDepartMin)})`;
          const body = `${r.fromStopName} → ${r.toStopName} (${r.walkBufferMinutes}m walk)`;
          playReminderChime();
          fireBrowserNotification(title, body);
          setToastAlert({ title, body });
        });
        const remaining = prev.filter((r) => r.triggerAtMs > now);
        saveReminders(remaining);
        return remaining;
      });
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  // Detect iOS / iPadOS Safari, standalone mode, and Android beforeinstallprompt
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent;
    const iosDevice =
      (/iPad|iPhone|iPod/.test(ua) && !('MSStream' in window)) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    setIsIos(iosDevice);
    setIsNonSafariIos(
      iosDevice && /CriOS|FxiOS|EdgiOS|OPiOS|FBAN|FBAV|Instagram|Line|WhatsApp/i.test(ua)
    );

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleTriggerAndroidInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setIsStandalone(true);
    setDeferredPrompt(null);
  };

  const handleToggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      window.localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
    } catch {
      // ignore
    }
  };

  const handleToggleLargeText = () => {
    const next = !isLargeText;
    setIsLargeText(next);
    document.documentElement.classList.toggle('text-large-mode', next);
    try {
      window.localStorage.setItem(LARGE_TEXT_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const handleToggleLang = () => {
    const next: Language = lang === 'en' ? 'hi' : 'en';
    setLang(next);
    document.documentElement.lang = next;
    try {
      window.localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore
    }
  };

  const handleRecordRecent = (stopId: string) => {
    setRecentStopIds((prev) => {
      const next = [stopId, ...prev.filter((id) => id !== stopId)].slice(0, 6);
      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSaveCommute = () => {
    const fromStop = initialStops.find((s) => s.stopId === fromStopId);
    const toStop = initialStops.find((s) => s.stopId === toStopId);
    if (!fromStop || !toStop || fromStop.stopId === toStop.stopId) return;
    setSavedCommutes((prev) => {
      if (prev.some((c) => c.fromStopId === fromStop.stopId && c.toStopId === toStop.stopId)) {
        return prev;
      }
      const next: SavedCommute[] = [
        {
          id: `commute-${Date.now()}`,
          label: `${fromStop.name} → ${toStop.name}`,
          fromStopId: fromStop.stopId,
          fromName: fromStop.name,
          toStopId: toStop.stopId,
          toName: toStop.name,
          createdAt: Date.now(),
        },
        ...prev,
      ].slice(0, 6);
      try {
        window.localStorage.setItem(COMMUTES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleRemoveCommute = (id: string) => {
    setSavedCommutes((prev) => {
      const next = prev.filter((c) => c.id !== id);
      try {
        window.localStorage.setItem(COMMUTES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleLocateNearest = (target: 'from' | 'to') => {
    setLocationError(null);
    setGpsTarget(target);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError(t.gpsUnavailableHelp);
      setShowAreaFallback(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(coords);
        setShowAreaFallback(false);
        setLocationError(null);
        const nearest = findNearestStop(coords.lat, coords.lng, initialStops);
        if (nearest) {
          if (target === 'from') setFromStopId(nearest.stop.stopId);
          else setToStopId(nearest.stop.stopId);
          handleRecordRecent(nearest.stop.stopId);
        }
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setLocationError(err.code === 1 ? t.gpsBlockedHelp : t.gpsUnavailableHelp);
        setShowAreaFallback(true);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleLocateUserOnly = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve(false);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          resolve(true);
        },
        () => resolve(false),
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
      );
    });
  };

  const handleSaveReminder = (rem: BusReminder) => {
    setReminders((prev) => {
      const next = [...prev, rem];
      saveReminders(next);
      return next;
    });
    setToastAlert({
      title: `${t.reminderSetFor} ${rem.routeNumber}`,
      body: `${t.reminderToastDesc} ${formatTime12h(rem.busDepartMin)} (${rem.walkBufferMinutes}m ${t.walkBuffer}).`,
    });
  };

  const handleSwStatus = useCallback((status: { swReady: boolean; online: boolean; lastSynced: number | null }) => {
    setSwStatus(status);
  }, []);

  const handleSelectTab = (tab: ActiveTab) => {
    if (typeof window !== 'undefined' && tab !== activeTab) {
      const prevState = (window.history.state && typeof window.history.state === 'object')
        ? window.history.state
        : {};
      if (prevState.__ggTab !== tab) {
        window.history.pushState({ ...prevState, __ggTab: tab }, '', window.location.href);
      }
    }
    setActiveTab(tab);
    if (tab === 'planner') {
      setSelectedMapRoute(null);
    }
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <ServiceWorkerRegistrar onStatusChange={handleSwStatus} />

      <HeaderNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        gmcblRouteCount={gmcblRouteCount}
        lang={lang}
        onToggleLang={handleToggleLang}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        isLargeText={isLargeText}
        onToggleLargeText={handleToggleLargeText}
        onOpenHelp={() => setHelpOpen(true)}
        offlineReady={swStatus.swReady}
        isOnline={swStatus.online}
        t={t}
      />

      <PwaInstallBanner
        deferredPrompt={deferredPrompt}
        isIos={isIos}
        isStandalone={isStandalone}
        onTriggerAndroidInstall={handleTriggerAndroidInstall}
        onOpenIosGuide={() => setIosGuideOpen(true)}
        t={t}
      />

      {/* Active Reminders Pill Banner */}
      {reminders.length > 0 && (
        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-3">
          <div className="glass-surface rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-light-on-primary-container dark:text-dark-on-primary-container tabular-nums">
              <BellRing className="w-3.5 h-3.5" />
              {reminders.length} {reminders.length === 1 ? t.activeReminder : t.activeReminders} •{' '}
              {reminders[0].routeNumber} ({formatTime12h(reminders[0].busDepartMin)})
            </span>
            <button
              type="button"
              onClick={() => {
                setReminders([]);
                saveReminders([]);
              }}
              className="text-[11px] font-bold text-light-primary dark:text-dark-primary hover:underline"
            >
              {t.clearLabel}
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-28 lg:pb-10">
        {activeTab === 'planner' && (
          <PlannerTab
            routes={initialRoutes}
            stops={initialStops}
            fares={initialFares}
            fromStopId={fromStopId}
            toStopId={toStopId}
            onChangeFrom={setFromStopId}
            onChangeTo={setToStopId}
            currentIstMin={currentIstMin}
            selectedTimeMin={selectedTimeMin}
            onChangeSelectedTime={setSelectedTimeMin}
            userCoords={userCoords}
            locating={locating}
            locationError={locationError}
            showAreaFallback={showAreaFallback}
            gpsTarget={gpsTarget}
            onDismissAreaFallback={() => {
              setShowAreaFallback(false);
              setLocationError(null);
            }}
            onLocateNearest={handleLocateNearest}
            recentStopIds={recentStopIds}
            onRecordRecent={handleRecordRecent}
            savedCommutes={savedCommutes}
            onSaveCommute={handleSaveCommute}
            onRemoveCommute={handleRemoveCommute}
            onViewOnMap={(opt) => {
              setSelectedMapRoute(null);
              setActiveMapJourney(opt);
              setActiveTab('map');
            }}
            onOpenReminder={(p) => setReminderDraft(p)}
            lang={lang}
            t={t}
          />
        )}

        {activeTab === 'routes' && (
          <RoutesDirectoryTab
            routes={initialRoutes}
            onPlanRoute={(originId, destId) => {
              setFromStopId(originId);
              setToStopId(destId);
              setActiveTab('planner');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onViewRouteOnMap={(route) => {
              setActiveMapJourney(null);
              setSelectedMapRoute(route);
              setActiveTab('map');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            t={t}
          />
        )}

        {activeTab === 'map' && (
          <TransitMapTab
            stops={initialStops}
            routes={initialRoutes}
            activeJourney={activeMapJourney}
            selectedRoute={selectedMapRoute}
            onClearActiveJourney={() => {
              setActiveMapJourney(null);
              setSelectedMapRoute(null);
            }}
            currentIstMin={currentIstMin}
            userCoords={userCoords}
            onLocateUserOnly={handleLocateUserOnly}
            lang={lang}
            t={t}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="glass-bar hidden lg:block w-full border-x-0 border-b-0 rounded-none mt-auto">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center gap-2.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <Info className="w-4 h-4 shrink-0 text-light-primary dark:text-dark-primary" />
          <p>{t.footerDisclaimer}</p>
        </div>
      </footer>

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        gmcblRouteCount={gmcblRouteCount}
        t={t}
      />

      <HelpFaresDrawer
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        fares={initialFares}
        lang={lang}
        offlineReady={swStatus.swReady}
        isOnline={swStatus.online}
        lastSynced={swStatus.lastSynced}
        routeCount={gmcblRouteCount}
        canInstallAndroid={!!deferredPrompt}
        isIos={isIos}
        isStandalone={isStandalone}
        onInstallAndroid={handleTriggerAndroidInstall}
        onOpenIosGuide={() => setIosGuideOpen(true)}
        t={t}
      />

      <IosInstallModal
        open={iosGuideOpen}
        isNonSafariIos={isNonSafariIos}
        onClose={() => setIosGuideOpen(false)}
        t={t}
      />

      {reminderDraft && (
        <ReminderModal
          routeNumber={reminderDraft.routeNumber}
          fromStopName={reminderDraft.fromStopName}
          toStopName={reminderDraft.toStopName}
          busDepartMin={reminderDraft.busDepartMin}
          defaultWalkBufferMin={reminderDraft.walkBufferMin ?? 5}
          onClose={() => setReminderDraft(null)}
          onSaveReminder={handleSaveReminder}
          t={t}
        />
      )}

      {/* In-App Alert Toast */}
      {toastAlert && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:w-96 z-50 rounded-xl bg-transit-navy text-white p-4 shadow-xl border border-white/15 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <BellRing className="w-5 h-5 text-dark-secondary shrink-0 mt-0.5" />
            <div>
              <div className="font-title text-sm font-bold">{toastAlert.title}</div>
              <div className="text-xs opacity-90 mt-0.5">{toastAlert.body}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setToastAlert(null)}
            aria-label="Dismiss notification"
            className="text-white/75 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
