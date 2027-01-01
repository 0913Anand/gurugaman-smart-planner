'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { JourneyOption, StopRecord, TransitRoute } from '../../lib/types';
import type { MapLayerFilter } from './SchematicMap';

interface LeafletMapProps {
  stops: StopRecord[];
  activeJourney: JourneyOption | null;
  selectedRoute?: TransitRoute | null;
  directionFilter: 'both' | 'UP' | 'DOWN';
  layerFilter: MapLayerFilter;
  focusedStop: StopRecord | null;
  userCoords: { lat: number; lng: number } | null;
  locateTrigger: number;
  onSelectStop: (stop: StopRecord) => void;
  onZoomChange?: (zoom: number) => void;
}

const METRO_SVG =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16"/><circle cx="8.5" cy="14.5" r="1"/><circle cx="15.5" cy="14.5" r="1"/><path d="M8 18l-2 3M16 18l2 3"/></svg>';

const BUS_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="13" rx="3"/><path d="M3 11h18"/><circle cx="7.5" cy="14" r="1"/><circle cx="16.5" cy="14" r="1"/><path d="M6 17v2.5M18 17v2.5"/></svg>';

export default function LeafletMap({
  stops,
  activeJourney,
  selectedRoute,
  directionFilter,
  layerFilter,
  focusedStop,
  userCoords,
  locateTrigger,
  onSelectStop,
  onZoomChange,
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectStop);
  onSelectRef.current = onSelectStop;
  const onZoomRef = useRef(onZoomChange);
  onZoomRef.current = onZoomChange;

  const [isDark, setIsDark] = useState(false);
  const [zoom, setZoom] = useState(12);
  const [boundsKey, setBoundsKey] = useState('');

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
    userLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const handleMove = () => {
      const z = map.getZoom();
      setZoom(z);
      onZoomRef.current?.(z);
      setBoundsKey(map.getBounds().toBBoxString());
    };
    map.on('zoomend moveend', handleMove);
    handleMove();

    return () => {
      map.off('zoomend moveend', handleMove);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      userLayerRef.current = null;
    };
  }, []);

  // #3 Fly to focused stop when searched from Map Quick Search
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedStop) return;
    map.flyTo([focusedStop.lat, focusedStop.lng], Math.max(15, map.getZoom()), { duration: 0.6 });
  }, [focusedStop]);

  // #6 Fly to user's GPS location and show pulsing blue dot
  useEffect(() => {
    const map = mapRef.current;
    const uGroup = userLayerRef.current;
    if (!map || !uGroup) return;
    uGroup.clearLayers();
    if (!userCoords) return;
    const icon = L.divIcon({
      className: 'gg-pin-wrap',
      html: '<div class="gg-pin-user" title="You are here"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });
    L.marker([userCoords.lat, userCoords.lng], { icon }).bindTooltip('You are here', { direction: 'top' }).addTo(uGroup);
    if (locateTrigger > 0) {
      map.flyTo([userCoords.lat, userCoords.lng], 14, { duration: 0.6 });
    }
  }, [userCoords, locateTrigger]);

  // Fit bounds when activeJourney / selectedRoute changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const stopById = new Map(stops.map((s) => [s.stopId, s]));
    const pts: L.LatLngExpression[] = [];
    if (selectedRoute) {
      const dirs =
        directionFilter === 'both'
          ? selectedRoute.directions
          : selectedRoute.directions.filter((d) => d.direction === directionFilter);
      for (const d of dirs) {
        for (const st of d.stops) {
          const m = stopById.get(st.stopId);
          if (m) pts.push([m.lat, m.lng]);
        }
      }
    } else if (activeJourney) {
      for (const leg of activeJourney.legs) {
        for (const st of leg.stopTimes) {
          const m = stopById.get(st.stopId);
          if (m) pts.push([m.lat, m.lng]);
        }
      }
    }
    if (pts.length >= 2) {
      map.fitBounds(L.latLngBounds(pts), { padding: [52, 52], maxZoom: 15 });
    }
  }, [activeJourney, selectedRoute, directionFilter, stops]);

  // Render routes, custom Bus/Metro pins, trip badges & zoom-aware local stops
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();

    const stopById = new Map(stops.map((s) => [s.stopId, s]));
    const activeStopIds = new Set<string>();
    const routeDistByStop = new Map<string, number>();

    const busColor = isDark ? '#7CB8F7' : '#0B2545';
    const metroColor = isDark ? '#2DD4BF' : '#0F766E';
    const goldColor = isDark ? '#E5C158' : '#B8860B';

    const makeIcon = (cls: string, svg: string, size: number) =>
      L.divIcon({
        className: 'gg-pin-wrap',
        html: `<div class="gg-pin ${cls}">${svg}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

    const tripBadges: { stop: StopRecord; label: string; cls: string }[] = [];

    if (selectedRoute && selectedRoute.directions.length > 0) {
      const dirs =
        directionFilter === 'both'
          ? selectedRoute.directions
          : selectedRoute.directions.filter((d) => d.direction === directionFilter);

      dirs.forEach((dir, idx) => {
        const coords: L.LatLngExpression[] = [];
        for (const st of dir.stops) {
          const meta = stopById.get(st.stopId);
          if (meta) {
            coords.push([meta.lat, meta.lng]);
            activeStopIds.add(meta.stopId);
            if (!routeDistByStop.has(meta.stopId)) routeDistByStop.set(meta.stopId, st.distanceKm);
          }
        }
        if (coords.length >= 2) {
          const baseCol = dir.direction === 'UP' ? busColor : metroColor;
          L.polyline(coords, {
            color: baseCol,
            weight: 6,
            dashArray: idx === 1 && directionFilter === 'both' ? '10 6' : undefined,
            opacity: 0.9,
          }).addTo(group);
          // #4 Animated direction flow overlay
          L.polyline(coords, {
            color: '#FFFFFF',
            weight: 2,
            dashArray: '6 8',
            opacity: 0.85,
            className: 'animated-route-flow',
          }).addTo(group);
        }
      });
    } else if (activeJourney) {
      activeJourney.legs.forEach((leg, legIdx) => {
        const coords: L.LatLngExpression[] = [];
        for (const st of leg.stopTimes) {
          const meta = stopById.get(st.stopId);
          if (meta) {
            coords.push([meta.lat, meta.lng]);
            activeStopIds.add(meta.stopId);
          }
        }
        if (coords.length >= 2) {
          L.polyline(coords, {
            color: legIdx === 0 ? busColor : metroColor,
            weight: 6,
            opacity: 0.92,
          }).addTo(group);
          L.polyline(coords, {
            color: '#FFFFFF',
            weight: 2,
            dashArray: '6 8',
            opacity: 0.85,
            className: 'animated-route-flow',
          }).addTo(group);
        }
        const bStop = stopById.get(leg.boardStopId);
        const aStop = stopById.get(leg.alightStopId);
        if (legIdx === 0 && bStop) tripBadges.push({ stop: bStop, label: `Board ${leg.routeNumber}`, cls: 'gg-pin-trip-board' });
        if (legIdx === 1 && bStop) tripBadges.push({ stop: bStop, label: `⇄ Switch ${leg.routeNumber}`, cls: 'gg-pin-trip-switch' });
        if (legIdx === activeJourney.legs.length - 1 && aStop) tripBadges.push({ stop: aStop, label: 'Get Off', cls: 'gg-pin-trip-alight' });
      });
    }

    const bounds = map.getBounds();
    const showAllLocal = zoom >= 14;

    for (const s of stops) {
      const isActive = activeStopIds.has(s.stopId);
      const isFocused = focusedStop?.stopId === s.stopId;
      const isMetro = s.category === 'metro' || Boolean(s.isMetroStation);
      const isHub = s.category === 'hub';
      const isNcr =
        s.hubId === 'hub-dwarka-sec-21' ||
        s.hubId === 'hub-faridabad-nit' ||
        s.hubId === 'hub-noida-sec-62' ||
        s.hubId === 'hub-imt-manesar';

      // #2 Layer filter
      if (!isActive && !isFocused) {
        if (layerFilter === 'metro' && !isMetro) continue;
        if (layerFilter === 'bus' && isMetro) continue;
        if (layerFilter === 'ncr' && !isNcr) continue;
      }

      // #5 Zoom-aware smart stops (keep clean zoomed out, reveal all 515 zoomed in!)
      if (!isActive && !isFocused && !isMetro && !isHub) {
        if (!showAllLocal) continue;
        if (!bounds.contains([s.lat, s.lng])) continue;
      }

      const distKm = routeDistByStop.get(s.stopId);
      const tip = `${s.name}${distKm !== undefined ? ` • ${distKm.toFixed(1)} km` : ''} (${s.routesServing.length} routes)`;

      if (isFocused) {
        L.circleMarker([s.lat, s.lng], {
          radius: 18,
          color: goldColor,
          fillColor: goldColor,
          fillOpacity: 0.25,
          weight: 2,
        }).addTo(group);
      }

      if (isMetro) {
        const isYellow = s.metroLines?.includes('Yellow Line') && !s.metroLines?.includes('Rapid Metro');
        const m = L.marker([s.lat, s.lng], {
          icon: makeIcon(isYellow ? 'gg-pin-metro-yellow' : 'gg-pin-metro', METRO_SVG, 26),
        });
        m.bindTooltip(tip, { direction: 'top', offset: [0, -12] });
        m.on('click', () => onSelectRef.current(s));
        m.addTo(group);
      } else if (isHub || isActive || isFocused) {
        const m = L.marker([s.lat, s.lng], {
          icon: makeIcon('gg-pin-bus', BUS_SVG, isActive || isFocused ? 26 : 22),
        });
        m.bindTooltip(tip, { direction: 'top', offset: [0, -11] });
        m.on('click', () => onSelectRef.current(s));
        m.addTo(group);
      } else {
        // Local stop circle marker revealed at zoom >= 14
        const cm = L.circleMarker([s.lat, s.lng], {
          radius: 4.5,
          color: busColor,
          fillColor: isDark ? '#0B1320' : '#FFFFFF',
          fillOpacity: 0.95,
          weight: 2,
        });
        cm.bindTooltip(tip, { direction: 'top', offset: [0, -5] });
        cm.on('click', () => onSelectRef.current(s));
        cm.addTo(group);
      }
    }

    // Active Trip pill badges (Board / Switch / Get Off)
    for (const tb of tripBadges) {
      const icon = L.divIcon({
        className: 'gg-pin-wrap',
        html: `<div class="gg-pin-trip ${tb.cls}">${tb.label}</div>`,
        iconSize: [96, 24],
        iconAnchor: [48, 30],
      });
      L.marker([tb.stop.lat, tb.stop.lng], { icon, interactive: true })
        .on('click', () => onSelectRef.current(tb.stop))
        .addTo(group);
    }
  }, [stops, activeJourney, selectedRoute, directionFilter, layerFilter, focusedStop, isDark, zoom, boundsKey]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[460px] sm:h-[560px] rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden shadow-card dark:shadow-card-dark"
    />
  );
}
