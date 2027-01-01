import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  findRoutes,
  calculateLeaveNow,
  estimateLegFare,
  computeLongGapRescue,
  MIN_TRANSFER_BUFFER_MIN,
  getUpcomingBusesForStop,
  formatTime12h,
} from '../lib/routingEngine';
import type { FaresData, StopRecord, TransitRoute } from '../lib/types';

const dataDir = path.join(process.cwd(), 'public', 'data');
const routes = JSON.parse(fs.readFileSync(path.join(dataDir, 'routes.json'), 'utf8')) as TransitRoute[];
const stops = JSON.parse(fs.readFileSync(path.join(dataDir, 'stops.json'), 'utf8')) as StopRecord[];
const fares = JSON.parse(fs.readFileSync(path.join(dataDir, 'fares.json'), 'utf8')) as FaresData;

function pickStop(regex: RegExp): StopRecord {
  const hit = stops.find((s) => regex.test(s.name) || regex.test(s.hubName ?? ''));
  if (!hit) throw new Error(`Stop not found for regex: ${regex}`);
  return hit;
}

describe('Phase 2: Real GMCBL Routing Engine', () => {
  it('enforces STRICT sequential transfer timing (Leg 2 >= Leg 1 arrive + 5m) across 15+ real O/D pairs and 4 times of day', () => {
    const anchors = [
      pickStop(/millennium city centre/i),
      pickStop(/iffco chowk/i),
      pickStop(/phase 1 metro/i),
      pickStop(/sikanderpur/i),
      pickStop(/sector.?55.?56/i),
      pickStop(/rajiv chowk/i),
      pickStop(/subhash chowk/i),
      pickStop(/gurugram bus stand/i),
      pickStop(/gurugram railway station/i),
      pickStop(/hero honda chowk/i),
      pickStop(/dwarka sector.?21/i),
      pickStop(/cyber city|shankar chowk/i),
    ];

    const times = [
      8 * 60 + 30,  // 8:30 AM
      13 * 60 + 30, // 1:30 PM
      18 * 60 + 30, // 6:30 PM
      22 * 60 + 5,  // 10:05 PM
    ];

    let checkedPairs = 0;
    let checkedTransfers = 0;

    for (let i = 0; i < 6; i++) {
      for (let j = 6; j < anchors.length; j++) {
        const origin = anchors[i];
        const dest = anchors[j];
        if (origin.stopId === dest.stopId) continue;

        for (const t0 of times) {
          const results = findRoutes(origin.stopId, dest.stopId, t0, routes, stops, fares, 10);
          checkedPairs += 1;

          for (const opt of results) {
            if (!opt.serviceEnded) {
              expect(opt.departMin).toBeGreaterThanOrEqual(t0);
            }
            if (opt.transfers === 1) {
              checkedTransfers += 1;
              const [leg1, leg2] = opt.legs;
              expect(leg1.arriveMin).toBeGreaterThanOrEqual(leg1.departMin);
              expect(leg2.departMin).toBeGreaterThanOrEqual(leg1.arriveMin + MIN_TRANSFER_BUFFER_MIN);
              expect(opt.transferWaitMinutes).toBe(leg2.departMin - leg1.arriveMin);
              expect(leg2.arriveMin).toBeGreaterThanOrEqual(leg2.departMin);
            }
          }
        }
      }
    }

    expect(checkedPairs).toBeGreaterThan(15);
    expect(checkedTransfers).toBeGreaterThan(0);
  });

  it('detects serviceEnded and generates Metro Long-Gap Rescue late at night (11:15 PM IST)', () => {
    const mcc = pickStop(/millennium city centre/i);
    const railway = pickStop(/gurugram railway station/i);
    const results = findRoutes(mcc.stopId, railway.stopId, 23 * 60 + 15, routes, stops, fares, 5);
    // All direct buses should have ended at 11:15 PM IST
    for (const opt of results) {
      expect(opt.serviceEnded).toBe(true);
      expect(opt.rescue).toBeDefined();
      expect(opt.rescue?.googleMapsUrl).toContain('google.com/maps/dir');
    }
    const rescue = computeLongGapRescue(mcc, railway, 'service_ended', stops, fares);
    expect(rescue).toBeDefined();
    expect(rescue!.originMetro.name.length).toBeGreaterThan(0);
    expect(rescue!.totalEstMin).toBeGreaterThan(0);
  });

  it('calculates real walking buffer and Leave-Now status accurately', () => {
    const stop = pickStop(/iffco chowk/i);
    // User is right near the stop (~300m away) with bus in 12 mins
    const res = calculateLeaveNow(stop.lat + 0.002, stop.lng, stop.lat, stop.lng, 600, 588);
    expect(res.distanceMeters).toBeGreaterThan(150);
    expect(res.walkMinutes).toBeGreaterThanOrEqual(2);
    expect(res.leaveInMinutes).toBe(12 - res.walkMinutes);
    expect(res.status).toBe('leave_later');
  });

  it('applies exact ₹2 Smart Card discount on GMCBL bus legs', () => {
    const busAc = estimateLegFare(10, 'GMCBL', true, fares);
    expect(busAc.cash).toBe(20);
    expect(busAc.smartCard).toBe(busAc.cash - fares.smartCardDiscountInr);

    const rapid = estimateLegFare(6, 'Rapid Metro', true, fares);
    expect(rapid.cash).toBe(20);
  });

  it('returns real upcoming departures for a major hub', () => {
    const iffco = pickStop(/iffco chowk/i);
    const up = getUpcomingBusesForStop(iffco.stopId, 9 * 60, routes, stops, 8);
    expect(up.length).toBeGreaterThan(0);
    for (const item of up) {
      expect(item.departMin).toBeGreaterThanOrEqual(9 * 60);
      expect(formatTime12h(item.departMin)).toMatch(/AM|PM/);
    }
  });
});
