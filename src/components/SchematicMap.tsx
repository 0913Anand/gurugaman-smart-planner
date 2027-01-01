'use client';

import { useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import type { JourneyOption, StopRecord } from '../../lib/types';

interface SchematicMapProps {
  stops: StopRecord[];
  activeJourney: JourneyOption | null;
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
}

// Carefully staggered non-overlapping schematic layout of Gurugram's core transit hubs
const NODES: NodeDef[] = [
  { hubId: 'hub-dwarka-sec-21', label: 'Dwarka Sec-21', x: 180, y: 72, dx: -14, dy: 4, anchor: 'end', isMetro: true },
  { hubId: 'hub-gurugram-railway', label: 'Railway Station', x: 120, y: 245, dx: -12, dy: -10, anchor: 'end' },
  { hubId: 'hub-basai-chowk', label: 'Basai Chowk', x: 105, y: 340, dx: 0, dy: 20, anchor: 'middle' },
  { hubId: 'hub-gurugram-bus-stand', label: 'Bus Stand', x: 255, y: 270, dx: 0, dy: -14, anchor: 'middle' },
  { hubId: 'hub-mahaveer-chowk', label: 'Mahaveer Chowk', x: 315, y: 235, dx: 0, dy: -13, anchor: 'middle' },
  { hubId: 'hub-hero-honda-chowk', label: 'Hero Honda Chowk', x: 195, y: 425, dx: -12, dy: 18, anchor: 'end' },
  { hubId: 'hub-imt-manesar', label: 'IMT Manesar', x: 95, y: 515, dx: 12, dy: 5, anchor: 'start' },
  { hubId: 'hub-rajiv-chowk', label: 'Rajiv Chowk', x: 335, y: 355, dx: -14, dy: 5, anchor: 'end' },
  { hubId: 'hub-subhash-chowk', label: 'Subhash Chowk', x: 385, y: 435, dx: -12, dy: 5, anchor: 'end' },
  { hubId: 'hub-bakhtawar-chowk', label: 'Bakhtawar Chowk', x: 465, y: 420, dx: 0, dy: -13, anchor: 'middle' },
  { hubId: 'hub-badshahpur', label: 'Badshahpur', x: 385, y: 520, dx: 14, dy: 4, anchor: 'start' },
  { hubId: 'hub-sohna-bus-stand', label: 'Sohna Bus Stand', x: 385, y: 585, dx: 14, dy: 4, anchor: 'start' },

  // Yellow Line Spine
  { hubId: 'hub-millennium-city-centre', label: 'Millennium City Ctr', x: 520, y: 280, dx: -14, dy: -12, anchor: 'end', isMetro: true },
  { hubId: 'hub-iffco-chowk', label: 'IFFCO Chowk', x: 520, y: 215, dx: -14, dy: -11, anchor: 'end', isMetro: true },
  { hubId: 'hub-mg-road-metro', label: 'MG Road', x: 575, y: 170, dx: -12, dy: -10, anchor: 'end', isMetro: true },
  { hubId: 'hub-sikanderpur-metro', label: 'Sikanderpur', x: 645, y: 160, dx: 0, dy: -15, anchor: 'middle', isMetro: true },
  { hubId: 'hub-guru-dronacharya-metro', label: 'Guru Dronacharya', x: 735, y: 160, dx: 0, dy: 20, anchor: 'middle', isMetro: true },

  // Rapid Metro North Loop
  { hubId: 'hub-cyber-hub', label: 'Cyber Hub', x: 590, y: 95, dx: 0, dy: -14, anchor: 'middle', isMetro: true },
  { hubId: 'hub-moulsari-avenue', label: 'Moulsari Ave', x: 690, y: 95, dx: 12, dy: 4, anchor: 'start', isMetro: true },

  // Golf Course Road Rapid Metro South
  { hubId: 'hub-phase-1-metro', label: 'Phase 1 Metro', x: 645, y: 245, dx: 14, dy: 4, anchor: 'start', isMetro: true },
  { hubId: 'hub-sector-42-43-metro', label: 'Sec 42-43 Metro', x: 645, y: 315, dx: 14, dy: 4, anchor: 'start', isMetro: true },
  { hubId: 'hub-sector-53-54-metro', label: 'Sec 53-54 Metro', x: 645, y: 385, dx: 14, dy: 4, anchor: 'start', isMetro: true },
  { hubId: 'hub-sector-55-56-metro', label: 'Sec 55-56 Metro', x: 645, y: 460, dx: 14, dy: 4, anchor: 'start', isMetro: true },

  // NCR Links
  { hubId: 'hub-faridabad-nit', label: 'Faridabad NIT', x: 840, y: 300, dx: 0, dy: 20, anchor: 'middle' },
  { hubId: 'hub-noida-sec-62', label: 'Noida Sec 62', x: 855, y: 115, dx: 0, dy: -14, anchor: 'middle' },
];

const EDGES: { from: string; to: string; line: 'yellow' | 'rapid' | 'bus' | 'ncr' }[] = [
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
  // Core GMCBL bus corridors
  { from: 'hub-dwarka-sec-21', to: 'hub-cyber-hub', line: 'ncr' },
  { from: 'hub-dwarka-sec-21', to: 'hub-gurugram-railway', line: 'ncr' },
  { from: 'hub-gurugram-railway', to: 'hub-basai-chowk', line: 'bus' },
  { from: 'hub-gurugram-railway', to: 'hub-gurugram-bus-stand', line: 'bus' },
  { from: 'hub-gurugram-bus-stand', to: 'hub-mahaveer-chowk', line: 'bus' },
  { from: 'hub-mahaveer-chowk', to: 'hub-iffco-chowk', line: 'bus' },
  { from: 'hub-gurugram-bus-stand', to: 'hub-rajiv-chowk', line: 'bus' },
  { from: 'hub-basai-chowk', to: 'hub-hero-honda-chowk', line: 'bus' },
  { from: 'hub-hero-honda-chowk', to: 'hub-imt-manesar', line: 'bus' },
  { from: 'hub-hero-honda-chowk', to: 'hub-rajiv-chowk', line: 'bus' },
  { from: 'hub-rajiv-chowk', to: 'hub-millennium-city-centre', line: 'bus' },
  { from: 'hub-rajiv-chowk', to: 'hub-subhash-chowk', line: 'bus' },
  { from: 'hub-subhash-chowk', to: 'hub-bakhtawar-chowk', line: 'bus' },
  { from: 'hub-bakhtawar-chowk', to: 'hub-millennium-city-centre', line: 'bus' },
  { from: 'hub-subhash-chowk', to: 'hub-badshahpur', line: 'bus' },
  { from: 'hub-badshahpur', to: 'hub-sohna-bus-stand', line: 'bus' },
  { from: 'hub-bakhtawar-chowk', to: 'hub-sector-55-56-metro', line: 'bus' },
  { from: 'hub-millennium-city-centre', to: 'hub-phase-1-metro', line: 'bus' },
  // NCR Express
  { from: 'hub-phase-1-metro', to: 'hub-faridabad-nit', line: 'ncr' },
  { from: 'hub-guru-dronacharya-metro', to: 'hub-noida-sec-62', line: 'ncr' },
];

export function SchematicMap({ stops, activeJourney, onSelectStop }: SchematicMapProps) {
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

  const highlightedHubIds = useMemo(() => {
    const set = new Set<string>();
    if (!activeJourney) return set;
    for (const leg of activeJourney.legs) {
      for (const st of leg.stopTimes) {
        const meta = stops.find((s) => s.stopId === st.stopId);
        if (meta?.hubId) set.add(meta.hubId);
      }
    }
    return set;
  }, [activeJourney, stops]);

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
          {/* Soft subtle grid */}
          <defs>
            <pattern id="transitGrid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeOpacity="0.06" strokeWidth="1" />
            </pattern>
          </defs>
          <rect x="-200" y="-200" width="1400" height="1100" fill="url(#transitGrid)" />

          {/* Edges */}
          {EDGES.map((edge, idx) => {
            const a = nodeById.get(edge.from);
            const b = nodeById.get(edge.to);
            if (!a || !b) return null;
            const isHighlighted = highlightedHubIds.has(edge.from) && highlightedHubIds.has(edge.to);
            const stroke =
              edge.line === 'rapid'
                ? 'var(--metro-line)'
                : edge.line === 'yellow'
                  ? 'var(--yellow-line)'
                  : edge.line === 'ncr'
                    ? 'var(--ncr-line)'
                    : 'var(--bus-line)';

            return (
              <line
                key={idx}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={stroke}
                strokeWidth={isHighlighted ? 7 : edge.line === 'ncr' ? 2.5 : 4}
                strokeDasharray={edge.line === 'ncr' ? '7 5' : undefined}
                strokeLinecap="round"
                opacity={highlightedHubIds.size > 0 && !isHighlighted ? 0.25 : 0.9}
              />
            );
          })}

          {/* Nodes */}
          {NODES.map((node) => {
            const stop = hubToStop.get(node.hubId);
            const isHighlighted = highlightedHubIds.has(node.hubId);
            const isTransfer = activeJourney?.transferHubId === node.hubId;
            return (
              <g
                key={node.hubId}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  if (stop) onSelectStop(stop);
                }}
              >
                {isHighlighted && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isTransfer ? 14 : 12}
                    fill={isTransfer ? '#FEF3C7' : '#E0F7F4'}
                    opacity="0.9"
                  />
                )}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={isTransfer ? 8 : node.isMetro ? 7 : 5.5}
                  fill={isTransfer ? 'var(--yellow-line)' : node.isMetro ? '#FFFFFF' : 'var(--bus-node)'}
                  stroke={isTransfer ? '#6B4408' : node.isMetro ? 'var(--metro-line)' : 'var(--label-halo)'}
                  strokeWidth={node.isMetro ? 3 : 2}
                />
                <text
                  x={node.x + node.dx}
                  y={node.y + node.dy}
                  textAnchor={node.anchor}
                  className="fill-slate-900 dark:fill-slate-100 text-[11px] font-semibold"
                  style={{ paintOrder: 'stroke', stroke: 'var(--label-halo, rgba(255,255,255,0.85))', strokeWidth: 3 }}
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
        <span className="w-4 h-1 rounded-full inline-block" style={{ backgroundColor: 'var(--bus-line)' }} /> GMCBL Bus
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-4 h-1 rounded-full inline-block" style={{ backgroundColor: 'var(--metro-line)' }} /> Rapid Metro
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-4 h-1 rounded-full inline-block" style={{ backgroundColor: 'var(--yellow-line)' }} /> Yellow Line
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-4 h-0.5 border-t-2 border-dashed inline-block" style={{ borderColor: 'var(--ncr-line)' }} /> NCR Link
      </span>
    </div>
    </div>
  );
}
