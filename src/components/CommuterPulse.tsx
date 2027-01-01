'use client';

import { useEffect, useState, useCallback } from 'react';
import { Users, Eye, Clock, Armchair, Snowflake, Database, AlertCircle } from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabase';
import type { BusPulseReport } from '../../lib/types';
import type { Translations } from '../../lib/i18n';

const RATE_LIMIT_MS = 5 * 60 * 1000;
const WINDOW_MS = 45 * 60 * 1000;

interface CommuterPulseProps {
  routeNumber: string;
  stopName: string;
  t: Translations;
}

function timeAgoLabel(iso: string): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin === 0) return 'just now';
  return `${diffMin}m ago`;
}

export function CommuterPulse({ routeNumber, stopName, t }: CommuterPulseProps) {
  const [reports, setReports] = useState<BusPulseReport[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchRecent = useCallback(async () => {
    const sb = getSupabaseClient();
    if (!sb) {
      setLoading(false);
      return;
    }
    const cutoff = new Date(Date.now() - WINDOW_MS).toISOString();
    const { data, error } = await sb
      .from('bus_pulse_reports')
      .select('id, route_number, stop_name, status_type, delay_minutes, created_at')
      .eq('route_number', routeNumber)
      .gt('created_at', cutoff)
      .order('created_at', { ascending: false })
      .limit(12);
    if (!error && data) {
      setReports(data as BusPulseReport[]);
    }
    setLoading(false);
  }, [routeNumber]);

  useEffect(() => {
    fetchRecent();
    const sb = getSupabaseClient();
    if (!sb) return;

    const channel = sb
      .channel(`pulse-${routeNumber}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'bus_pulse_reports',
          filter: `route_number=eq.${routeNumber}`,
        },
        (payload) => {
          const incoming = payload.new as BusPulseReport;
          setReports((prev) => {
            if (prev.some((r) => r.id === incoming.id)) return prev;
            const cutoff = Date.now() - WINDOW_MS;
            return [incoming, ...prev].filter((r) => new Date(r.created_at).getTime() > cutoff).slice(0, 12);
          });
        }
      )
      .subscribe();

    return () => {
      sb.removeChannel(channel);
    };
  }, [routeNumber, fetchRecent]);

  const submitStatus = async (statusType: BusPulseReport['status_type']) => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    const sb = getSupabaseClient();
    if (!sb) {
      setErrorMsg(t.pulseSetupNote);
      return;
    }
    // Client-side rate limit: 1 report per route every 5 minutes
    const rlKey = `gurugaman_pulse_rl_${routeNumber}`;
    try {
      const last = Number(window.localStorage.getItem(rlKey) || '0');
      const remainingMs = RATE_LIMIT_MS - (Date.now() - last);
      if (remainingMs > 0) {
        const minsLeft = Math.ceil(remainingMs / 60000);
        setErrorMsg(`${t.pulseRateLimited} (${minsLeft}m)`);
        return;
      }
    } catch {
      // ignore storage issues
    }

    setSubmitting(true);
    const payload = {
      route_number: routeNumber,
      stop_name: stopName.slice(0, 120),
      status_type: statusType,
      delay_minutes: statusType === 'delayed' ? 8 : null,
    };

    const { data, error } = await sb
      .from('bus_pulse_reports')
      .insert(payload)
      .select('id, route_number, stop_name, status_type, delay_minutes, created_at')
      .single();

    setSubmitting(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    try {
      window.localStorage.setItem(rlKey, String(Date.now()));
    } catch {
      // ignore
    }
    if (data) {
      setReports((prev) => [data as BusPulseReport, ...prev.filter((r) => r.id !== data.id)].slice(0, 12));
    }
    setFeedbackMsg('Thanks — report shared live!');
  };

  const statusMeta = (r: BusPulseReport) => {
    switch (r.status_type) {
      case 'spotted':
        return {
          label: `${t.pulseSpotted} • ${r.stop_name}`,
          cls: 'bg-light-live-container text-light-on-live-container dark:bg-dark-live-container dark:text-dark-on-live-container',
          Icon: Eye,
        };
      case 'delayed':
        return {
          label: `${t.pulseDelayed}${r.delay_minutes ? ` ~${r.delay_minutes}m` : ''}`,
          cls: 'bg-light-tertiary-container text-light-on-tertiary-container dark:bg-dark-tertiary-container dark:text-dark-on-tertiary-container',
          Icon: Clock,
        };
      case 'seats_available':
        return {
          label: t.pulseSeats,
          cls: 'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container',
          Icon: Armchair,
        };
      case 'crowded':
        return {
          label: t.pulseCrowded,
          cls: 'bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container',
          Icon: Users,
        };
      case 'ac_working':
        return {
          label: t.pulseAcOk,
          cls: 'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container',
          Icon: Snowflake,
        };
    }
  };

  const latest = reports[0];

  return (
    <div className="glass-input rounded-xl p-3.5 sm:p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-light-primary dark:text-dark-primary" aria-hidden="true" />
          <span className="font-title text-xs sm:text-sm font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {t.pulseTitle} • {routeNumber}
          </span>
        </div>

        {isSupabaseConfigured && latest ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-live-container dark:bg-dark-live-container text-light-on-live-container dark:text-dark-on-live-container text-[11px] font-semibold tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-live-green animate-pulse" aria-hidden="true" />
            {timeAgoLabel(latest.created_at)} • {reports.length} {reports.length === 1 ? 'report' : 'reports'}
          </span>
        ) : !isSupabaseConfigured ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant text-[11px] font-semibold">
            <Database className="w-3 h-3" aria-hidden="true" />
            {t.supabaseNotConnected}
          </span>
        ) : null}
      </div>

      {!isSupabaseConfigured ? (
        <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-start gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-warm-amber" aria-hidden="true" />
          <span>{t.pulseSetupNote}</span>
        </p>
      ) : loading ? (
        <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">Checking live reports…</p>
      ) : reports.length === 0 ? (
        <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{t.pulseEmptyRecent}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          {reports.slice(0, 5).map((r) => {
            const meta = statusMeta(r);
            const Icon = meta.Icon;
            return (
              <span
                key={r.id}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold tabular-nums ${meta.cls}`}
              >
                <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-[180px]">{meta.label}</span>
                <span className="opacity-75">({timeAgoLabel(r.created_at)})</span>
              </span>
            );
          })}
        </div>
      )}

      {/* Contribution Buttons */}
      <div className="pt-2.5 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{t.pulseOnThisBus}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { type: 'spotted', label: t.pulseSpotted, Icon: Eye },
              { type: 'delayed', label: t.pulseDelayed, Icon: Clock },
              { type: 'seats_available', label: t.pulseSeats, Icon: Armchair },
              { type: 'crowded', label: t.pulseCrowded, Icon: Users },
              { type: 'ac_working', label: t.pulseAcOk, Icon: Snowflake },
            ] as const
          ).map(({ type, label, Icon }) => (
            <button
              key={type}
              type="button"
              disabled={submitting || !isSupabaseConfigured}
              onClick={() => submitStatus(type)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-[11px] font-semibold hover:border-light-primary dark:hover:border-dark-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Icon className="w-3 h-3 text-light-primary dark:text-dark-primary" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <p className="text-xs text-light-error dark:text-dark-error font-medium">{errorMsg}</p>
      )}
      {feedbackMsg && (
        <p className="text-xs text-light-live dark:text-dark-live font-medium">{feedbackMsg}</p>
      )}
    </div>
  );
}
