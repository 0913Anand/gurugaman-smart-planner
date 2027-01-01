'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import type { JourneyOption, StopRecord, TransitRoute } from '../../lib/types';

export type MapLayerFilter = 'all' | 'bus' | 'metro' | 'ncr';

interface SchematicMapProps {
  stops: StopRecord[];
  activeJourney: JourneyOption | null;
  selectedRoute?: TransitRoute | null;
  layerFilter: MapLayerFilter;
  focusedStopId?: string | null;
  onSelectStop: (stop: StopRecord) => void;
}

interface NodeDef {
  hubId: string;
  label: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  anchor: 'start' | 'end' | 'middle';
  isMetro?: boolean;
  metroKind?: 'yellow' | 'rapid' | 'interchange';
}

const NODES: NodeDef[] = [
  { hubId: 'hub-dwarka-sec-21', label: 'Dwarka Sec-21', x: 180, y: 72, dx: -16, dy: 4, anchor: 'end', isMetro: true, metroKind: 'rapid' },
  { hubId: 'hub-gurugram-railway', label: 'Railway Station', x: 120, y: 245, dx: -15, dy: -12, anchor: 'end' },
  { hubId: 'hub-basai-chowk', label: 'Basai Chowk', x: 105, y: 340, dx: 0, dy: 24, anchor: 'middle' },
  { hubId: 'hub-gurugram-bus-stand', label: 'Bus Stand', x: 255, y: 270, dx: 0, dy: -17, anchor: 'middle' },
  { hubId: 'hub-mahaveer-chowk', label: 'Mahaveer Chowk', x: 315, y: 235, dx: 0, dy: -17, anchor: 'middle' },
  { hubId: 'hub-hero-honda-chowk', label: 'Hero Honda Chowk', x: 195, y: 425, dx: -15, dy: 20, anchor: 'end' },
  { hubId: 'hub-imt-manesar', label: 'IMT Manesar', x: 95, y: 515, dx: 16, dy: 5, anchor: 'start' },
  { hubId: 'hub-rajiv-chowk', label: 'Rajiv Chowk', x: 335, y: 355, dx: -17, dy: 5, anchor: 'end' },
  { hubId: 'hub-subhash-chowk', label: 'Subhash Chowk', x: 385, y: 435, dx: -16, dy: 5, anchor: 'end' },
  { hubId: 'hub-bakhtawar-chowk', label: 'Bakhtawar Chowk', x: 465, y: 420, dx: 0, dy: -17, anchor: 'middle' },
  { hubId: 'hub-badshahpur', label: 'Badshahpur', x: 385, y: 520, dx: 17, dy: 4, anchor: 'start' },
  { hubId: 'hub-sohna-bus-stand', label: 'Sohna Bus Stand', x: 385, y: 585, dx: 17, dy: 4, anchor: 'start' },

  // Yellow Line Spine
  { hubId: 'hub-millennium-city-centre', label: 'Millennium City Ctr', x: 520, y: 280, dx: -17, dy: -12, anchor: 'end', isMetro: true, metroKind: 'yellow' },
  { hubId: 'hub-iffco-chowk', label: 'IFFCO Chowk', x: 520, y: 215, dx: -17, dy: -12, anchor: 'end', isMetro: true, metroKind: 'yellow' },
  { hubId: 'hub-mg-road-metro', label: 'MG Road', x: 575, y: 170, dx: -14, dy: -13, anchor: 'end', isMetro: true, metroKind: 'yellow' },
  { hubId: 'hub-sikanderpur-metro', label: 'Sikanderpur', x: 645, y: 160, dx: 0, dy: -19, anchor: 'middle', isMetro: true, metroKind: 'interchange' },
  { hubId: 'hub-guru-dronacharya-metro', label: 'Guru Dronacharya', x: 735, y: 160, dx: 0, dy: 24, anchor: 'middle', isMetro: true, metroKind: 'yellow' },

  // Rapid Metro North Loop
  { hubId: 'hub-cyber-hub', label: 'Cyber Hub', x: 590, y: 95, dx: 0, dy: -17, anchor: 'middle', isMetro: true, metroKind: 'rapid' },
  { hubId: 'hub-moulsari-avenue', label: 'Moulsari Ave', x: 690, y: 95, dx: 16, dy: 4, anchor: 'start', isMetro: true, metroKind: 'rapid' },

  // Golf Course Road Rapid Metro South
  { hubId: 'hub-phase-1-metro', label: 'Phase 1 Metro', x: 645, y: 245, dx: 17, dy: 4, anchor: 'start', isMetro: true, metroKind: 'rapid' },
  { hubId: 'hub-sector-42-43-metro', label: 'Sec 42-43 Metro', x: 645, y: 315, dx: 17, dy: 4, anchor: 'start', isMetro: true, metroKind: 'rapid' },
  { hubId: 'hub-sector-53-54-metro', label: 'Sec 53-54 Metro', x: 645, y: 385, dx: 17, dy: 4, anchor: 'start', isMetro: true, metroKind: 'rapid' },
  { hubId: 'hub-sector-55-56-metro', label: 'Sec 55-56 Metro', x: 645, y: 460, dx: 17, dy: 4, anchor: 'start', isMetro: true, metroKind: 'rapid' },

  // NCR Links
  { hubId: 'hub-faridabad-nit', label: 'Faridabad NIT', x: 840, y: 300, dx: 0, dy: 24, anchor: 'middle' },
  { hubId: 'hub-noida-sec-62', label: 'Noida Sec 62', x: 855, y: 115, dx: 0, dy: -17, anchor: 'middle' },
];

