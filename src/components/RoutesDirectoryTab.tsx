'use client';

import { useMemo, useState } from 'react';
import {
  Search,
  Bus,
  TrainFront,
  Snowflake,
  FileText,
  ArrowRight,
  Clock,
  CheckCircle2,
  X,
  Map as MapIcon,
} from 'lucide-react';
import { formatTime12h } from '../../lib/routingEngine';
import type { TransitRoute } from '../../lib/types';
import type { Translations } from '../../lib/i18n';

interface RoutesDirectoryTabProps {
  routes: TransitRoute[];
  onPlanRoute: (originStopId: string, destStopId: string) => void;
  onViewRouteOnMap: (route: TransitRoute) => void;
  t: Translations;
}

type RouteFilter = 'all' | 'verified' | 'ac' | 'local' | 'ncr' | 'pdf_only';

export function RoutesDirectoryTab({ routes, onPlanRoute, onViewRouteOnMap, t }: RoutesDirectoryTabProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<RouteFilter>('all');

  const gmcblRoutes = useMemo(() => routes.filter((r) => r.operator === 'GMCBL'), [routes]);

  const counts = useMemo(
    () => ({
      all: routes.length,
      verified: routes.filter((r) => r.status === 'VERIFIED').length,
      ac: routes.filter((r) => r.isAC).length,
      local: routes.filter((r) => r.category === 'GURUGRAM_LOCAL').length,
      ncr: routes.filter((r) => r.category === 'DELHI_NCR').length,
      pdf_only: routes.filter((r) => r.status === 'PDF_ONLY').length,
    }),
    [routes]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return routes.filter((r) => {
      if (filter === 'verified' && r.status !== 'VERIFIED') return false;
      if (filter === 'ac' && !r.isAC) return false;
      if (filter === 'local' && r.category !== 'GURUGRAM_LOCAL') return false;
      if (filter === 'ncr' && r.category !== 'DELHI_NCR') return false;
      if (filter === 'pdf_only' && r.status !== 'PDF_ONLY') return false;

      if (!q) return true;
      if (r.routeNumber.toLowerCase().includes(q)) return true;
      if (r.displayName.toLowerCase().includes(q)) return true;
      if (r.source.toLowerCase().includes(q)) return true;
      if (r.destination.toLowerCase().includes(q)) return true;
      if (r.operator.toLowerCase().includes(q)) return true;
      return r.directions.some((d) =>
        d.stops.some((s) => s.rawName.toLowerCase().includes(q))
      );
    });
  }, [routes, query, filter]);

  const pills: { id: RouteFilter; label: string; count: number }[] = [
    { id: 'all', label: t.routesFilterAll, count: counts.all },
    { id: 'verified', label: t.routesFilterVerified, count: counts.verified },
    { id: 'ac', label: t.routesFilterAc, count: counts.ac },
    { id: 'local', label: t.routesFilterLocal, count: counts.local },
    { id: 'ncr', label: t.routesFilterNcr, count: counts.ncr },
    { id: 'pdf_only', label: t.routesFilterPdfOnly, count: counts.pdf_only },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Directory Header & Search */}
      <div className="glass-surface luxury-card-highlight rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="font-headline text-xl sm:text-2xl font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {gmcblRoutes.length} GMCBL Routes + {routes.length - gmcblRoutes.length} Metro &amp; NCR Corridors
            </h1>
            <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              Scraped directly from gmcbl.in official timetable PDFs + Delhi Metro / Rapid Metro / Haryana Roadways.
            </p>
          </div>
          <span className="text-xs font-semibold text-light-live dark:text-dark-live tabular-nums">
            {counts.verified} Verified • {counts.pdf_only} PDF Only
          </span>
        </div>

        {/* Search Input */}
        <div className="glass-input flex items-center gap-2 rounded-xl px-3.5 py-2.5 focus-within:border-light-primary dark:focus-within:border-dark-primary">
          <Search className="w-4 h-4 text-light-on-surface-variant shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search route (112, 127A), stop, or sector…"
            className="w-full bg-transparent border-0 p-0 text-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 focus:outline-none focus:ring-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear route search"
              className="text-light-on-surface-variant hover:text-light-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter routes">
          {pills.map((p) => {
            const active = filter === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setFilter(p.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary shadow-sm'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                }`}
              >
                <span>{p.label}</span>
                <span className="opacity-75">({p.count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-8 text-center text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          No routes match your search or selected filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((route) => {
            const d0 = route.directions[0];
            const isMetro = route.operator.includes('Metro');
            const isHR = route.operator === 'Haryana Roadways';
            const freqMin =
              d0 && d0.totalTrips > 1
                ? Math.round((d0.lastBusMin - d0.firstBusMin) / (d0.totalTrips - 1))
                : null;

            return (
              <article
                key={route.routeId}
                className="glass-surface rounded-2xl p-4 flex flex-col justify-between gap-3 hover:border-champagne-gold/45 dark:hover:border-dark-primary/45 transition-all"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold tabular-nums shadow-sm ${
                          isMetro
                            ? 'bg-gradient-to-r from-[#0F766E] to-[#115E59] text-white dark:from-[#2DD4BF] dark:to-[#14B8A6] dark:text-dark-on-secondary'
                            : isHR
                              ? 'bg-gradient-to-r from-[#9A6B06] to-[#B8860B] text-white dark:from-[#F3CE72] dark:to-[#E5C158] dark:text-dark-on-tertiary'
                              : 'bg-gradient-to-r from-[#0B2545] to-[#163B6B] text-white dark:from-[#E5C158] dark:to-[#D4A93A] dark:text-dark-on-primary'
                        }`}
                      >
                        {isMetro ? <TrainFront className="w-3.5 h-3.5" /> : <Bus className="w-3.5 h-3.5" />}
                        <span>{route.routeNumber}</span>
                      </span>
                      {route.isAC && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container text-[11px] font-semibold">
                          <Snowflake className="w-3 h-3" />
                          AC
                        </span>
                      )}
                      {route.category === 'DELHI_NCR' && (
                        <span className="px-2 py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container dark:bg-dark-tertiary-container dark:text-dark-on-tertiary-container text-[11px] font-semibold">
                          NCR
                        </span>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        route.status === 'VERIFIED'
                          ? 'bg-light-live-container text-light-on-live-container dark:bg-dark-live-container dark:text-dark-on-live-container'
                          : 'bg-light-surface-container-low text-light-on-surface-variant dark:bg-dark-surface-container dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {route.status === 'VERIFIED' && <CheckCircle2 className="w-3 h-3" />}
                      <span>{route.status === 'VERIFIED' ? t.verified : t.pdfOnly}</span>
                    </span>
                  </div>

                  <h2 className="font-title text-sm sm:text-[15px] font-bold text-light-on-surface dark:text-dark-on-surface leading-snug">
                    {route.source} ↔ {route.destination}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {d0 ? (
                      <>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatTime12h(d0.firstBusMin)} – {formatTime12h(d0.lastBusMin)}
                        </span>
                        <span>{d0.stops.length} stops</span>
                        <span>{d0.totalTrips} trips</span>
                        {freqMin && freqMin > 0 && freqMin < 180 && <span>~every {freqMin}m</span>}
                      </>
                    ) : (
                      <span>{route.operator}</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="flex items-center gap-2">
                    <a
                      href={route.timetablePdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{route.isOfficialCorridor ? 'Source ↗' : 'Official PDF ↗'}</span>
                    </a>
                    {route.farePdfUrl && (
                      <a
                        href={route.farePdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary"
                      >
                        Fare PDF ↗
                      </a>
                    )}
                  </div>

                  {d0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onViewRouteOnMap(route)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold hover:border-metro-teal"
                      >
                        <MapIcon className="w-3.5 h-3.5 text-metro-teal" />
                        <span>{t.viewRouteOnMap}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onPlanRoute(d0.originStopId, d0.destinationStopId)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container text-xs font-semibold hover:opacity-90"
                      >
                        <span>{t.planOnThisRoute}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
