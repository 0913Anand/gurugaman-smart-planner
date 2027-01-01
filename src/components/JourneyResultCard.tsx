'use client';

import { useState } from 'react';
import {
  Bus,
  TrainFront,
  ArrowRight,
  ArrowLeftRight,
  Snowflake,
  Zap,
  AlertTriangle,
  Clock,
  ChevronDown,
  ChevronUp,
  Map as MapIcon,
  ExternalLink,
  FileText,
  Share2,
  BellRing,
  Footprints,
  Navigation,
  ShieldCheck,
} from 'lucide-react';
import {
  calculateLeaveNow,
  formatDuration,
  formatSafeRideText,
  formatShareText,
  formatTime12h,
  getScheduledBusProgress,
  buildGoogleMapsDirUrl,
} from '../../lib/routingEngine';
import type { JourneyOption, StopRecord } from '../../lib/types';
import type { Language, Translations } from '../../lib/i18n';
import { CommuterPulse } from './CommuterPulse';

interface JourneyResultCardProps {
  option: JourneyOption;
  isTop: boolean;
  defaultExpanded?: boolean;
  fromStop: StopRecord;
  toStop: StopRecord;
  userCoords: { lat: number; lng: number } | null;
  referenceTimeMin: number;
  isLiveMode: boolean;
  onViewOnMap: (option: JourneyOption) => void;
  onRemind: (payload: {
    routeNumber: string;
    fromStopName: string;
    toStopName: string;
    busDepartMin: number;
    walkBufferMin: number;
  }) => void;
  lang: Language;
  t: Translations;
}

