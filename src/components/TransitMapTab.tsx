'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Network, MapPin } from 'lucide-react';
import type { JourneyOption, StopRecord, TransitRoute } from '../../lib/types';
import type { Language, Translations } from '../../lib/i18n';
import { SchematicMap } from './SchematicMap';
import { BusStopGuideSheet } from './BusStopGuideSheet';

const LeafletMap = dynamic(() => import('./LeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[500px] sm:h-[580px] rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-center text-sm text-light-on-surface-variant">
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
  lang,
  t,
}: TransitMapTabProps) {
  const [viewMode, setViewMode] = useState<'schematic' | 'leaflet'>(selectedRoute ? 'leaflet' : 'schematic');
  const [selectedStop, setSelectedStop] = useState<StopRecord | null>(null);

  useEffect(() => {
    if (selectedRoute) setViewMode('leaflet');
  }, [selectedRoute]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-xl font-bold text-light-on-surface dark:text-dark-on-surface">
            Gurugram Bus &amp; Rapid Metro Map
          </h1>
          <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Click any stop to open the Exact Bus Stop Guide with boarding side &amp; live upcoming buses.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
            <button
              type="button"
              onClick={() => setViewMode('schematic')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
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
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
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
      </div>

      {(activeJourney || selectedRoute) && (
        <div className="rounded-lg bg-light-primary-container/70 dark:bg-dark-primary-container/40 border border-light-primary/25 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-light-on-primary-container dark:text-dark-on-primary-container tabular-nums">
            {selectedRoute
              ? `Route ${selectedRoute.routeNumber}: ${selectedRoute.source} ↔ ${selectedRoute.destination} (UP solid • DOWN dashed)`
              : `Highlighting trip: ${activeJourney!.legs.map((l) => `${l.routeNumber}`).join(' → ')} (${activeJourney!.totalJourneyMinutes} min)`}
          </span>
          <button
            type="button"
            onClick={onClearActiveJourney}
            className="font-bold text-light-primary dark:text-dark-primary hover:underline"
          >
            Show full network
          </button>
        </div>
      )}

      {viewMode === 'schematic' ? (
        <SchematicMap stops={stops} activeJourney={activeJourney} onSelectStop={setSelectedStop} />
      ) : (
        <LeafletMap
          stops={stops}
          activeJourney={activeJourney}
          selectedRoute={selectedRoute}
          onSelectStop={setSelectedStop}
        />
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
