import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  searchStops,
  formatTime12h,
  parseTime24hToMinutes,
  getReturnTripInfo,
  findNearbyDirectSuggestion,
  getScheduledBusProgress,
  formatSafeRideText,
  findRoutes,
  parseVoiceRouteQuery,
} from '../lib/routingEngine';
import { DICT } from '../lib/i18n';
import type { FaresData, StopRecord, TransitRoute } from '../lib/types';

const stops = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'stops.json'), 'utf8')
) as StopRecord[];
const routes = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'routes.json'), 'utf8')
) as TransitRoute[];
const fares = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'fares.json'), 'utf8')
) as FaresData;

describe('Phase 2 & 3: Search Autocomplete, Smart Features & i18n Parity', () => {
  it('matches sector numbers, metro hubs, and colloquial Gurugram landmark aliases', () => {
    const iffco = searchStops('iffco', stops);
    expect(iffco.length).toBeGreaterThan(0);
    expect(iffco[0].name.toLowerCase()).toContain('iffco');

    const huda = searchStops('huda', stops);
    expect(huda.length).toBeGreaterThan(0);
    expect(huda[0].name.toLowerCase()).toMatch(/millennium|huda/);

    const cyber = searchStops('cyber hub', stops);
    expect(cyber.length).toBeGreaterThan(0);
    expect(cyber[0].name.toLowerCase()).toMatch(/cyber|shankar/);

    const medanta = searchStops('medanta', stops);
    expect(medanta.length).toBeGreaterThan(0);

    const sec55 = searchStops('sec 55', stops);
    expect(sec55.length).toBeGreaterThan(0);
    expect(sec55[0].name).toMatch(/55/);
  });

  it('computes return last-bus info, scheduled progress, and safe ride WhatsApp text', () => {
    const mcc = stops.find((s) => /millennium city centre/i.test(s.hubName ?? ''))!;
    const sec55 = stops.find((s) => /sector.?55.?56/i.test(s.hubName ?? ''))!;
    const busStand = stops.find((s) => /gurugram bus stand/i.test(s.hubName ?? ''))!;

    const ret = getReturnTripInfo(busStand.stopId, mcc.stopId, routes, stops);
    expect(ret).not.toBeNull();
    expect(ret!.lastReturnBusMin).toBeGreaterThan(ret!.firstReturnBusMin);

    const opts = findRoutes(mcc.stopId, sec55.stopId, 9 * 60, routes, stops, fares, 2);
    expect(opts.length).toBeGreaterThan(0);
    const prog = getScheduledBusProgress(opts[0].legs[0], opts[0].legs[0].departMin + 3);
    expect(['en_route', 'completed']).toContain(prog.status);
    expect(prog.progressPct).toBeGreaterThan(0);

    const safeEn = formatSafeRideText(opts[0], mcc.name, sec55.name, 'en');
    const safeHi = formatSafeRideText(opts[0], mcc.name, sec55.name, 'hi');
    expect(safeEn).toContain('Safe Ride Update');
    expect(safeHi).toContain('सुरक्षित यात्रा अपडेट');

    // Nearby direct suggestion should run cleanly without throwing
    const nearby = findNearbyDirectSuggestion(mcc.stopId, sec55.stopId, 9 * 60, routes, stops, fares);
    if (nearby) {
      expect(nearby.directOption.transfers).toBe(0);
      expect(nearby.walkMinutes).toBeGreaterThanOrEqual(1);
    }
  });

  it('formats 12h clock and parses 24h strings cleanly', () => {
    expect(formatTime12h(0)).toBe('12:00 AM');
    expect(formatTime12h(12 * 60 + 21)).toBe('12:21 PM');
    expect(formatTime12h(22 * 60 + 5)).toBe('10:05 PM');
    expect(parseTime24hToMinutes('16:30')).toBe(990);
  });

  it('parses natural English and Hindi voice route queries', () => {
    const enParsed = parseVoiceRouteQuery('huda to cyber hub', stops);
    expect(enParsed.fromStop?.name.toLowerCase()).toMatch(/millennium|huda/);
    expect(enParsed.toStop?.name.toLowerCase()).toMatch(/cyber|shankar/);

    const hiParsed = parseVoiceRouteQuery('राजीव चौक से सुभाष चौक', stops);
    expect(hiParsed.fromStop).not.toBeNull();
    expect(hiParsed.toStop).not.toBeNull();
  });

  it('has 100% English and Hindi dictionary key parity with non-empty values', () => {
    const enKeys = Object.keys(DICT.en).sort();
    const hiKeys = Object.keys(DICT.hi).sort();
    expect(hiKeys).toEqual(enKeys);
    for (const k of enKeys) {
      expect(DICT.en[k as keyof typeof DICT.en].length).toBeGreaterThan(0);
      expect(DICT.hi[k as keyof typeof DICT.hi].length).toBeGreaterThan(0);
    }
  });
});
