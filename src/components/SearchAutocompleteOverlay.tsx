'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  ArrowLeft,
  LocateFixed,
  TrainFront,
  Building2,
  MapPin,
  Clock,
  Loader2,
  Mic,
  MicOff,
} from 'lucide-react';
import { searchStops } from '../../lib/routingEngine';
import { useBackClose } from '../../lib/useBackClose';
import type { StopRecord } from '../../lib/types';
import type { Language, Translations } from '../../lib/i18n';

interface SearchAutocompleteOverlayProps {
  open: boolean;
  mode: 'from' | 'to';
  stops: StopRecord[];
  recentStopIds: string[];
  lang: Language;
  locating: boolean;
  locationError: string | null;
  onUseNearest: () => void;
  onSelect: (stop: StopRecord) => void;
  onClose: () => void;
  t: Translations;
}

export function SearchAutocompleteOverlay({
  open,
  mode,
  stops,
  recentStopIds,
  lang,
  locating,
  locationError,
  onUseNearest,
  onSelect,
  onClose,
  t,
}: SearchAutocompleteOverlayProps) {
  const [query, setQuery] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceMsg, setVoiceMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useBackClose(open, onClose, 'search');

  useEffect(() => {
    if (open) {
      setQuery('');
      setVoiceMsg(null);
      setListening(false);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const handleVoiceSearch = () => {
    setVoiceMsg(null);
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        start: () => void;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        start: () => void;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setVoiceMsg(t.voiceNotSupported);
      return;
    }
    try {
      const rec = new SR();
      rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setListening(true);
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript?.trim() || '';
        if (transcript) setQuery(transcript);
      };
      rec.onerror = () => {
        setListening(false);
        setVoiceMsg(t.voiceNotSupported);
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
      setVoiceMsg(t.voiceNotSupported);
    }
  };

  const stopById = useMemo(() => new Map(stops.map((s) => [s.stopId, s])), [stops]);

  const recentStops = useMemo(
    () => recentStopIds.map((id) => stopById.get(id)).filter((s): s is StopRecord => Boolean(s)).slice(0, 4),
    [recentStopIds, stopById]
  );

  const filtered = useMemo(() => searchStops(query, stops, 30), [query, stops]);

  const grouped = useMemo(() => {
    if (query.trim()) {
      return [{ key: 'results', title: `${filtered.length} ${t.matchingStops}`, items: filtered, Icon: MapPin }];
    }
    const metros = stops
      .filter((s) => s.category === 'metro')
      .filter((s, idx, arr) => {
        const k = s.hubId || s.stopId;
        return arr.findIndex((x) => (x.hubId || x.stopId) === k) === idx;
      })
      .slice(0, 8);
    const hubs = stops
      .filter((s) => s.category === 'hub')
      .filter((s, idx, arr) => {
        const k = s.hubId || s.stopId;
        return arr.findIndex((x) => (x.hubId || x.stopId) === k) === idx;
      })
      .slice(0, 8);
    const sectors = stops.filter((s) => s.category === 'sector').slice(0, 12);

    const sections: { key: string; title: string; items: StopRecord[]; Icon: typeof MapPin }[] = [];
    if (recentStops.length > 0) {
      sections.push({ key: 'recent', title: t.recentSearches, items: recentStops, Icon: Clock });
    }
    sections.push({ key: 'metro', title: t.metroStations, items: metros, Icon: TrainFront });
    sections.push({ key: 'hubs', title: t.majorHubs, items: hubs, Icon: Building2 });
    sections.push({ key: 'sectors', title: t.sectorsAndStops, items: sectors, Icon: MapPin });
    return sections;
  }, [query, filtered, stops, recentStops, t]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4 sm:pt-12"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'from' ? t.from : t.to}
      onClick={onClose}
    >
      <div
        className="glass-modal w-full h-full sm:h-auto sm:max-h-[82vh] sm:max-w-xl sm:rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Search Bar with iPhone Safe-Area Padding */}
        <div className="safe-top-overlay px-3 pb-3 sm:px-4 sm:py-4 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-2 shrink-0 bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/90">
          <button
            type="button"
            onClick={onClose}
            aria-label={t.backBtn}
            title={t.backBtn}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border border-light-primary/20 dark:border-dark-primary/30 hover:opacity-90 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div
            className={`hidden sm:block w-3 h-3 rounded-full shrink-0 ${
              mode === 'from'
                ? 'bg-transit-navy dark:bg-dark-primary ring-4 ring-light-primary-container dark:ring-dark-primary/25'
                : 'bg-metro-teal dark:bg-dark-secondary ring-4 ring-light-secondary-container dark:ring-dark-secondary/25'
            }`}
            aria-hidden="true"
          />
          <div className="flex-1 min-w-0 flex items-center gap-2 rounded-xl bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 focus-within:border-light-primary dark:focus-within:border-dark-primary">
            <Search className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchAllPlaceholder}
              className="w-full min-w-0 bg-transparent border-0 p-0 text-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 focus:outline-none focus:ring-0"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="text-light-on-surface-variant hover:text-light-on-surface shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleVoiceSearch}
              aria-label={t.voiceSearch}
              title={listening ? t.listening : t.voiceSearch}
              className={`p-1 rounded-full transition-colors shrink-0 ${
                listening
                  ? 'bg-light-error-container text-light-error animate-pulse'
                  : 'text-light-primary dark:text-dark-primary hover:bg-light-primary-container dark:hover:bg-dark-surface-container'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            title={t.closeBtn}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:opacity-85 shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        {(listening || voiceMsg) && (
          <div className="px-4 py-1.5 text-[11px] font-semibold border-b border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary bg-light-primary-container/40 dark:bg-dark-primary-container/25">
            {listening ? t.listening : voiceMsg}
          </div>
        )}

        {/* GPS Nearest Stop Action */}
        <div className="px-3 sm:px-4 py-2.5 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/60 dark:bg-dark-surface-container-low/40 flex flex-col gap-1 shrink-0">
          <button
            type="button"
            onClick={onUseNearest}
            disabled={locating}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container text-xs sm:text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-70"
          >
            <span className="flex items-center gap-2">
              {locating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LocateFixed className="w-4 h-4" />
              )}
              <span>{locating ? t.locating : t.useNearestStop}</span>
            </span>
            <span className="text-[11px] opacity-80">GPS</span>
          </button>
          {locationError && (
            <p className="text-[11px] text-light-error dark:text-dark-error px-1">{locationError}</p>
          )}
        </div>

        {/* Scrollable Results */}
        <div className="safe-bottom-overlay flex-1 overflow-y-auto divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
          {grouped.map((section) => {
            const SectionIcon = section.Icon;
            if (!section.items.length) return null;
            return (
              <div key={section.key} className="py-2">
                <div className="px-4 py-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <SectionIcon className="w-3.5 h-3.5" />
                  <span>{section.title}</span>
                </div>
                <div>
                  {section.items.map((stop) => {
                    const display = lang === 'hi' && stop.nameHi ? stop.nameHi : stop.name;
                    const sub =
                      lang === 'hi' && stop.nameHi
                        ? stop.name
                        : stop.hubName && stop.hubName !== stop.name
                          ? stop.hubName
                          : stop.landmark;
                    return (
                      <button
                        key={stop.stopId}
                        type="button"
                        onClick={() => {
                          onSelect(stop);
                          onClose();
                        }}
                        className="w-full px-4 py-2.5 text-left flex items-start justify-between gap-3 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            className={`mt-0.5 w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                              stop.category === 'metro'
                                ? 'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                                : stop.category === 'hub'
                                  ? 'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                                  : 'bg-light-surface-container-low text-light-on-surface-variant dark:bg-dark-surface-container dark:text-dark-on-surface-variant'
                            }`}
                          >
                            {stop.category === 'metro' ? (
                              <TrainFront className="w-4 h-4" />
                            ) : stop.category === 'hub' ? (
                              <Building2 className="w-4 h-4" />
                            ) : (
                              <MapPin className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                              {display}
                            </div>
                            <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              {sub}
                            </div>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {stop.routesServing.slice(0, 5).map((r) => (
                                <span
                                  key={r}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                                    r === 'RMG' || r === 'YL'
                                      ? 'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                                      : 'bg-light-primary-container/80 text-light-on-primary-container dark:bg-dark-primary-container/70 dark:text-dark-on-primary-container'
                                  }`}
                                >
                                  {r}
                                </span>
                              ))}
                              {stop.routesServing.length > 5 && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                  +{stop.routesServing.length - 5}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {query.trim() && filtered.length === 0 && (
            <div className="p-8 text-center text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No Gurugram bus or metro stop matched &ldquo;{query}&rdquo;.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
