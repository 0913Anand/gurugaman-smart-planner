'use client';

import { Pin, Plus, BellRing, Trash2, ArrowLeftRight } from 'lucide-react';
import { findRoutes, formatTime12h, isEveningFlipIst } from '../../lib/routingEngine';
import type { FaresData, SavedCommute, StopRecord, TransitRoute } from '../../lib/types';
import type { Translations } from '../../lib/i18n';

interface DailyCommutesStripProps {
  commutes: SavedCommute[];
  currentIstMin: number;
  routes: TransitRoute[];
  stops: StopRecord[];
  fares: FaresData;
  canSaveCurrent: boolean;
  onSaveCurrent: () => void;
  onRemoveCommute: (id: string) => void;
  onLoadCommute: (fromId: string, toId: string) => void;
  onRemindCommute: (payload: {
    routeNumber: string;
    fromStopName: string;
    toStopName: string;
    busDepartMin: number;
  }) => void;
  t: Translations;
}

export function DailyCommutesStrip({
  commutes,
  currentIstMin,
  routes,
  stops,
  fares,
  canSaveCurrent,
  onSaveCurrent,
  onRemoveCommute,
  onLoadCommute,
  onRemindCommute,
  t,
}: DailyCommutesStripProps) {
  const flipped = isEveningFlipIst(currentIstMin);

  if (commutes.length === 0 && !canSaveCurrent) return null;

  return (
    <section aria-label={t.myDailyCommutes} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Pin className="w-4 h-4 text-light-primary dark:text-dark-primary" aria-hidden="true" />
          <h2 className="font-title text-sm font-bold text-light-on-surface dark:text-dark-on-surface">
            {t.myDailyCommutes}
          </h2>
          {flipped && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-tertiary-container dark:bg-dark-tertiary-container text-light-on-tertiary-container dark:text-dark-on-tertiary-container text-[10px] font-semibold">
              <ArrowLeftRight className="w-3 h-3" />
              {t.flippedEvening}
            </span>
          )}
        </div>

        {canSaveCurrent && (
          <button
            type="button"
            onClick={onSaveCurrent}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-primary dark:text-dark-primary text-xs font-semibold hover:bg-light-primary-container dark:hover:bg-dark-surface-container transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.saveCurrentCommute}</span>
          </button>
        )}
      </div>

      {commutes.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {commutes.map((c) => {
            const fromId = flipped ? c.toStopId : c.fromStopId;
            const toId = flipped ? c.fromStopId : c.toStopId;
            const fromName = flipped ? c.toName : c.fromName;
            const toName = flipped ? c.fromName : c.toName;
            const options = findRoutes(fromId, toId, currentIstMin, routes, stops, fares, 1);
            const best = options[0];
            const routeTag = best
              ? best.legs.map((l) => l.routeNumber).join(' → ')
              : '—';

            return (
              <article
                key={c.id}
                className="glass-surface rounded-2xl p-3.5 flex flex-col justify-between gap-2 hover:border-champagne-gold/45 dark:hover:border-dark-primary/45 transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onLoadCommute(fromId, toId)}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="font-title text-xs sm:text-sm font-bold text-light-on-surface dark:text-dark-on-surface truncate">
                      {fromName.split('/')[0].trim()} → {toName.split('/')[0].trim()}
                    </div>
                    <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {t.autoFlips4pm}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveCommute(c.id)}
                    aria-label="Remove saved commute"
                    className="p-1 rounded-full text-light-on-surface-variant hover:text-light-error dark:hover:text-dark-error transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {best && !best.serviceEnded ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-live-container dark:bg-dark-live-container text-light-on-live-container dark:text-dark-on-live-container text-[11px] font-bold tabular-nums whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-live-green" />
                        {best.waitMinutes <= 0 ? t.leaveNow : `${best.waitMinutes}m • ${formatTime12h(best.departMin)}`}
                      </span>
                    ) : (
                      <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {best?.serviceEnded ? t.serviceEnded : 'Check map'}
                      </span>
                    )}
                    <span className="px-1.5 py-0.5 rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container text-[10px] font-bold tabular-nums truncate">
                      {routeTag}
                    </span>
                  </div>

                  {best && !best.serviceEnded && (
                    <button
                      type="button"
                      onClick={() =>
                        onRemindCommute({
                          routeNumber: best.legs[0].routeNumber,
                          fromStopName: fromName,
                          toStopName: toName,
                          busDepartMin: best.departMin,
                        })
                      }
                      aria-label={t.remindMe}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container text-[11px] font-semibold shrink-0 hover:opacity-90"
                    >
                      <BellRing className="w-3 h-3" />
                      <span>{t.remindMe}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
