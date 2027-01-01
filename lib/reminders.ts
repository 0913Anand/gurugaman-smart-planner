import type { BusReminder } from './types';

const STORAGE_KEY = 'gurugaman_bus_reminders_v1';

export function loadReminders(): BusReminder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as BusReminder[];
    const now = Date.now();
    // Drop expired reminders older than 10 minutes past trigger
    return list.filter((r) => r.triggerAtMs > now - 10 * 60 * 1000);
  } catch {
    return [];
  }
}

export function saveReminders(list: BusReminder[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // storage quota ignored
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function fireBrowserNotification(title: string, body: string) {
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
      new Notification(title, {
        body,
        icon: `${basePath}/icons/icon-192.png`,
        badge: `${basePath}/icons/icon-192.png`,
      });
    } catch {
      // ignore on platforms requiring SW showNotification
    }
  }
}

export function playReminderChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.48);
  } catch {
    // Audio playback may require user gesture
  }
}

/**
 * Compute epoch timestamp for a minute-of-day in Asia/Kolkata (IST, UTC+5:30).
 */
export function istMinutesToEpochMs(busDepartMin: number, leadMinutes: number, walkBufferMinutes: number): number {
  const now = new Date();
  const istOffsetMs = 330 * 60 * 1000;
  const nowIst = new Date(now.getTime() + istOffsetMs);
  const startOfIstDayUtcMs =
    Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate()) - istOffsetMs;
  const targetMin = busDepartMin - leadMinutes - walkBufferMinutes;
  return startOfIstDayUtcMs + targetMin * 60 * 1000;
}
