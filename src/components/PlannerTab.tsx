'use client';

import { useMemo, useRef, useState } from 'react';
import {
  MapPin,
  ArrowUpDown,
  LocateFixed,
  Clock,
  ChevronLeft,
  ChevronRight,
  Snowflake,
  Loader2,
  X,
  AlertTriangle,
  TrainFront,
  Footprints,
  ArrowLeftRight,
  Link2,
  Check,
  Mic,
  MicOff,
  Compass,
} from 'lucide-react';
import {
  buildGoogleMapsDirUrl,
  computeLongGapRescue,
  findNearbyDirectSuggestion,
  findRoutes,
  formatTime12h,
  getReturnTripInfo,
  parseTime24hToMinutes,
  parseVoiceRouteQuery,
} from '../../lib/routingEngine';
import type {
  FaresData,
  JourneyOption,
  SavedCommute,
  StopRecord,
  TransitRoute,
} from '../../lib/types';
import type { Language, Translations } from '../../lib/i18n';
import { DailyCommutesStrip } from './DailyCommutesStrip';
import { JourneyResultCard } from './JourneyResultCard';
import { SearchAutocompleteOverlay } from './SearchAutocompleteOverlay';

interface PlannerTabProps {
  routes: TransitRoute[];
  stops: StopRecord[];
  fares: FaresData;
  fromStopId: string;
  toStopId: string;
  onChangeFrom: (id: string) => void;
  onChangeTo: (id: string) => void;
  currentIstMin: number;
  selectedTimeMin: number | null; // null = Live IST
  onChangeSelectedTime: (min: number | null) => void;
  userCoords: { lat: number; lng: number } | null;
  locating: boolean;
  locationError: string | null;
  showAreaFallback: boolean;
  gpsTarget: 'from' | 'to';
  onDismissAreaFallback: () => void;
  onLocateNearest: (target: 'from' | 'to') => void;
  recentStopIds: string[];
  onRecordRecent: (id: string) => void;
  savedCommutes: SavedCommute[];
  onSaveCommute: () => void;
  onRemoveCommute: (id: string) => void;
  onViewOnMap: (option: JourneyOption) => void;
  onOpenReminder: (payload: {
    routeNumber: string;
    fromStopName: string;
    toStopName: string;
    busDepartMin: number;
    walkBufferMin?: number;
  }) => void;
  lang: Language;
  t: Translations;
}

const TIME_PRESETS = [
  { label: '8:30 AM', min: 8 * 60 + 30 },
  { label: '1:30 PM', min: 13 * 60 + 30 },
  { label: '6:30 PM', min: 18 * 60 + 30 },
  { label: '10:05 PM', min: 22 * 60 + 5 },
];

