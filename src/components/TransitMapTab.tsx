'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Network, MapPin, Search, LocateFixed, X, Loader2 } from 'lucide-react';
import { searchStops } from '../../lib/routingEngine';
import type { JourneyOption, StopRecord, TransitRoute } from '../../lib/types';
import type { Language, Translations } from '../../lib/i18n';
import { SchematicMap, type MapLayerFilter } from './SchematicMap';
import { BusStopGuideSheet } from './BusStopGuideSheet';

const LeafletMap = dynamic(() => import('./LeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="glass-surface w-full h-[460px] sm:h-[560px] rounded-2xl flex items-center justify-center text-sm text-light-on-surface-variant">
      Loading OpenStreetMap live map…
    </div>
  ),
});

interface TransitMapTabProps {
  stops: StopRecord[];
  routes: TransitRoute[];
  activeJourney: JourneyOption | null;
  selectedRoute?: TransitRoute | null;
  onClearActiveJourney: () => void;
  currentIstMin: number;
  userCoords: { lat: number; lng: number } | null;
  onLocateUserOnly: () => Promise<boolean>;
  lang: Language;
  t: Translations;
}

export function TransitMapTab({
  stops,
  routes,
  activeJourney,
  selectedRoute,
  onClearActiveJourney,
  currentIstMin,
  userCoords,
  onLocateUserOnly,
  lang,
  t,
}: TransitMapTabProps) {
  const [viewMode, setViewMode] = useState<'schematic' | 'leaflet'>(selectedRoute ? 'leaflet' : 'schematic');
  const [layerFilter, setLayerFilter] = useState<MapLayerFilter>('all');
  const [directionFilter, setDirectionFilter] = useState<'both' | 'UP' | 'DOWN'>('both');
  const [mapQuery, setMapQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [focusedStop, setFocusedStop] = useState<StopRecord | null>(null);
  const [selectedStop, setSelectedStop] = useState<StopRecord | null>(null);
  const [locateTrigger, setLocateTrigger] = useState(0);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedRoute) {
      setViewMode('leaflet');
      setDirectionFilter('both');
    }
  }, [selectedRoute]);

  const searchMatches = useMemo(() => {
    if (!mapQuery.trim()) return [];
    return searchStops(mapQuery, stops, 6);
  }, [mapQuery, stops]);

  const handleLocateClick = async () => {
    setLocateError(null);
    setLocating(true);
    const ok = await onLocateUserOnly();
    setLocating(false);
    if (ok) {
      setViewMode('leaflet');
      setLocateTrigger((n) => n + 1);
    } else {
      setLocateError(t.gpsUnavailableHelp);
    }
  };

  const layerPills: { id: MapLayerFilter; label: string }[] = [
    { id: 'all', label: t.mapFilterAll },
    { id: 'bus', label: `🚌 ${t.mapFilterBus}` },
    { id: 'metro', label: `🚇 ${t.mapFilterMetro}` },
    { id: 'ncr', label: `🛣️ ${t.mapFilterNcr}` },
  ];

  return (
    <div className="flex flex-col gap-3.5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-xl font-bold text-light-on-surface dark:text-dark-on-surface">
            Gurugram Bus &amp; Rapid Metro Map
          </h1>
          <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Click any 🚌 bus or 🚇 metro pin to open the Exact Bus Stop Guide.
          </p>
        </div>

        <div className="glass-input inline-flex items-center gap-1 p-1 rounded-full">
          <button
            type="button"
            onClick={() => setViewMode('schematic')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
              viewMode === 'schematic'
                ? 'bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            <span>{t.schematicView}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('leaflet')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
              viewMode === 'leaflet'
                ? 'bg-metro-teal text-white dark:bg-dark-secondary dark:text-dark-on-secondary shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>{t.liveMapView}</span>
          </button>
        </div>
      </div>

      {/* Liquid Glass Map Control Bar: Quick Stop Search + Layer Filters + Locate Me */}
      <div className="glass-surface relative z-30 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
        {/* #3 Quick Stop Search */}
        <div className="relative flex-1 min-w-0">
          <div className="glass-input flex items-center gap-2 rounded-xl px-3 py-2 focus-within:border-light-primary dark:focus-within:border-dark-primary">
            <Search className="w-4 h-4 text-light-on-surface-variant shrink-0" />
            <input
              type="text"
              value={mapQuery}
              onFocus={() => setShowDropdown(true)}
              onChange={(e) => {
                setMapQuery(e.target.value);
                setShowDropdown(true);
              }}
              placeholder={t.findStopOnMap}
              className="w-full bg-transparent border-0 p-0 text-xs sm:text-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 focus:outline-none focus:ring-0"
            />
            {mapQuery && (
              <button
                type="button"
                onClick={() => {
                  setMapQuery('');
                  setFocusedStop(null);
                  setShowDropdown(false);
                }}
                aria-label="Clear map search"
                className="text-light-on-surface-variant hover:text-light-on-surface"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {showDropdown && searchMatches.length > 0 && (
            <div className="glass-modal absolute left-0 right-0 mt-1.5 z-50 rounded-xl overflow-hidden divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {searchMatches.map((s) => (
                <button
                  key={s.stopId}
                  type="button"
                  onClick={() => {
                    setMapQuery(s.name);
                    setFocusedStop(s);
                    setSelectedStop(s);
                    setShowDropdown(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs hover:bg-light-primary-container/60 dark:hover:bg-white/10 flex items-center justify-between gap-2"
                >
                  <span className="font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                    {s.category === 'metro' ? '🚇 ' : '🚌 '}
                    {s.name}
                  </span>
                  <span className="text-[10px] font-bold text-light-on-surface-variant shrink-0 tabular-nums">
                    {s.routesServing.length} routes
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* #2 Layer Filters + #6 Locate Me */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {layerPills.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setLayerFilter(p.id)}
              aria-pressed={layerFilter === p.id}
              className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all ${
                layerFilter === p.id
                  ? 'bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary shadow-sm'
                  : 'glass-input text-light-on-surface dark:text-dark-on-surface hover:opacity-85'
              }`}
            >
              {p.label}
            </button>
          ))}

          <button
            type="button"
            onClick={handleLocateClick}
            disabled={locating}
            aria-label={t.locateMeOnMap}
            title={t.locateMeOnMap}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-metro-teal text-white dark:bg-dark-secondary dark:text-dark-on-secondary text-[11px] font-semibold whitespace-nowrap shadow-sm hover:opacity-90 disabled:opacity-60"
          >
            {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LocateFixed className="w-3.5 h-3.5" />}
            <span>{t.locateMeOnMap}</span>
          </button>
        </div>
      </div>

      {locateError && (
        <p className="text-xs text-light-tertiary dark:text-dark-tertiary px-1">{locateError}</p>
      )}

      {/* Selected Route / Trip Highlight Banner with UP/DOWN/Both Toggle */}
      {(activeJourney || selectedRoute) && (
        <div className="glass-surface rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {selectedRoute
              ? `Route ${selectedRoute.routeNumber}: ${selectedRoute.source} ↔ ${selectedRoute.destination}`
              : `Trip: ${activeJourney!.legs.map((l) => `${l.routeNumber}`).join(' → ')} (${activeJourney!.totalJourneyMinutes} min)`}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {selectedRoute && selectedRoute.directions.length > 1 && (
              <div className="glass-input inline-flex items-center gap-0.5 p-0.5 rounded-full">
                {(
                  [
                    { id: 'both', label: t.directionBoth },
                    { id: 'UP', label: t.directionUp },
                    { id: 'DOWN', label: t.directionDown },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDirectionFilter(d.id)}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-all ${
                      directionFilter === d.id
                        ? 'bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={onClearActiveJourney}
              className="font-bold text-light-primary dark:text-dark-primary hover:underline"
            >
              Show full network
            </button>
          </div>
        </div>
      )}

      {/* Map Canvas */}
      {viewMode === 'schematic' ? (
        <SchematicMap
          stops={stops}
          activeJourney={activeJourney}
          selectedRoute={selectedRoute}
          layerFilter={layerFilter}
          focusedStopId={focusedStop?.stopId ?? null}
          onSelectStop={setSelectedStop}
        />
      ) : (
        <div className="flex flex-col gap-1.5">
          <LeafletMap
            stops={stops}
            activeJourney={activeJourney}
            selectedRoute={selectedRoute}
            directionFilter={directionFilter}
            layerFilter={layerFilter}
            focusedStop={focusedStop}
            userCoords={userCoords}
            locateTrigger={locateTrigger}
            onSelectStop={setSelectedStop}
          />
          <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant px-1">
            💡 {t.zoomInLocalHint} ({stops.length} stops)
          </p>
        </div>
      )}

      <BusStopGuideSheet
        stop={selectedStop}
        allStops={stops}
        routes={routes}
        currentIstMin={currentIstMin}
        userCoords={userCoords}
        lang={lang}
        onClose={() => setSelectedStop(null)}
        t={t}
      />
    </div>
  );
}