const EDGES: { from: string; to: string; line: 'yellow' | 'rapid' | 'bus' | 'ncr'; badge?: string }[] = [
  // Yellow Line
  { from: 'hub-millennium-city-centre', to: 'hub-iffco-chowk', line: 'yellow' },
  { from: 'hub-iffco-chowk', to: 'hub-mg-road-metro', line: 'yellow' },
  { from: 'hub-mg-road-metro', to: 'hub-sikanderpur-metro', line: 'yellow' },
  { from: 'hub-sikanderpur-metro', to: 'hub-guru-dronacharya-metro', line: 'yellow' },
  // Rapid Metro
  { from: 'hub-sikanderpur-metro', to: 'hub-cyber-hub', line: 'rapid' },
  { from: 'hub-cyber-hub', to: 'hub-moulsari-avenue', line: 'rapid' },
  { from: 'hub-moulsari-avenue', to: 'hub-sikanderpur-metro', line: 'rapid' },
  { from: 'hub-sikanderpur-metro', to: 'hub-phase-1-metro', line: 'rapid' },
  { from: 'hub-phase-1-metro', to: 'hub-sector-42-43-metro', line: 'rapid' },
  { from: 'hub-sector-42-43-metro', to: 'hub-sector-53-54-metro', line: 'rapid' },
  { from: 'hub-sector-53-54-metro', to: 'hub-sector-55-56-metro', line: 'rapid' },
  // Core GMCBL bus corridors with real popular route badges
  { from: 'hub-dwarka-sec-21', to: 'hub-cyber-hub', line: 'ncr', badge: '307' },
  { from: 'hub-dwarka-sec-21', to: 'hub-gurugram-railway', line: 'ncr', badge: '127A' },
  { from: 'hub-gurugram-railway', to: 'hub-basai-chowk', line: 'bus' },
  { from: 'hub-gurugram-railway', to: 'hub-gurugram-bus-stand', line: 'bus', badge: '112' },
  { from: 'hub-gurugram-bus-stand', to: 'hub-mahaveer-chowk', line: 'bus' },
  { from: 'hub-mahaveer-chowk', to: 'hub-iffco-chowk', line: 'bus', badge: '215B' },
  { from: 'hub-gurugram-bus-stand', to: 'hub-rajiv-chowk', line: 'bus', badge: '134' },
  { from: 'hub-basai-chowk', to: 'hub-hero-honda-chowk', line: 'bus' },
  { from: 'hub-hero-honda-chowk', to: 'hub-imt-manesar', line: 'bus', badge: '254B' },
  { from: 'hub-hero-honda-chowk', to: 'hub-rajiv-chowk', line: 'bus' },
  { from: 'hub-rajiv-chowk', to: 'hub-millennium-city-centre', line: 'bus', badge: '116E' },
  { from: 'hub-rajiv-chowk', to: 'hub-subhash-chowk', line: 'bus' },
  { from: 'hub-subhash-chowk', to: 'hub-bakhtawar-chowk', line: 'bus' },
  { from: 'hub-bakhtawar-chowk', to: 'hub-millennium-city-centre', line: 'bus' },
  { from: 'hub-subhash-chowk', to: 'hub-badshahpur', line: 'bus', badge: '218' },
  { from: 'hub-badshahpur', to: 'hub-sohna-bus-stand', line: 'bus' },
  { from: 'hub-bakhtawar-chowk', to: 'hub-sector-55-56-metro', line: 'bus', badge: '112' },
  { from: 'hub-millennium-city-centre', to: 'hub-phase-1-metro', line: 'bus' },
  // NCR Express
  { from: 'hub-phase-1-metro', to: 'hub-faridabad-nit', line: 'ncr', badge: 'HR-FBD' },
  { from: 'hub-guru-dronacharya-metro', to: 'hub-noida-sec-62', line: 'ncr', badge: 'HR-NOI' },
];