export function JourneyResultCard({
  option,
  isTop,
  defaultExpanded = false,
  fromStop,
  toStop,
  userCoords,
  referenceTimeMin,
  isLiveMode,
  onViewOnMap,
  onRemind,
  lang,
  t,
}: JourneyResultCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [showIntermediateByLeg, setShowIntermediateByLeg] = useState<Record<number, boolean>>({});
  const [showTimetableByLeg, setShowTimetableByLeg] = useState<Record<number, boolean>>({ 0: false });

  const leaveInfo =
    userCoords && isLiveMode && !option.serviceEnded
      ? calculateLeaveNow(
          userCoords.lat,
          userCoords.lng,
          fromStop.lat,
          fromStop.lng,
          option.departMin,
          referenceTimeMin
        )
      : null;

  const shareText = formatShareText(option, fromStop.name, toStop.name);
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const safeRideUrl = `https://wa.me/?text=${encodeURIComponent(
    formatSafeRideText(option, fromStop.name, toStop.name, lang)
  )}`;
  const leg1Progress = getScheduledBusProgress(option.legs[0], referenceTimeMin);

  const leg1 = option.legs[0];
  const leg2 = option.legs[1];

  const legIcon = (op: string) =>
    op.includes('Metro') ? <TrainFront className="w-3.5 h-3.5 shrink-0" /> : <Bus className="w-3.5 h-3.5 shrink-0" />;

  return (
    <article
      className={`glass-surface rounded-2xl p-4 sm:p-5 transition-all ${
        isTop && !option.serviceEnded ? 'luxury-card-highlight ' : ''
      }${
        expanded
          ? 'ring-1 ring-champagne-gold/45 dark:ring-dark-primary/40'
          : 'hover:ring-1 hover:ring-champagne-gold/35 dark:hover:ring-dark-primary/35'
      }`}
    >
      {/* Top Badge Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {isTop && !option.serviceEnded && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-live-container text-light-on-live-container dark:bg-dark-live-container dark:text-dark-on-live-container text-xs font-semibold">
              <Zap className="w-3 h-3" aria-hidden="true" />
              {t.bestRoute}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
              option.transfers === 0
                ? 'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                : 'bg-light-tertiary-container text-light-on-tertiary-container dark:bg-dark-tertiary-container dark:text-dark-on-tertiary-container'
            }`}
          >
            {option.transfers === 0 ? t.direct : (
              <>
                <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                {t.oneTransfer}
              </>
            )}
          </span>
          {option.isAC && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container text-xs font-semibold">
              <Snowflake className="w-3 h-3" aria-hidden="true" />
              {t.acAvailable}
            </span>
          )}
          {option.serviceEnded && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container text-xs font-semibold">
              <AlertTriangle className="w-3 h-3" />
              {t.serviceEnded}
            </span>
          )}
        </div>

        {/* Real Fare Pill */}
        <span
          className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold tabular-nums"
          title={`${t.smartCardLabel}: ₹${option.smartCardFareInr} | ${t.cashFareLabel}: ₹${option.cashFareInr}`}
        >
          ₹{option.smartCardFareInr === option.cashFareInr ? option.cashFareInr : `${option.smartCardFareInr}–₹${option.cashFareInr}`}
        </span>
      </div>

      {/* Primary Timing & Sequential Multi-Leg Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-3">
        <div className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-headline text-2xl font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {formatTime12h(option.departMin)}
            </span>
            <span className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              → ~{formatTime12h(option.arriveMin)}
            </span>
            {!option.serviceEnded && (
              <span
                className={`text-sm font-bold tabular-nums ${
                  option.isLongGap
                    ? 'text-light-tertiary dark:text-dark-tertiary'
                    : 'text-light-live dark:text-dark-live'
                }`}
              >
                {option.waitMinutes <= 0 ? t.leaveNow : `in ${formatDuration(option.waitMinutes)}`}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            <span>
              {t.totalLabel} ~{option.totalJourneyMinutes} min ({option.totalDistanceKm.toFixed(1)} km)
            </span>
            {leaveInfo && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  leaveInfo.status === 'leave_now' || leaveInfo.status === 'tight'
                    ? 'bg-light-tertiary-container text-light-on-tertiary-container dark:bg-dark-tertiary-container dark:text-dark-on-tertiary-container'
                    : leaveInfo.status === 'missed'
                      ? 'bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container'
                      : 'bg-light-live-container text-light-on-live-container dark:bg-dark-live-container dark:text-dark-on-live-container'
                }`}
              >
                <Footprints className="w-3 h-3" />
                {leaveInfo.status === 'missed'
                  ? 'Too tight'
                  : leaveInfo.leaveInMinutes <= 0
                    ? t.leaveNow
                    : `${t.leaveIn} ${leaveInfo.leaveInMinutes}m`}{' '}
                ({leaveInfo.walkMinutes}m walk)
              </span>
            )}
          </div>
        </div>

        {/* Sequential Leg Sequence Pills */}
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Route leg sequence">
          <span
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold tabular-nums shadow-sm ${
              leg1.operator.includes('Metro')
                ? 'bg-gradient-to-r from-[#0F766E] to-[#115E59] text-white dark:from-[#2DD4BF] dark:to-[#14B8A6] dark:text-dark-on-secondary'
                : 'bg-gradient-to-r from-[#0B2545] to-[#163B6B] text-white dark:from-[#E5C158] dark:to-[#D4A93A] dark:text-dark-on-primary'
            }`}
          >
            {legIcon(leg1.operator)}
            <span>
              {leg1.routeNumber}
              {leg1.isAC && leg1.operator === 'GMCBL' ? ' AC' : ''} • {leg1.durationMin}m
            </span>
          </span>

          {leg2 && (
            <>
              <ArrowRight className="w-3.5 h-3.5 text-light-on-surface-variant shrink-0" />
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-tertiary-container dark:bg-dark-tertiary-container text-light-on-tertiary-container dark:text-dark-on-tertiary-container border border-champagne-gold/25 text-[11px] font-semibold tabular-nums">
                <ArrowLeftRight className="w-3 h-3 shrink-0" />
                <span>
                  {option.transferStopName?.split('/')[0].trim()} • {option.transferWaitMinutes}m wait
                </span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-light-on-surface-variant shrink-0" />
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-[#0F766E] to-[#115E59] text-white dark:from-[#2DD4BF] dark:to-[#14B8A6] dark:text-dark-on-secondary text-xs font-semibold tabular-nums shadow-sm">
                {legIcon(leg2.operator)}
                <span>
                  {leg2.routeNumber}
                  {leg2.isAC && leg2.operator === 'GMCBL' ? ' AC' : ''} • {leg2.durationMin}m
                </span>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Next 3 Departures & Last Bus Strip */}
      <div className="glass-input flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl mb-3 text-xs tabular-nums">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {option.next3Departures.length > 1 ? (
            <span>
              {t.alsoAt}{' '}
              {option.next3Departures.slice(1).map((d, i) => (
                <span key={i}>
                  {i > 0 && ' • '}
                  <strong className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {formatTime12h(d.departMin)}
                  </strong>
                </span>
              ))}
            </span>
          ) : (
            <span>{option.serviceEnded ? t.serviceEnded : 'Single remaining departure'}</span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <Clock className="w-3 h-3" />
          {t.lastBusToday}: {formatTime12h(option.lastBusTodayMin)}
        </span>
      </div>

      {/* Smart Long-Gap / Last Bus Rescue Banner */}
      {option.rescue && (option.isLongGap || option.serviceEnded) && (
        <div className="mb-3 rounded-lg bg-light-tertiary-container/70 dark:bg-dark-tertiary-container/40 border border-warm-amber/40 p-3.5 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-light-tertiary dark:text-dark-tertiary shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm font-semibold text-light-on-tertiary-container dark:text-dark-on-tertiary-container tabular-nums">
                {option.serviceEnded
                  ? `${t.serviceEnded} (${t.lastBusToday}: ${formatTime12h(option.lastBusTodayMin)})`
                  : `${t.longWaitAhead} — Next ${leg1.routeNumber} is in ${formatDuration(option.waitMinutes)} (${formatTime12h(option.departMin)})`}
              </div>
            </div>
          </div>

          <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2">
              <TrainFront className="w-4 h-4 text-metro-teal dark:text-dark-secondary shrink-0 mt-0.5" />
              <div className="text-xs text-light-on-surface dark:text-dark-on-surface tabular-nums">
                <div className="text-[10px] font-bold uppercase tracking-wider text-metro-teal dark:text-dark-secondary mb-0.5">
                  {t.fasterRightNow}
                </div>
                {option.rescue.accessMode === 'walk' ? 'Walk' : 'Auto'} ({option.rescue.accessTimeMin}m) to{' '}
                <strong>{option.rescue.originMetro.name}</strong>
                {option.rescue.metroRideMin > 0 && (
                  <>
                    {' '}→ Metro ({option.rescue.metroRideMin}m) →{' '}
                    <strong>{option.rescue.destMetro.name}</strong>
                  </>
                )}{' '}
                → {option.rescue.egressMode === 'walk' ? 'Walk' : 'Auto'} ({option.rescue.egressTimeMin}m) •{' '}
                <strong>~{option.rescue.totalEstMin} min • Est. ₹{option.rescue.totalEstFareInr}</strong>
              </div>
            </div>
            <a
              href={option.rescue.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-full bg-metro-teal text-white dark:bg-dark-secondary dark:text-dark-on-secondary text-xs font-semibold whitespace-nowrap hover:opacity-90"
            >
              <span>{t.viewMetroRoute}</span>
            </a>
          </div>
        </div>
      )}

      {/* Expanded Details Body */}
      {expanded && (
        <div className="flex flex-col gap-4 pt-3 mb-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
          {/* #10 Live Schedule Bus Progress Bar */}
          {!option.serviceEnded && (
            <div className="glass-input rounded-xl px-3.5 py-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.busProgressLabel} ({leg1.routeNumber})
                </span>
                <span className="text-light-primary dark:text-dark-primary">
                  {leg1Progress.status === 'before_start'
                    ? `${t.board} ${formatTime12h(leg1.departMin)}`
                    : leg1Progress.status === 'en_route'
                      ? `${t.approachingLabel}: ${leg1Progress.approachingStopName}`
                      : t.getOff}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-transit-navy via-champagne-gold to-metro-teal transition-all duration-300"
                  style={{ width: `${leg1Progress.progressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Vertical Stepper */}
          <div className="flex flex-col">
            {option.legs.map((leg, legIdx) => {
              const isSecond = legIdx === 1;
              const interStops = leg.stopTimes.slice(1, -1);
              const showInter = Boolean(showIntermediateByLeg[legIdx]);
              const showTT = Boolean(showTimetableByLeg[legIdx]);
              const legMapsUrl = buildGoogleMapsDirUrl(leg.boardStopName, leg.alightStopName, undefined, undefined, 'driving');

              return (
                <div key={`${leg.routeId}-${legIdx}`}>
                  {/* Transfer Banner between Leg 1 & Leg 2 */}
                  {isSecond && option.transferStopName && (
                    <div className="relative pl-6 pb-4 ml-2 border-l-2 border-warm-amber">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[9px] top-2.5 w-4 h-4 rounded-full bg-warm-amber ring-4 ring-light-tertiary-container dark:ring-dark-tertiary-container"
                      />
                      <div className="rounded-lg bg-light-tertiary-container/80 dark:bg-dark-tertiary-container/60 border border-warm-amber/40 px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-light-on-tertiary-container dark:text-dark-on-tertiary-container tabular-nums">
                        <ArrowLeftRight className="w-4 h-4 shrink-0" />
                        <span>
                          {t.switchBus} • {option.transferStopName} — {t.arriveWaitCatch} ~{formatTime12h(option.legs[0].arriveMin)} • {option.transferWaitMinutes}m • {leg.routeNumber} @ {formatTime12h(leg.departMin)}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Leg Start */}
                  <div
                    className={`relative pl-6 pb-4 ml-2 border-l-2 ${
                      isSecond ? 'border-metro-teal dark:border-dark-secondary' : 'border-transit-navy dark:border-dark-primary'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[9px] top-0.5 w-4 h-4 rounded-full ring-4 ${
                        isSecond
                          ? 'bg-metro-teal dark:bg-dark-secondary ring-light-secondary-container dark:ring-dark-secondary/25'
                          : 'bg-transit-navy dark:bg-dark-primary ring-light-primary-container dark:ring-dark-primary/25'
                      }`}
                    />
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="font-title text-sm font-bold text-light-on-surface dark:text-dark-on-surface">
                          {isSecond
                            ? `${t.switchBus}${leg.operator === 'GMCBL' ? ` ${leg.routeNumber}` : ` → ${leg.operator}`}`
                            : `${t.board} ${leg.operator === 'GMCBL' ? `Bus ${leg.routeNumber}` : leg.operator}`}
                          {leg.isAC && leg.operator === 'GMCBL' ? ' AC' : ''}
                        </span>{' '}
                        <span className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          at {leg.boardStopName}
                        </span>
                      </div>
                      <span className="font-headline text-sm font-bold text-light-primary dark:text-dark-primary tabular-nums">
                        {formatTime12h(leg.departMin)}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      {interStops.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setShowIntermediateByLeg((prev) => ({ ...prev, [legIdx]: !prev[legIdx] }))
                          }
                          aria-expanded={showInter}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-semibold tabular-nums"
                        >
                          <span>
                            {interStops.length} {t.intermediateStopsLabel} • {leg.durationMin}m
                          </span>
                          {showInter ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      )}
                      <a
                        href={legMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-light-primary dark:text-dark-primary hover:underline"
                      >
                        <Navigation className="w-3 h-3" />
                        <span>{t.liveTraffic}</span>
                      </a>
                      <a
                        href={leg.timetablePdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline"
                      >
                        <FileText className="w-3 h-3" />
                        <span>{t.officialPdf}</span>
                      </a>
                    </div>

                    {showInter && (
                      <ul className="mt-2.5 pl-3 border-l border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {interStops.map((s) => (
                          <li key={`${s.seq}-${s.stopId}`}>
                            <strong className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                              {formatTime12h(s.timeMin)}
                            </strong>{' '}
                            — {s.name}
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* Collapsible Full Timetable for this Leg */}
                    <div className="glass-input mt-3 rounded-xl p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-light-on-surface dark:text-dark-on-surface">
                          <Clock className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary" />
                          <span>
                            {t.fullTimetable} ({leg.routeNumber} • {leg.direction})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setShowTimetableByLeg((prev) => ({ ...prev, [legIdx]: !prev[legIdx] }))
                          }
                          aria-expanded={showTT}
                          className="text-xs font-semibold text-light-primary dark:text-dark-primary hover:underline px-2 py-0.5 rounded"
                        >
                          {showTT ? t.collapse : t.expand}
                        </button>
                      </div>

                      {showTT && (
                        <div className="mt-2.5 grid grid-cols-3 sm:grid-cols-6 gap-1.5 tabular-nums">
                          {leg.allDeparturesAtBoardStop.map((dep, di) => {
                            const isPast = dep < (isSecond ? option.legs[0].arriveMin + 5 : referenceTimeMin);
                            const isNext = dep === leg.departMin && !option.serviceEnded;
                            return (
                              <span
                                key={`${dep}-${di}`}
                                className={`inline-flex items-center justify-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold ${
                                  isNext
                                    ? 'bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary shadow-sm'
                                    : isPast
                                      ? 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant/60 dark:text-dark-on-surface-variant/60 line-through'
                                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface'
                                }`}
                              >
                                {isNext && <span className="w-1.5 h-1.5 rounded-full bg-live-green shrink-0" />}
                                <span>{formatTime12h(dep)}</span>
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Final Alight Node after last leg */}
                  {legIdx === option.legs.length - 1 && (
                    <div className="relative pl-6 ml-2">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[9px] top-0.5 w-4 h-4 rounded-full bg-metro-teal ring-4 ring-light-secondary-container dark:ring-dark-secondary-container"
                      />
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <span className="font-title text-sm font-bold text-light-on-surface dark:text-dark-on-surface">
                            {t.getOff}
                          </span>{' '}
                          <span className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            at {leg.alightStopName}
                          </span>
                        </div>
                        <span className="font-headline text-sm font-bold text-metro-teal dark:text-dark-secondary tabular-nums">
                          ~{formatTime12h(leg.arriveMin)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Live Community Bus Pulse (Supabase Realtime) */}
          <CommuterPulse routeNumber={leg1.routeNumber} stopName={fromStop.name} t={t} />
        </div>
      )}

      {/* Footer Actions */}
      <footer className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary text-xs font-semibold shadow-sm hover:opacity-95 transition-opacity"
        >
          <span>{expanded ? t.hideDetails : t.stopsAndTimes}</span>
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          {!option.serviceEnded && (
            <button
              type="button"
              onClick={() =>
                onRemind({
                  routeNumber: leg1.routeNumber,
                  fromStopName: fromStop.name,
                  toStopName: toStop.name,
                  busDepartMin: option.departMin,
                  walkBufferMin: leaveInfo?.walkMinutes ?? 5,
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold hover:border-light-primary"
            >
              <BellRing className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary" />
              <span>{t.remindMe}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onViewOnMap(option)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-light-primary dark:text-dark-primary hover:bg-light-primary-container dark:hover:bg-dark-surface-container text-xs font-semibold"
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>{t.viewOnMap}</span>
          </button>
          <a
            href={option.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container text-xs font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{t.googleMapsRoute}</span>
          </a>
          <a
            href={safeRideUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t.safeRideShare}
            title={t.safeRideShare}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container text-xs font-semibold hover:opacity-90"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.safeRideShare}</span>
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t.shareWhatsapp}
            title={t.shareWhatsapp}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-live-container dark:bg-dark-live-container text-light-on-live-container dark:text-dark-on-live-container text-xs font-semibold hover:opacity-90"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.shareWhatsapp}</span>
          </a>
        </div>
      </footer>
    </article>
  );
}
