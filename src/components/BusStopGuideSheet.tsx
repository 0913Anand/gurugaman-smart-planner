'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  X,
  ArrowLeft,
  Compass,
  ExternalLink,
  ArrowLeftRight,
  TrainFront,
  Bus,
  Flag,
  Send,
  Footprints,
  MessageSquare,
} from 'lucide-react';
import { useBackClose } from '../../lib/useBackClose';
import {
  formatTime12h,
  getUpcomingBusesForStop,
  haversineKm,
} from '../../lib/routingEngine';
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabase';
import type { StopFeedbackEntry, StopRecord, TransitRoute } from '../../lib/types';
import type { Language, Translations } from '../../lib/i18n';

interface BusStopGuideSheetProps {
  stop: StopRecord | null;
  allStops: StopRecord[];
  routes: TransitRoute[];
  currentIstMin: number;
  userCoords: { lat: number; lng: number } | null;
  lang: Language;
  onClose: () => void;
  t: Translations;
}

export function BusStopGuideSheet({
  stop,
  allStops,
  routes,
  currentIstMin,
  userCoords,
  lang,
  onClose,
  t,
}: BusStopGuideSheetProps) {
  const [swappedSide, setSwappedSide] = useState(false);
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportType, setReportType] = useState<'landmark' | 'boarding_side' | 'timetable_change'>('landmark');
  const [reportText, setReportText] = useState('');
  const [reportStatus, setReportStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [communityNotes, setCommunityNotes] = useState<StopFeedbackEntry[]>([]);

  useBackClose(Boolean(stop), onClose, 'stop-guide');

  useEffect(() => {
    if (!stop) {
      setCommunityNotes([]);
      return;
    }
    const sb = getSupabaseClient();
    if (!sb) return;
    let active = true;
    sb.from('stop_feedback')
      .select('id, stop_id, stop_name, feedback_type, message, created_at')
      .eq('stop_id', stop.stopId)
      .order('created_at', { ascending: false })
      .limit(6)
      .then(({ data }) => {
        if (active && data) setCommunityNotes(data as StopFeedbackEntry[]);
      });
    return () => {
      active = false;
    };
  }, [stop]);

  const upcoming = useMemo(() => {
    if (!stop) return [];
    const list = getUpcomingBusesForStop(stop.stopId, currentIstMin, routes, allStops, 10);
    return swappedSide ? [...list].reverse() : list;
  }, [stop, currentIstMin, routes, allStops, swappedSide]);

  const nearestMetro = useMemo(() => {
    if (!stop) return null;
    const metros = allStops.filter((s) => s.isMetroStation || s.category === 'metro');
    let best: StopRecord | null = null;
    let bestD = Infinity;
    for (const m of metros) {
      if (m.stopId === stop.stopId) continue;
      const d = haversineKm(stop.lat, stop.lng, m.lat, m.lng);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best ? { stop: best, distKm: bestD } : null;
  }, [stop, allStops]);

  if (!stop) return null;

  const userDistMeters = userCoords
    ? Math.round(haversineKm(userCoords.lat, userCoords.lng, stop.lat, stop.lng) * 1300)
    : null;
  const userWalkMin = userDistMeters ? Math.max(1, Math.ceil(userDistMeters / 75)) : null;

  const walkUrl = `https://www.google.com/maps/dir/?api=1&destination=${stop.lat.toFixed(6)},${stop.lng.toFixed(6)}&travelmode=walking`;

  const boardingHint = swappedSide
    ? `Opposite side of road from: ${stop.roadSideHint}`
    : stop.roadSideHint;

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reportText.trim().length < 5) {
      setReportStatus({ ok: false, msg: 'Please enter at least 5 characters.' });
      return;
    }
    const sb = getSupabaseClient();
    if (!sb) {
      setReportStatus({ ok: false, msg: t.pulseSetupNote });
      return;
    }
    setSubmitting(true);
    setReportStatus(null);
    const { data, error } = await sb
      .from('stop_feedback')
      .insert({
        stop_id: stop.stopId,
        stop_name: stop.name.slice(0, 140),
        feedback_type: reportType,
        message: reportText.trim().slice(0, 500),
      })
      .select('id, stop_id, stop_name, feedback_type, message, created_at')
      .single();
    setSubmitting(false);
    if (error) {
      setReportStatus({ ok: false, msg: error.message });
      return;
    }
    if (data) {
      setCommunityNotes((prev) => [data as StopFeedbackEntry, ...prev].slice(0, 6));
    }
    setReportText('');
    setReportStatus({ ok: true, msg: 'Thank you — feedback saved live!' });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={stop.name}
      onClick={onClose}
    >
      <aside
        className="glass-modal safe-bottom-overlay w-full max-h-[85dvh] mt-[env(safe-area-inset-top,0px)] overflow-y-auto sm:max-w-lg rounded-t-3xl sm:rounded-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-full flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant" />
        </div>

        <div className="px-5 pt-2 pb-5 flex flex-col gap-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label={t.backBtn}
                title={t.backBtn}
                className="w-9 h-9 mt-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border border-light-primary/20 dark:border-dark-primary/30 flex items-center justify-center shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    stop.category === 'metro'
                      ? 'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                      : 'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                  }`}
                >
                  {stop.category === 'metro' ? <TrainFront className="w-3 h-3" /> : <Bus className="w-3 h-3" />}
                  <span>{stop.category === 'metro' ? 'Metro Station' : 'Bus Stop'}</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-[10px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {stop.coordSource === 'official_station'
                    ? 'Verified Hub GPS'
                    : stop.coordSource === 'overpass' || stop.coordSource === 'nominatim'
                      ? 'OSM Geocoded'
                      : 'Route Interpolated'}
                </span>
              </div>
              <h2 className="font-headline text-lg sm:text-xl font-bold text-light-on-surface dark:text-dark-on-surface leading-tight">
                {lang === 'hi' && stop.nameHi ? stop.nameHi : stop.name}
              </h2>
              {stop.nameHi && (
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  {lang === 'hi' ? stop.name : stop.nameHi}
                </p>
              )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeBtn}
              title={t.closeBtn}
              className="w-10 h-10 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:opacity-85 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Exact Boarding Side Callout */}
          <div className="rounded-lg bg-light-secondary-container/70 dark:bg-dark-secondary-container/45 border border-metro-teal/30 p-3.5 flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <Compass className="w-4 h-4 text-metro-teal dark:text-dark-secondary shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-light-on-secondary-container dark:text-dark-on-secondary-container">
                <strong className="font-bold">{t.standOn}</strong> {boardingHint}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="px-2 py-0.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface-variant dark:text-dark-on-surface-variant border border-metro-teal/20">
                {stop.landmark}
              </span>
              {userDistMeters !== null && userWalkMin !== null && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-secondary dark:text-dark-secondary border border-metro-teal/20 tabular-nums">
                  <Footprints className="w-3 h-3" />
                  {userDistMeters}m • ~{userWalkMin}m walk
                </span>
              )}
            </div>
          </div>

          {/* Actions Row */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={walkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary text-xs font-semibold whitespace-nowrap shadow-sm hover:opacity-95"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t.walkDirectionsMaps}</span>
            </a>
            <button
              type="button"
              onClick={() => setSwappedSide((v) => !v)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{t.swapOppositeSide}</span>
            </button>
          </div>

          {/* Live Upcoming Buses */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-sm font-bold text-light-on-surface dark:text-dark-on-surface">
                {t.upcomingBusesHere}
              </h3>
              <span className="text-[11px] font-semibold text-metro-teal dark:text-dark-secondary">
                {swappedSide ? 'Reverse order' : 'Next IST'}
              </span>
            </div>

            {upcoming.length === 0 ? (
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant py-3">
                No remaining departures today after {formatTime12h(currentIstMin)}.
              </p>
            ) : (
              <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant overflow-hidden">
                {upcoming.map((u, i) => (
                  <div
                    key={`${u.routeId}-${u.direction}-${i}`}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-bold tabular-nums shrink-0 ${
                          u.operator.includes('Metro')
                            ? 'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                            : 'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                        }`}
                      >
                        {u.routeNumber}
                      </span>
                      <span className="text-xs text-light-on-surface dark:text-dark-on-surface truncate">
                        → {u.destination}
                      </span>
                    </div>
                    <div className="flex flex-col items-end shrink-0 tabular-nums">
                      <span className="text-xs font-bold text-light-on-surface dark:text-dark-on-surface">
                        {formatTime12h(u.departMin)}
                      </span>
                      <span className="text-[10px] font-semibold text-light-live dark:text-dark-live">
                        {u.waitMin <= 0 ? 'Now' : `in ${u.waitMin}m`}
                        {u.isAC ? ' • AC' : ''}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Nearest Metro Footer */}
          {nearestMetro && (
            <div className="pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-semibold tabular-nums">
                <TrainFront className="w-3.5 h-3.5" />
                Nearest Metro: {nearestMetro.stop.hubName || nearestMetro.stop.name} ({nearestMetro.distKm.toFixed(1)} km)
              </span>
            </div>
          )}

          {/* Community Stop Landmarks Feed (Live from Supabase stop_feedback) */}
          <div className="pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-light-on-surface dark:text-dark-on-surface">
              <MessageSquare className="w-3.5 h-3.5 text-metro-teal dark:text-dark-secondary" />
              <span>{t.communityLandmarks}</span>
            </div>
            {communityNotes.length === 0 ? (
              <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.noCommunityLandmarks}
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {communityNotes.map((n) => (
                  <li
                    key={n.id}
                    className="rounded-md bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-xs text-light-on-surface dark:text-dark-on-surface"
                  >
                    <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container text-[10px] font-bold uppercase">
                      {n.feedback_type.replace('_', ' ')}
                    </span>
                    {n.message}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Report Landmark / Timetable Change (Supabase stop_feedback) */}
          <div className="pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <button
              type="button"
              onClick={() => setShowReportForm((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-light-primary dark:text-dark-primary hover:underline"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{t.reportLandmark}</span>
            </button>

            {showReportForm && (
              <form onSubmit={handleSubmitFeedback} className="mt-3 flex flex-col gap-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'landmark', label: 'Landmark' },
                      { id: 'boarding_side', label: 'Boarding Side' },
                      { id: 'timetable_change', label: 'Timetable Change' },
                    ] as const
                  ).map((ft) => (
                    <button
                      key={ft.id}
                      type="button"
                      onClick={() => setReportType(ft.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                        reportType === ft.id
                          ? 'bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary'
                          : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant'
                      }`}
                    >
                      {ft.label}
                    </button>
                  ))}
                </div>
                <textarea
                  value={reportText}
                  onChange={(e) => setReportText(e.target.value)}
                  rows={2}
                  placeholder="e.g., Exact boarding pole is opposite Gate 2 pharmacy…"
                  className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2 text-xs text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {isSupabaseConfigured ? 'Saves directly to Supabase' : 'Requires Supabase env keys'}
                  </span>
                  <button
                    type="submit"
                    disabled={submitting || !isSupabaseConfigured}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary text-xs font-semibold disabled:opacity-50"
                  >
                    <Send className="w-3 h-3" />
                    <span>{submitting ? 'Sending…' : 'Submit'}</span>
                  </button>
                </div>
                {reportStatus && (
                  <p
                    className={`text-xs font-medium ${
                      reportStatus.ok ? 'text-light-live dark:text-dark-live' : 'text-light-error dark:text-dark-error'
                    }`}
                  >
                    {reportStatus.msg}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