export function SchematicMap({
  stops,
  activeJourney,
  selectedRoute,
  layerFilter,
  focusedStopId,
  onSelectStop,
}: SchematicMapProps) {
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; px: number; py: number }>({
    active: false,
    sx: 0,
    sy: 0,
    px: 0,
    py: 0,
  });

  const nodeById = useMemo(() => new Map(NODES.map((n) => [n.hubId, n])), []);

  const hubToStop = useMemo(() => {
    const m = new Map<string, StopRecord>();
    for (const s of stops) {
      if (s.hubId && !m.has(s.hubId)) m.set(s.hubId, s);
    }
    return m;
  }, [stops]);

  const focusedHubId = useMemo(() => {
    if (!focusedStopId) return null;
    return stops.find((s) => s.stopId === focusedStopId)?.hubId ?? null;
  }, [focusedStopId, stops]);

  useEffect(() => {
    if (!focusedHubId) return;
    const node = nodeById.get(focusedHubId);
    if (!node) return;
    const targetScale = 1.3;
    setScale(targetScale);
    setPan({ x: 470 - node.x * targetScale, y: 310 - node.y * targetScale });
  }, [focusedHubId, nodeById]);

  const highlightedHubIds = useMemo(() => {
    const set = new Set<string>();
    const stopById = new Map(stops.map((s) => [s.stopId, s]));
    if (selectedRoute) {
      for (const dir of selectedRoute.directions) {
        for (const st of dir.stops) {
          const meta = stopById.get(st.stopId);
          if (meta?.hubId) set.add(meta.hubId);
        }
      }
      return set;
    }
    if (!activeJourney) return set;
    for (const leg of activeJourney.legs) {
      for (const st of leg.stopTimes) {
        const meta = stopById.get(st.stopId);
        if (meta?.hubId) set.add(meta.hubId);
      }
    }
    return set;
  }, [activeJourney, selectedRoute, stops]);

  const isEdgeInFilter = (line: 'yellow' | 'rapid' | 'bus' | 'ncr') => {
    if (layerFilter === 'all') return true;
    if (layerFilter === 'metro') return line === 'yellow' || line === 'rapid';
    if (layerFilter === 'bus') return line === 'bus';
    return line === 'ncr';
  };

  const isNodeInFilter = (node: NodeDef) => {
    if (layerFilter === 'all') return true;
    if (layerFilter === 'metro') return Boolean(node.isMetro);
    if (layerFilter === 'ncr') {
      return (
        node.hubId === 'hub-dwarka-sec-21' ||
        node.hubId === 'hub-faridabad-nit' ||
        node.hubId === 'hub-noida-sec-62' ||
        node.hubId === 'hub-gurugram-railway' ||
        node.hubId === 'hub-cyber-hub' ||
        node.hubId === 'hub-phase-1-metro' ||
        node.hubId === 'hub-guru-dronacharya-metro'
      );
    }
    return !node.isMetro || node.hubId === 'hub-millennium-city-centre' || node.hubId === 'hub-iffco-chowk' || node.hubId === 'hub-phase-1-metro' || node.hubId === 'hub-sector-55-56-metro';
  };

  const handleReset = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="glass-surface relative w-full h-[460px] sm:h-[540px] rounded-2xl overflow-hidden select-none">
        {/* Zoom Controls */}
        <div className="absolute top-3 right-3 z-20 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2.4, Number((s + 0.25).toFixed(2))))}
            aria-label="Zoom in schematic map"
            className="glass-bar w-9 h-9 rounded-xl flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:opacity-90"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.65, Number((s - 0.25).toFixed(2))))}
            aria-label="Zoom out schematic map"
            className="glass-bar w-9 h-9 rounded-xl flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:opacity-90"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Fit schematic map"
            title="Fit to Trip"
            className="glass-bar w-9 h-9 rounded-xl flex items-center justify-center text-light-primary dark:text-dark-primary hover:opacity-90"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>

        <svg
          viewBox="0 0 940 620"
          className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
          onPointerDown={(e) => {
            dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
            (e.target as Element).setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            setPan({
              x: dragRef.current.px + (e.clientX - dragRef.current.sx),
              y: dragRef.current.py + (e.clientY - dragRef.current.sy),
            });
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
          }}
        >
          <g transform={`translate(${pan.x} ${pan.y}) scale(${scale})`}>
            <defs>
              <pattern id="transitGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeOpacity="0.06" strokeWidth="1" />
              </pattern>
            </defs>
            <rect x="-400" y="-400" width="1800" height="1500" fill="url(#transitGrid)" />

            {/* Edges */}
            {EDGES.map((edge, idx) => {
              const a = nodeById.get(edge.from);
              const b = nodeById.get(edge.to);
              if (!a || !b) return null;
              const isHighlighted = highlightedHubIds.has(edge.from) && highlightedHubIds.has(edge.to);
              const inFilter = isEdgeInFilter(edge.line);
              const stroke =
                edge.line === 'rapid'
                  ? 'var(--metro-line)'
                  : edge.line === 'yellow'
                    ? 'var(--yellow-line)'
                    : edge.line === 'ncr'
                      ? 'var(--ncr-line)'
                      : 'var(--bus-line)';

              const opacity = !inFilter
                ? 0.09
                : highlightedHubIds.size > 0 && !isHighlighted
                  ? 0.22
                  : 0.92;

              const mx = (a.x + b.x) / 2;
              const my = (a.y + b.y) / 2;

              return (
                <g key={idx}>
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={stroke}
                    strokeWidth={isHighlighted ? 7.5 : edge.line === 'ncr' ? 2.5 : 4.2}
                    strokeDasharray={edge.line === 'ncr' ? '7 5' : undefined}
                    strokeLinecap="round"
                    opacity={opacity}
                  />
                  {/* #4 Animated Direction Flow along highlighted journey/route */}
                  {isHighlighted && inFilter && (
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="#FFFFFF"
                      strokeWidth={2.5}
                      strokeDasharray="6 8"
                      strokeLinecap="round"
                      className="animated-route-flow"
                      opacity={0.9}
                    />
                  )}
                  {/* Real Popular Route Number Badges along major bus/NCR corridors */}
                  {edge.badge && inFilter && scale >= 0.8 && (
                    <g transform={`translate(${mx} ${my})`} opacity={highlightedHubIds.size > 0 && !isHighlighted ? 0.3 : 1}>
                      <rect
                        x={edge.badge.length > 4 ? -22 : -15}
                        y={-8}
                        width={edge.badge.length > 4 ? 44 : 30}
                        height={16}
                        rx={8}
                        fill={edge.line === 'ncr' ? '#334155' : 'var(--bus-line)'}
                        stroke="var(--label-halo)"
                        strokeWidth={1.5}
                      />
                      <text
                        x={0}
                        y={3.5}
                        textAnchor="middle"
                        className="fill-white text-[8.5px] font-bold tabular-nums"
                      >
                        {edge.badge}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Nodes with Custom Bus & Metro SVG Icons */}
            {NODES.map((node) => {
              const stop = hubToStop.get(node.hubId);
              const isHighlighted = highlightedHubIds.has(node.hubId);
              const isTransfer = activeJourney?.transferHubId === node.hubId;
              const isFocused = focusedHubId === node.hubId;
              const inFilter = isNodeInFilter(node);
              const nodeOpacity = !inFilter ? 0.2 : highlightedHubIds.size > 0 && !isHighlighted && !isFocused ? 0.45 : 1;

              const badgeBg = isTransfer
                ? 'var(--yellow-line)'
                : node.isMetro
                  ? node.metroKind === 'yellow'
                    ? 'var(--yellow-line)'
                    : 'var(--metro-line)'
                  : 'var(--bus-node)';

              return (
                <g
                  key={node.hubId}
                  transform={`translate(${node.x} ${node.y})`}
                  opacity={nodeOpacity}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (stop) onSelectStop(stop);
                  }}
                >
                  {(isHighlighted || isFocused || isTransfer) && (
                    <circle
                      r={isFocused ? 20 : 16}
                      fill={isFocused ? '#E5C158' : isTransfer ? '#E5C158' : '#2DD4BF'}
                      opacity={isFocused ? 0.35 : 0.22}
                    />
                  )}
                  {node.metroKind === 'interchange' && (
                    <circle r={13} fill="none" stroke="var(--yellow-line)" strokeWidth={2.5} />
                  )}

                  {/* Outer crisp icon badge */}
                  <circle
                    r={node.isMetro ? 10 : 8.5}
                    fill={badgeBg}
                    stroke="var(--label-halo)"
                    strokeWidth={2}
                  />

                  {/* Inline SVG Metro or Bus Icon */}
                  {node.isMetro ? (
                    <g transform="translate(-5.2 -5.2) scale(0.43)" fill="none" stroke="#FFFFFF" strokeWidth="2.4">
                      <rect x="4" y="3" width="16" height="15" rx="3" />
                      <path d="M4 11h16" />
                      <path d="M8 15h.01M16 15h.01" strokeLinecap="round" strokeWidth="3" />
                      <path d="M8 18l-2 3M16 18l2 3" strokeLinecap="round" />
                    </g>
                  ) : (
                    <g transform="translate(-4.6 -4.6) scale(0.38)" fill="none" stroke="#0B1320" strokeWidth="2.4">
                      <rect x="3" y="4" width="18" height="13" rx="2.5" stroke="currentColor" className="text-white dark:text-slate-950" />
                      <path d="M3 10h18" stroke="currentColor" className="text-white dark:text-slate-950" />
                      <circle cx="7.5" cy="14" r="1" fill="currentColor" className="text-white dark:text-slate-950" />
                      <circle cx="16.5" cy="14" r="1" fill="currentColor" className="text-white dark:text-slate-950" />
                    </g>
                  )}

                  <text
                    x={node.dx}
                    y={node.dy}
                    textAnchor={node.anchor}
                    className="fill-slate-900 dark:fill-slate-100 text-[11px] font-semibold"
                    style={{ paintOrder: 'stroke', stroke: 'var(--label-halo)', strokeWidth: 3.5 }}
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Non-overlapping Legend Strip below the map */}
      <div className="glass-surface flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3.5 py-2 rounded-xl text-[11px] font-semibold">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] text-white" style={{ backgroundColor: 'var(--bus-line)' }}>🚌</span>
          GMCBL Bus
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] text-white" style={{ backgroundColor: 'var(--metro-line)' }}>🚇</span>
          Rapid Metro
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] text-white" style={{ backgroundColor: 'var(--yellow-line)' }}>M</span>
          Yellow Line
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-0.5 border-t-2 border-dashed inline-block" style={{ borderColor: 'var(--ncr-line)' }} /> NCR Link
        </span>
      </div>
    </div>
  );
}