export function PlannerTab({
  routes,
  stops,
  fares,
  fromStopId,
  toStopId,
  onChangeFrom,
  onChangeTo,
  currentIstMin,
  selectedTimeMin,
  onChangeSelectedTime,
  userCoords,
  locating,
  locationError,
  showAreaFallback,
  gpsTarget,
  onDismissAreaFallback,
  onLocateNearest,
  recentStopIds,
  onRecordRecent,
  savedCommutes,
  onSaveCommute,
  onRemoveCommute,
  onViewOnMap,
  onOpenReminder,
  lang,
  t,
}: PlannerTabProps) {
  const [searchModal, setSearchModal] = useState<'from' | 'to' | null>(null);
  const [sortMode, setSortMode] = useState<'fastest' | 'fewest' | 'ac'>('fastest');
  const [copiedLink, setCopiedLink] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const quickTrackRef = useRef<HTMLDivElement>(null);
  const customTimeRef = useRef<HTMLInputElement>(null);

  const quickAreas = useMemo(() => {
    const pick = (re: RegExp) => stops.find((s) => re.test(s.hubName ?? '') || re.test(s.name));
    return [
      { label: 'MCC / Sec 29', stop: pick(/millennium city centre/i) },
      { label: 'IFFCO Chowk', stop: pick(/iffco chowk/i) },
      { label: 'Cyber Hub / DLF', stop: pick(/cyber city|shankar chowk/i) },
      { label: 'Sec 53-54 / Golf Course', stop: pick(/sector.?53.?54/i) },
      { label: 'Rajiv Chowk', stop: pick(/rajiv chowk/i) },
      { label: 'Subhash Chowk', stop: pick(/subhash chowk/i) },
      { label: 'Bus Stand', stop: pick(/gurugram bus stand/i) },
      { label: 'Railway Station', stop: pick(/gurugram railway station/i) },
      { label: 'IMT Manesar', stop: pick(/imt chowk/i) },
    ].filter((a): a is { label: string; stop: StopRecord } => Boolean(a.stop));
  }, [stops]);

  const handleHomeVoiceSearch = () => {
    setVoiceStatus(null);
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        start: () => void;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: ((e: { error?: string }) => void) | null;
        onend: (() => void) | null;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        start: () => void;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: ((e: { error?: string }) => void) | null;
        onend: (() => void) | null;
      };
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setVoiceStatus(t.voiceNotSupported);
      return;
    }
    try {
      const rec = new SR();
      rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setVoiceListening(true);
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript?.trim() || '';
        if (!transcript) return;
        const parsed = parseVoiceRouteQuery(transcript, stops);
        if (parsed.fromStop && parsed.toStop) {
          onChangeFrom(parsed.fromStop.stopId);
          onChangeTo(parsed.toStop.stopId);
          onRecordRecent(parsed.fromStop.stopId);
          onRecordRecent(parsed.toStop.stopId);
          setVoiceStatus(`${t.voiceMatched} "${transcript}" → ${parsed.fromStop.name} → ${parsed.toStop.name}`);
        } else if (parsed.fromStop) {
          onChangeFrom(parsed.fromStop.stopId);
          onRecordRecent(parsed.fromStop.stopId);
          setVoiceStatus(`${t.voiceMatched} "${transcript}" → ${parsed.fromStop.name}`);
        } else {
          setVoiceStatus(`${t.voiceMatched} "${transcript}"`);
          setSearchModal('from');
        }
      };
      rec.onerror = (err) => {
        setVoiceListening(false);
        setVoiceStatus(
          err.error === 'not-allowed'
            ? 'Microphone blocked — allow Mic permission in Chrome/Edge/Safari settings.'
            : t.voiceNotSupported
        );
      };
      rec.onend = () => setVoiceListening(false);
      rec.start();
    } catch {
      setVoiceListening(false);
      setVoiceStatus(t.voiceNotSupported);
    }
  };

  const stopById = useMemo(() => new Map(stops.map((s) => [s.stopId, s])), [stops]);
  const fromStop = stopById.get(fromStopId) ?? null;
  const toStop = stopById.get(toStopId) ?? null;
  const effectiveTimeMin = selectedTimeMin ?? currentIstMin;

  // Compute Quick Trips dynamically from real ingested hubs (zero dead buttons!)
  const quickTrips = useMemo(() => {
    const pick = (re: RegExp) =>
      stops.find((s) => re.test(s.hubName ?? '') || re.test(s.name));
    const candidates: { label: string; from?: StopRecord; to?: StopRecord }[] = [
      { label: 'MCC → Sector 55-56', from: pick(/millennium city centre/i), to: pick(/sector.?55.?56/i) },
      { label: 'Bus Stand → MCC', from: pick(/gurugram bus stand/i), to: pick(/millennium city centre/i) },
      { label: 'IFFCO → Cyber Hub', from: pick(/iffco chowk/i), to: pick(/cyber city|shankar chowk/i) },
      { label: 'Railway Stn → Sec 55-56', from: pick(/gurugram railway station/i), to: pick(/sector.?55.?56/i) },
      { label: 'IMT Manesar → Dwarka 21', from: pick(/imt chowk/i), to: pick(/dwarka sector.?21/i) },
      { label: 'Rajiv Chowk → Subhash', from: pick(/rajiv chowk/i), to: pick(/subhash chowk/i) },
      { label: 'MCC → Sohna Bus Stand', from: pick(/millennium city centre/i), to: pick(/sohna bus stand/i) },
      { label: 'MCC → Noida Sec 62', from: pick(/millennium city centre/i), to: pick(/noida/i) },
      { label: 'Bus Stand → Faridabad', from: pick(/gurugram bus stand/i), to: pick(/faridabad/i) },
    ];
    return candidates
      .filter((c): c is { label: string; from: StopRecord; to: StopRecord } => Boolean(c.from && c.to))
      .filter((c) => c.from.stopId !== c.to.stopId);
  }, [stops]);

  const rawResults = useMemo(() => {
    if (!fromStop || !toStop) return [];
    return findRoutes(fromStop.stopId, toStop.stopId, effectiveTimeMin, routes, stops, fares, 14);
  }, [fromStop, toStop, effectiveTimeMin, routes, stops, fares]);

  const sortedResults = useMemo(() => {
    const list = sortMode === 'ac' ? rawResults.filter((r) => r.isAC) : [...rawResults];
    list.sort((a, b) => {
      if (a.serviceEnded !== b.serviceEnded) return a.serviceEnded ? 1 : -1;
      if (sortMode === 'fewest') {
        return a.transfers - b.transfers || a.arriveMin - b.arriveMin;
      }
      return a.arriveMin - b.arriveMin || a.transfers - b.transfers;
    });
    return list;
  }, [rawResults, sortMode]);

  const fallbackRescue = useMemo(() => {
    if (!fromStop || !toStop || sortedResults.length > 0) return null;
    return computeLongGapRescue(fromStop, toStop, 'no_direct_bus', stops, fares);
  }, [fromStop, toStop, sortedResults.length, stops, fares]);

  // #5 Nearby Walk + Direct Bus suggestion when no direct route exists
  const nearbyDirect = useMemo(() => {
    if (!fromStop || !toStop) return null;
    const hasDirect = rawResults.some((r) => r.transfers === 0 && !r.serviceEnded);
    if (hasDirect) return null;
    return findNearbyDirectSuggestion(fromStop.stopId, toStop.stopId, effectiveTimeMin, routes, stops, fares);
  }, [fromStop, toStop, rawResults, effectiveTimeMin, routes, stops, fares]);

  // #6 Return Last-Bus alert
  const returnInfo = useMemo(() => {
    if (!fromStop || !toStop) return null;
    return getReturnTripInfo(fromStop.stopId, toStop.stopId, routes, stops);
  }, [fromStop, toStop, routes, stops]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const minDur = sortedResults.length ? Math.min(...sortedResults.map((r) => r.totalJourneyMinutes)) : 0;
  const maxDur = sortedResults.length ? Math.max(...sortedResults.slice(0, 4).map((r) => r.totalJourneyMinutes)) : 0;

  const isCustomTimeActive =
    selectedTimeMin !== null && !TIME_PRESETS.some((p) => p.min === selectedTimeMin);

  const handleSwap = () => {
    onChangeFrom(toStopId);
    onChangeTo(fromStopId);
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* Pinned Daily Commutes */}
      <DailyCommutesStrip
        commutes={savedCommutes}
        currentIstMin={currentIstMin}
        routes={routes}
        stops={stops}
        fares={fares}
        canSaveCurrent={Boolean(fromStop && toStop && fromStop.stopId !== toStop.stopId)}
        onSaveCurrent={onSaveCommute}
        onRemoveCommute={onRemoveCommute}
        onLoadCommute={(f, to) => {
          onChangeFrom(f);
          onChangeTo(to);
        }}
        onRemindCommute={(p) => onOpenReminder(p)}
        t={t}
      />

      {/* Hero Journey Search Card */}
      <section aria-label="Journey Search" className="flex flex-col gap-3">
        <div className="glass-surface luxury-card-highlight w-full rounded-2xl p-4 sm:p-5">
          {/* Prominent Home-Screen Voice Route Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2.5 border-b border-light-outline-variant/70 dark:border-dark-outline-variant/70">
            <span className="text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.speakRouteHint}
            </span>
            <button
              type="button"
              onClick={handleHomeVoiceSearch}
              aria-pressed={voiceListening}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all shadow-sm ${
                voiceListening
                  ? 'bg-light-error text-white animate-pulse'
                  : 'bg-gradient-to-r from-[#0B2545] to-[#0F766E] dark:from-[#E5C158] dark:to-[#D4A93A] text-white dark:text-dark-on-primary hover:opacity-95'
              }`}
            >
              {voiceListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{voiceListening ? t.listening : t.speakRouteBtn}</span>
            </button>
          </div>
          {voiceStatus && (
            <div className="mb-3 rounded-md bg-light-secondary-container/60 dark:bg-dark-secondary-container/40 border border-metro-teal/30 px-3 py-2 text-xs font-medium text-light-on-secondary-container dark:text-dark-on-secondary-container flex items-center justify-between gap-2">
              <span>{voiceStatus}</span>
              <button type="button" onClick={() => setVoiceStatus(null)} aria-label="Dismiss voice status">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <div className="relative flex flex-col gap-2">
            {/* Dashed Connector Line */}
            <div
              aria-hidden="true"
              className="hidden sm:block absolute left-[22px] top-9 bottom-9 border-l-2 border-dashed border-light-outline dark:border-dark-outline pointer-events-none z-10"
            />

            {/* FROM Input Button */}
            <div className="glass-input relative flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 pr-12 hover:border-light-primary/40 dark:hover:border-dark-primary/45 transition-colors">
              <span
                aria-hidden="true"
                className="w-3 h-3 rounded-full bg-transit-navy dark:bg-dark-primary ring-4 ring-light-primary-container dark:ring-dark-primary/25 shrink-0 z-20"
              />
              <button
                type="button"
                onClick={() => setSearchModal('from')}
                className="flex flex-col flex-1 min-w-0 text-left"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.from}
                </span>
                <span
                  className={`text-sm sm:text-[15px] font-medium truncate ${
                    fromStop
                      ? 'text-light-on-surface dark:text-dark-on-surface'
                      : 'text-light-on-surface-variant/60'
                  }`}
                >
                  {fromStop ? (lang === 'hi' && fromStop.nameHi ? fromStop.nameHi : fromStop.name) : t.fromPlaceholder}
                </span>
              </button>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onLocateNearest('from')}
                  disabled={locating}
                  title={t.useNearestStop}
                  aria-label={t.useNearestStop}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container text-[11px] font-semibold hover:opacity-90"
                >
                  {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LocateFixed className="w-3.5 h-3.5" />}
                  <span className="hidden md:inline">{t.useNearestStop}</span>
                </button>
                {fromStop && (
                  <button
                    type="button"
                    onClick={() => onChangeFrom('')}
                    aria-label="Clear origin"
                    className="p-1 rounded-full text-light-on-surface-variant dark:text-dark-on-surface/75 hover:bg-light-surface-container dark:hover:bg-white/10"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Swap Button */}
            <button
              type="button"
              onClick={handleSwap}
              aria-label={t.swapAria}
              className="glass-bar absolute right-2.5 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-full text-light-primary dark:text-dark-primary flex items-center justify-center active:scale-95 transition-transform"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>

            {/* TO Input Button */}
            <div className="glass-input relative flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 pr-12 hover:border-metro-teal/50 transition-colors">
              <MapPin className="w-4 h-4 text-metro-teal shrink-0 z-20" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setSearchModal('to')}
                className="flex flex-col flex-1 min-w-0 text-left"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.to}
                </span>
                <span
                  className={`text-sm sm:text-[15px] font-medium truncate ${
                    toStop
                      ? 'text-light-on-surface dark:text-dark-on-surface'
                      : 'text-light-on-surface-variant/60'
                  }`}
                >
                  {toStop ? (lang === 'hi' && toStop.nameHi ? toStop.nameHi : toStop.name) : t.toPlaceholder}
                </span>
              </button>
              {toStop && (
                <button
                  type="button"
                  onClick={() => onChangeTo('')}
                  aria-label="Clear destination"
                  className="p-1 rounded-full text-light-on-surface-variant dark:text-dark-on-surface/75 hover:bg-light-surface-container dark:hover:bg-white/10 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {(locationError || showAreaFallback) && (
            <div className="mt-3 rounded-lg bg-light-tertiary-container/60 dark:bg-dark-tertiary-container/35 border border-warm-amber/35 p-3 flex flex-col gap-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 text-xs font-medium text-light-on-tertiary-container dark:text-dark-on-tertiary-container">
                  <Compass className="w-4 h-4 shrink-0 mt-0.5 text-warm-amber" />
                  <span>{locationError || t.gpsBlockedHelp}</span>
                </div>
                <button
                  type="button"
                  onClick={onDismissAreaFallback}
                  aria-label={t.dismiss}
                  className="text-light-on-tertiary-container/70 hover:text-light-on-tertiary-container shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.pickYourArea}
                </span>
                <button
                  type="button"
                  onClick={() => onLocateNearest(gpsTarget)}
                  className="text-[11px] font-bold text-light-primary dark:text-dark-primary hover:underline"
                >
                  {t.retryGps}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickAreas.map((area) => (
                  <button
                    key={area.label}
                    type="button"
                    onClick={() => {
                      if (gpsTarget === 'from') onChangeFrom(area.stop.stopId);
                      else onChangeTo(area.stop.stopId);
                      onRecordRecent(area.stop.stopId);
                      onDismissAreaFallback();
                    }}
                    className="px-2.5 py-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-[11px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-light-primary transition-colors"
                  >
                    {area.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Departure Time Chips */}
          <div className="mt-4 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Departure time">
              <button
                type="button"
                onClick={() => onChangeSelectedTime(null)}
                aria-pressed={selectedTimeMin === null}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                  selectedTimeMin === null
                    ? 'bg-light-live-container text-light-on-live-container dark:bg-dark-live-container dark:text-dark-on-live-container border border-light-live/30 shadow-sm'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-live-green animate-pulse" aria-hidden="true" />
                <span>
                  {t.live} • {formatTime12h(currentIstMin)}
                </span>
              </button>

              {TIME_PRESETS.map((p) => {
                const active = selectedTimeMin === p.min;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => onChangeSelectedTime(p.min)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums whitespace-nowrap transition-all ${
                      active
                        ? 'bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary shadow-sm'
                        : 'glass-input text-light-on-surface-variant dark:text-dark-on-surface-variant hover:opacity-90'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const el = customTimeRef.current;
                  if (!el) return;
                  if ('showPicker' in el && typeof el.showPicker === 'function') el.showPicker();
                  else el.click();
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums whitespace-nowrap transition-all ${
                  isCustomTimeActive
                    ? 'bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary shadow-sm'
                    : 'glass-input text-light-primary dark:text-dark-primary hover:opacity-90'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{isCustomTimeActive && selectedTimeMin !== null ? formatTime12h(selectedTimeMin) : t.customTime}</span>
              </button>
              <input
                ref={customTimeRef}
                type="time"
                aria-label={t.customTime}
                onChange={(e) => {
                  if (e.target.value) onChangeSelectedTime(parseTime24hToMinutes(e.target.value));
                }}
                className="sr-only"
              />
            </div>
          </div>
        </div>

        {/* Horizontally Scrollable Quick Trips with Edge-Fade & Scroll Arrows */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
            {t.quickTrips}
          </span>
          <div className="relative flex-1 min-w-0 flex items-center">
            <button
              type="button"
              onClick={() => quickTrackRef.current?.scrollBy({ left: -220, behavior: 'smooth' })}
              aria-label="Scroll quick trips left"
              className="glass-bar z-20 shrink-0 w-7 h-7 rounded-full text-light-on-surface dark:text-dark-on-surface flex items-center justify-center hover:opacity-90"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="relative flex-1 min-w-0 mx-1">
              <div
                ref={quickTrackRef}
                className="flex items-center gap-2 overflow-x-auto no-scrollbar px-2 py-1 scroll-smooth"
              >
                {quickTrips.map((qt) => {
                  const isActive = fromStopId === qt.from.stopId && toStopId === qt.to.stopId;
                  return (
                    <button
                      key={qt.label}
                      type="button"
                      onClick={() => {
                        onChangeFrom(qt.from.stopId);
                        onChangeTo(qt.to.stopId);
                      }}
                      className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                        isActive
                          ? 'bg-light-primary-container/90 text-light-on-primary-container dark:bg-dark-primary/25 dark:text-dark-primary border border-light-primary/30 dark:border-dark-primary/40 shadow-sm'
                          : 'glass-input text-light-on-surface dark:text-dark-on-surface hover:opacity-85'
                      }`}
                    >
                      {qt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => quickTrackRef.current?.scrollBy({ left: 220, behavior: 'smooth' })}
              aria-label="Scroll quick trips right"
              className="glass-bar z-20 shrink-0 w-7 h-7 rounded-full text-light-on-surface dark:text-dark-on-surface flex items-center justify-center hover:opacity-90"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Results Section */}
      {fromStop && toStop && (
        <section aria-label="Route Results" className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-headline text-lg sm:text-xl font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {sortedResults.length} {t.resultsFound}
                {sortedResults.length > 0 && ` • ${t.estLabel} ${minDur === maxDur ? `${minDur}` : `${minDur}–${maxDur}`} min`}
              </h1>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Sort routes">
                {(
                  [
                    { id: 'fastest', label: t.fastest },
                    { id: 'fewest', label: t.fewestTransfers },
                    { id: 'ac', label: t.acOnly },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSortMode(s.id)}
                    aria-pressed={sortMode === s.id}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                      sortMode === s.id
                        ? 'bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary shadow-sm'
                        : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant'
                    }`}
                  >
                    {s.id === 'ac' && <Snowflake className="w-3 h-3 text-metro-teal" />}
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold whitespace-nowrap hover:border-light-primary"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-live-green" /> : <Link2 className="w-3.5 h-3.5" />}
                <span>{copiedLink ? t.linkCopied : t.copyTripLink}</span>
              </button>
              <a
                href={buildGoogleMapsDirUrl(
                  fromStop.name,
                  toStop.name,
                  { lat: fromStop.lat, lng: fromStop.lng },
                  { lat: toStop.lat, lng: toStop.lng },
                  'transit'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-3 py-1.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold whitespace-nowrap hover:bg-light-primary-container dark:hover:bg-dark-surface-container"
              >
                {t.googleMapsRoute}
              </a>
            </div>
          </div>

          {/* #6 Return Last-Bus Check Banner */}
          {returnInfo && (
            <div className="glass-surface rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <Clock className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary" />
                <span>
                  {t.returnLastBus}{' '}
                  <strong className="font-bold text-light-on-surface dark:text-dark-on-surface">
                    {formatTime12h(returnInfo.lastReturnBusMin)}
                  </strong>
                </span>
              </span>
              <button
                type="button"
                onClick={handleSwap}
                className="inline-flex items-center gap-1 font-semibold text-light-primary dark:text-dark-primary hover:underline"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>{t.planReturn}</span>
              </button>
            </div>
          )}

          {/* #5 Nearby Walk + Direct Bus Suggestion */}
          {nearbyDirect && (
            <div className="rounded-lg bg-light-secondary-container/70 dark:bg-dark-secondary-container/45 border border-metro-teal/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2.5">
                <Footprints className="w-4 h-4 text-metro-teal dark:text-dark-secondary shrink-0 mt-0.5" />
                <div className="text-xs text-light-on-secondary-container dark:text-dark-on-secondary-container tabular-nums">
                  <div className="font-bold">{t.nearbyDirectTitle}</div>
                  <span>
                    Walk {nearbyDirect.walkMinutes} min ({nearbyDirect.walkMeters}m) →{' '}
                    <strong>{nearbyDirect.nearbyStop.name}</strong> • Bus{' '}
                    <strong>{nearbyDirect.directOption.legs[0].routeNumber}</strong> @{' '}
                    {formatTime12h(nearbyDirect.directOption.departMin)} ({t.direct})
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onChangeFrom(nearbyDirect.nearbyStop.stopId)}
                className="shrink-0 px-3 py-1.5 rounded-full bg-metro-teal text-white dark:bg-dark-secondary dark:text-dark-on-secondary text-xs font-semibold whitespace-nowrap hover:opacity-90"
              >
                {t.nearbyDirectCta}
              </button>
            </div>
          )}

          {sortedResults.length > 0 ? (
            <div className="flex flex-col gap-3.5">
              {sortedResults.map((opt, idx) => (
                <JourneyResultCard
                  key={opt.id}
                  option={opt}
                  isTop={idx === 0}
                  defaultExpanded={idx === 0}
                  fromStop={fromStop}
                  toStop={toStop}
                  userCoords={userCoords}
                  referenceTimeMin={effectiveTimeMin}
                  isLiveMode={selectedTimeMin === null}
                  onViewOnMap={onViewOnMap}
                  onRemind={(p) => onOpenReminder(p)}
                  lang={lang}
                  t={t}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col gap-4 items-center text-center">
              <AlertTriangle className="w-8 h-8 text-warm-amber" />
              <div>
                <h2 className="font-title text-base font-bold text-light-on-surface dark:text-dark-on-surface">
                  {t.noResultsTitle}
                </h2>
                <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  {t.noResultsDesc}
                </p>
              </div>
              {fallbackRescue && (
                <div className="w-full max-w-xl rounded-lg bg-light-secondary-container/60 dark:bg-dark-secondary-container/40 border border-metro-teal/30 p-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <TrainFront className="w-5 h-5 text-metro-teal shrink-0 mt-0.5" />
                    <div className="text-xs text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      <div className="font-bold text-metro-teal dark:text-dark-secondary mb-0.5">
                        {t.fasterRightNow}
                      </div>
                      {fallbackRescue.accessMode === 'walk' ? 'Walk' : 'Auto'} ({fallbackRescue.accessTimeMin}m) →{' '}
                      <strong>{fallbackRescue.originMetro.name}</strong>
                      {fallbackRescue.metroRideMin > 0 && (
                        <>
                          {' '}→ Metro ({fallbackRescue.metroRideMin}m) →{' '}
                          <strong>{fallbackRescue.destMetro.name}</strong>
                        </>
                      )}{' '}
                      → ~{fallbackRescue.totalEstMin} min • Est. ₹{fallbackRescue.totalEstFareInr}
                    </div>
                  </div>
                  <a
                    href={fallbackRescue.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center justify-center px-3.5 py-1.5 rounded-full bg-metro-teal text-white text-xs font-semibold whitespace-nowrap"
                  >
                    {t.viewMetroRoute}
                  </a>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Search Autocomplete Overlay */}
      <SearchAutocompleteOverlay
        open={searchModal !== null}
        mode={searchModal ?? 'from'}
        stops={stops}
        recentStopIds={recentStopIds}
        lang={lang}
        locating={locating}
        locationError={locationError}
        onUseNearest={() => {
          if (searchModal) {
            onLocateNearest(searchModal);
            setSearchModal(null);
          }
        }}
        onSelect={(stop) => {
          onRecordRecent(stop.stopId);
          if (searchModal === 'from') onChangeFrom(stop.stopId);
          else if (searchModal === 'to') onChangeTo(stop.stopId);
        }}
        onClose={() => setSearchModal(null)}
        t={t}
      />
    </div>
  );
}
