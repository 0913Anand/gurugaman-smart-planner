'use client';

import { useState } from 'react';
import { BellRing, X, AlarmClock } from 'lucide-react';
import { formatTime12h } from '../../lib/routingEngine';
import { useBackClose } from '../../lib/useBackClose';
import {
  istMinutesToEpochMs,
  requestNotificationPermission,
} from '../../lib/reminders';
import type { BusReminder } from '../../lib/types';
import type { Translations } from '../../lib/i18n';

interface ReminderModalProps {
  routeNumber: string;
  fromStopName: string;
  toStopName: string;
  busDepartMin: number;
  defaultWalkBufferMin?: number;
  onClose: () => void;
  onSaveReminder: (reminder: BusReminder) => void;
  t: Translations;
}

const LEAD_OPTIONS = [5, 10, 15, 20];

export function ReminderModal({
  routeNumber,
  fromStopName,
  toStopName,
  busDepartMin,
  defaultWalkBufferMin = 5,
  onClose,
  onSaveReminder,
  t,
}: ReminderModalProps) {
  const [leadMin, setLeadMin] = useState<number>(10);
  const [walkMin, setWalkMin] = useState<number>(defaultWalkBufferMin);
  const [permStatus, setPermStatus] = useState<string>('');

  useBackClose(true, onClose, 'reminder');

  const alertTimeMin = busDepartMin - leadMin - walkMin;

  const handleConfirm = async () => {
    const perm = await requestNotificationPermission();
    setPermStatus(perm);
    const triggerAtMs = istMinutesToEpochMs(busDepartMin, leadMin, walkMin);
    const reminder: BusReminder = {
      id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      routeNumber,
      fromStopName,
      toStopName,
      busDepartMin,
      leadMinutes: leadMin,
      walkBufferMinutes: walkMin,
      triggerAtMs,
      createdAtMs: Date.now(),
    };
    onSaveReminder(reminder);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-modal-title"
      onClick={onClose}
    >
      <div
        className="glass-modal safe-bottom-overlay w-full max-h-[85dvh] overflow-y-auto sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="reminder-modal-title"
              className="font-title text-lg font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums"
            >
              Alert for Bus {routeNumber} ({formatTime12h(busDepartMin)})
            </h2>
            <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {fromStopName} → {toStopName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            title={t.closeBtn}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:opacity-85 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Walking buffer */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Walking time to stop
          </span>
          <div className="flex flex-wrap gap-2">
            {[3, 5, 8, 12].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWalkMin(w)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  walkMin === w
                    ? 'bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary shadow-sm'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                {w} min walk
              </button>
            ))}
          </div>
        </div>

        {/* Lead alert before leaving */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Remind me before leaving
          </span>
          <div className="flex flex-wrap gap-2">
            {LEAD_OPTIONS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLeadMin(l)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  leadMin === l
                    ? 'bg-metro-teal text-white dark:bg-dark-secondary dark:text-dark-on-secondary shadow-sm'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                {l} min before
              </button>
            ))}
          </div>
        </div>

        {/* Summary */}
        <div className="rounded-lg bg-light-primary-container/70 dark:bg-dark-primary-container/40 border border-light-primary/20 dark:border-dark-primary/30 px-4 py-3 flex items-start gap-2.5">
          <AlarmClock className="w-5 h-5 text-light-primary dark:text-dark-primary shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-light-on-primary-container dark:text-dark-on-primary-container tabular-nums">
            We&apos;ll chime &amp; notify you at <strong>{formatTime12h(alertTimeMin)}</strong> IST ({leadMin}m prep + {walkMin}m walk before {formatTime12h(busDepartMin)}).
          </p>
        </div>

        {permStatus === 'denied' && (
          <p className="text-xs text-light-tertiary dark:text-dark-tertiary">
            Browser notifications are blocked — in-app toast &amp; audio alert will still trigger while this tab is open.
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant text-xs sm:text-sm font-semibold"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary text-xs sm:text-sm font-semibold shadow-sm hover:opacity-95"
          >
            <BellRing className="w-4 h-4" />
            <span>{t.setReminder}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
