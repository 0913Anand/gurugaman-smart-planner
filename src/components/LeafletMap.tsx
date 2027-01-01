'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { JourneyOption, StopRecord, TransitRoute } from '../../lib/types';

interface LeafletMapProps {
  stops: StopRecord[];
  activeJourney: JourneyOption | null;
  selectedRoute?: TransitRoute | null;
  onSelectStop: (stop: StopRecord) => void;
}

export default function LeafletMap({ stops, activeJourney, selectedRoute, onSelectStop }: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectStop);
  onSelectRef.current = onSelectStop;
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const sync = () => setIsDark(document.documentElement.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [28.4595, 77.058],
      zoom: 12,
      zoomControl: true,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Draw real stops and active journey polylines
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();

    const stopById = new Map(stops.map((s) => [s.stopId, s]));
    const activeStopIds = new Set<string>();

    const busColor = isDark ? '#7CB8F7' : '#0B2545';
    const metroColor = isDark ? '#2DD4BF' : '#0F766E';
    const goldColor = isDark ? '#E5C158' : '#B8860B';

    // Draw full selected route (UP + DOWN corridors) from Routes (47) tab
    if (selectedRoute && selectedRoute.directions.length > 0) {
      const bounds: L.LatLngExpression[] = [];
      selectedRoute.directions.forEach((dir, idx) => {
        const coords: L.LatLngExpression[] = [];
        for (const st of dir.stops) {
          const meta = stopById.get(st.stopId);
          if (meta) {
            coords.push([meta.lat, meta.lng]);
            bounds.push([meta.lat, meta.lng]);
            activeStopIds.add(meta.stopId);
          }
        }
        if (coords.length >= 2) {
          L.polyline(coords, {
            color: idx === 0 ? busColor : metroColor,
            weight: 5,
            dashArray: idx === 1 ? '8 6' : undefined,
            opacity: 0.92,
          }).addTo(group);
        }
      });
      if (bounds.length >= 2) {
        map.fitBounds(L.latLngBounds(bounds), { padding: [48, 48], maxZoom: 15 });
      }
    } else if (activeJourney) {
      const bounds: L.LatLngExpression[] = [];
      activeJourney.legs.forEach((leg, legIdx) => {
        const coords: L.LatLngExpression[] = [];
        for (const st of leg.stopTimes) {
          const meta = stopById.get(st.stopId);
          if (meta) {
            coords.push([meta.lat, meta.lng]);
            bounds.push([meta.lat, meta.lng]);
            activeStopIds.add(meta.stopId);
          }
        }
        if (coords.length >= 2) {
          L.polyline(coords, {
            color: legIdx === 0 ? busColor : metroColor,
            weight: 5,
            opacity: 0.94,
          }).addTo(group);
        }
      });
      if (bounds.length >= 2) {
        map.fitBounds(L.latLngBounds(bounds), { padding: [48, 48], maxZoom: 15 });
      }
    }

    // Plot hubs, metro stations, and sampled stops (keep smooth on mobile)
    const toPlot = stops.filter(
      (s) =>
        activeStopIds.has(s.stopId) ||
        s.category === 'metro' ||
        s.category === 'hub' ||
        s.routesServing.length >= 3
    );

    for (const s of toPlot) {
      const isActive = activeStopIds.has(s.stopId);
      const isMetro = s.category === 'metro';
      const marker = L.circleMarker([s.lat, s.lng], {
        radius: isActive ? 8 : isMetro ? 7 : s.category === 'hub' ? 6 : 4,
        color: isMetro ? metroColor : isActive ? goldColor : busColor,
        fillColor: isMetro ? (isDark ? '#0B1320' : '#FFFFFF') : isActive ? goldColor : busColor,
        fillOpacity: isActive ? 1 : 0.92,
        weight: isMetro || isActive ? 3 : 1.5,
      });
      marker.bindTooltip(`${s.name} (${s.routesServing.length} routes)`, { direction: 'top', offset: [0, -6] });
      marker.on('click', () => onSelectRef.current(s));
      marker.addTo(group);
    }
  }, [stops, activeJourney, selectedRoute, isDark]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[500px] sm:h-[580px] rounded-xl border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden"
    />
  );
}
