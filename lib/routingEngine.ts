import type {
  FaresData,
  JourneyOption,
  LeaveNowResult,
  LongGapRescue,
  NearbyDirectSuggestion,
  OperatorType,
  ReturnTripInfo,
  RouteDirection,
  RouteLeg,
  RouteLegStopTime,
  ScheduledBusProgress,
  StopRecord,
  TransitRoute,
  UpcomingStopDeparture,
} from './types';

export const MIN_TRANSFER_BUFFER_MIN = 5;
export const LONG_GAP_THRESHOLD_MIN = 45;
export const EVENING_FLIP_MIN = 16 * 60; // 4:00 PM IST

/* ---------------- Colloquial Gurugram Landmark Aliases (#1) ---------------- */

export const LANDMARK_ALIASES: Record<string, string[]> = {
  huda: ['millennium city centre', 'huda city centre', 'fortis'],
  'huda city centre': ['millennium city centre', 'fortis'],
  mcc: ['millennium city centre', 'huda city centre'],
  fortis: ['millennium city centre', 'fortis memorial', 'sector 44'],
  medanta: ['medanta', 'sector 38', 'bakhtawar chowk'],
  'cyber hub': ['cyber city', 'shankar chowk', 'dlf cyber', 'belvedere'],
  cyberhub: ['cyber city', 'shankar chowk', 'dlf cyber'],
  'dlf cyber': ['cyber city', 'shankar chowk', 'belvedere'],
  ambience: ['ambience', 'moulsari avenue', 'dlf phase 3'],
  'ambience mall': ['ambience', 'moulsari avenue', 'dlf phase 3'],
  galleria: ['galleria', 'dlf phase 4', 'phase 1 metro', 'supermart'],
  iilm: ['sector 53-54', '53/54', 'central plaza', 'iilm'],
  'dlf phase 3': ['dlf phase 3', 'moulsari avenue', 'nathupur'],
  'sector 29': ['iffco chowk', 'millennium city centre', 'sector 29'],
  'sahara mall': ['mg road', 'sahara mall'],
  mgf: ['mg road', 'metropolitan'],
  isbt: ['gurugram bus stand', 'bus stand'],
  railway: ['gurugram railway station', 'railway station'],
  manesar: ['imt chowk', 'manesar'],
  artemis: ['artemis', 'sector 51', 'sector 52'],
  vatika: ['vatika', 'sector 54', 'vatika business park'],
  unitech: ['unitech cyber park', 'sector 39', 'sector 45'],
  sohna: ['sohna bus stand', 'badshahpur'],
  dwarka: ['dwarka sector-21', 'dwarka'],
};

/* ---------------- IST Time Helpers ---------------- */

export function getCurrentIstMinutes(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hh = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
  const mm = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return hh * 60 + mm;
}

export function isEveningFlipIst(nowMin?: number): boolean {
  const m = nowMin ?? getCurrentIstMinutes();
  return m >= EVENING_FLIP_MIN;
}

export function formatTime12h(minutes: number): string {
  const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const mm = normalized % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${period}`;
}

export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

export function parseTime24hToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return getCurrentIstMinutes();
  return Math.max(0, Math.min(1439, h * 60 + m));
}

/* ---------------- Geo Helpers ---------------- */

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestStop(lat: number, lng: number, stops: StopRecord[]): { stop: StopRecord; distanceKm: number } | null {
  if (!stops.length) return null;
  let best = stops[0];
  let bestDist = Infinity;
  for (const s of stops) {
    const d = haversineKm(lat, lng, s.lat, s.lng);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return { stop: best, distanceKm: bestDist };
}

export function calculateLeaveNow(
  userLat: number,
  userLng: number,
  stopLat: number,
  stopLng: number,
  busDepartMin: number,
  nowMin: number = getCurrentIstMinutes()
): LeaveNowResult {
  const straightMeters = haversineKm(userLat, userLng, stopLat, stopLng) * 1000;
  // 1.3 street factor at 75 m/min (4.5 km/h brisk walk)
  const distanceMeters = Math.round(straightMeters * 1.3);
  const walkMinutes = Math.max(1, Math.ceil(distanceMeters / 75));
  const waitMin = busDepartMin - nowMin;
  const leaveInMinutes = Math.round(waitMin - walkMinutes);

  let status: LeaveNowResult['status'] = 'leave_later';
  if (leaveInMinutes < -1) status = 'missed';
  else if (leaveInMinutes <= 1) status = 'leave_now';
  else if (leaveInMinutes <= 4) status = 'tight';
  else status = 'leave_later';

  return { distanceMeters, walkMinutes, leaveInMinutes, status };
}

/* ---------------- Fare Estimator ---------------- */

export function estimateLegFare(
  distanceKm: number,
  operator: OperatorType,
  isAC: boolean,
  fares: FaresData,
  flatFare?: number
): { cash: number; smartCard: number } {
  const dist = Math.max(0.5, distanceKm);
  if (operator === 'Rapid Metro') {
    const f = fares.rapidMetroFlatFareInr;
    return { cash: f, smartCard: f };
  }
  if (operator === 'Delhi Metro (Yellow Line)') {
    const slab = fares.yellowLineSlabs.find((s) => dist <= s.maxKm) ?? fares.yellowLineSlabs[fares.yellowLineSlabs.length - 1];
    const cash = slab.fareInr;
    return { cash, smartCard: Math.max(10, Math.floor(cash * 0.9)) };
  }
  if (operator === 'Haryana Roadways') {
    const cash = flatFare ?? (dist > 25 ? 45 : 25);
    return { cash, smartCard: cash };
  }
  const slab = fares.busSlabs.find((s) => dist <= s.maxKm) ?? fares.busSlabs[fares.busSlabs.length - 1];
  const cash = isAC ? slab.acFare : slab.nonAcFare;
  const smartCard = Math.max(5, cash - fares.smartCardDiscountInr);
  return { cash, smartCard };
}

/* ---------------- Stop Matching & Smart Landmark Search (#1) ---------------- */

function expandStopMatches(stopId: string, stopById: Map<string, StopRecord>): Set<string> {
  const result = new Set<string>([stopId]);
  const base = stopById.get(stopId);
  if (base?.hubId) {
    for (const s of stopById.values()) {
      if (s.hubId === base.hubId) {
        result.add(s.stopId);
      }
    }
  }
  return result;
}

function expandAliasTerms(queryLc: string): string[] {
  const terms: string[] = [];
  for (const [alias, targets] of Object.entries(LANDMARK_ALIASES)) {
    if (queryLc === alias || (queryLc.length >= 3 && (alias.startsWith(queryLc) || queryLc.includes(alias)))) {
      terms.push(...targets);
    }
  }
  return [...new Set(terms)];
}

export function searchStops(query: string, stops: StopRecord[], limit = 18): StopRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return [...stops]
      .sort((a, b) => {
        const rank = (s: StopRecord) => (s.category === 'metro' ? 3 : s.category === 'hub' ? 2 : s.category === 'sector' ? 1 : 0);
        return rank(b) - rank(a) || b.routesServing.length - a.routesServing.length;
      })
      .slice(0, limit);
  }

  const sectorQueryMatch = q.match(/^(?:sec(?:tor)?\s*-?\s*)(\d+[a-z]?)$/i);
  const aliasTargets = expandAliasTerms(q);
  const scored: { stop: StopRecord; score: number }[] = [];

  for (const s of stops) {
    const nameLc = s.name.toLowerCase();
    const hubLc = (s.hubName ?? '').toLowerCase();
    const landmarkLc = (s.landmark ?? '').toLowerCase();
    const hiLc = (s.nameHi ?? '').toLowerCase();
    const aliasesLc = s.aliases.map((a) => a.toLowerCase());
    let score = 0;

    if (nameLc === q || hubLc === q) score += 200;
    else if (nameLc.startsWith(q) || hubLc.startsWith(q)) score += 120;
    else if (nameLc.includes(q) || hubLc.includes(q)) score += 75;
    else if (hiLc && hiLc.includes(q)) score += 95;
    else if (aliasesLc.some((a) => a.includes(q))) score += 55;
    else if (landmarkLc.includes(q)) score += 45;

    // Colloquial Gurugram landmark alias boost
    if (aliasTargets.length > 0) {
      const matchedTarget = aliasTargets.findIndex(
        (t) => nameLc.includes(t) || hubLc.includes(t) || landmarkLc.includes(t) || aliasesLc.some((a) => a.includes(t))
      );
      if (matchedTarget !== -1) {
        score = Math.max(score, 130 - matchedTarget * 10);
      }
    }

    if (sectorQueryMatch) {
      const targetSec = sectorQueryMatch[1].toLowerCase();
      const secRe = new RegExp(`\\bsector\\s*-?\\s*${targetSec}\\b|\\bsec\\s*-?\\s*${targetSec}\\b`, 'i');
      if (secRe.test(s.name) || secRe.test(s.landmark) || aliasesLc.some((a) => secRe.test(a))) {
        score += 110;
      }
    }

    if (score === 0) {
      const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
      if (
        tokens.length > 0 &&
        tokens.every(
          (tok) =>
            nameLc.includes(tok) ||
            hubLc.includes(tok) ||
            landmarkLc.includes(tok) ||
            aliasesLc.some((a) => a.includes(tok))
        )
      ) {
        score += 45;
      }
    }

    if (score > 0) {
      if (s.category === 'metro') score += 16;
      else if (s.category === 'hub') score += 12;
      score += Math.min(20, s.routesServing.length * 2);
      scored.push({ stop: s, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || b.stop.routesServing.length - a.stop.routesServing.length)
    .slice(0, limit)
    .map((x) => x.stop);
}

/* ---------------- Google Maps Deep Link Helper ---------------- */

export function buildGoogleMapsDirUrl(
  originName: string,
  destName: string,
  originCoords?: { lat: number; lng: number },
  destCoords?: { lat: number; lng: number },
  mode: 'transit' | 'walking' | 'driving' = 'transit'
): string {
  const origin = originCoords
    ? `${originCoords.lat.toFixed(6)},${originCoords.lng.toFixed(6)}`
    : `${originName}, Gurugram, Haryana`;
  const dest = destCoords
    ? `${destCoords.lat.toFixed(6)},${destCoords.lng.toFixed(6)}`
    : `${destName}, Gurugram, Haryana`;
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(dest)}&travelmode=${mode}`;
}

/* ---------------- Long-Gap Rescue Fallback ---------------- */

export function computeLongGapRescue(
  origin: StopRecord,
  dest: StopRecord,
  reason: LongGapRescue['reason'],
  stops: StopRecord[],
  fares: FaresData
): LongGapRescue | undefined {
  const metroStations = stops.filter((s) => s.isMetroStation || s.category === 'metro');
  const seenHub = new Set<string>();
  const uniqueMetros = metroStations.filter((m) => {
    const k = m.hubId || m.stopId;
    if (seenHub.has(k)) return false;
    seenHub.add(k);
    return true;
  });
  if (!uniqueMetros.length) return undefined;

  const nearestTo = (target: StopRecord) => {
    let best = uniqueMetros[0];
    let bestD = Infinity;
    for (const m of uniqueMetros) {
      const d = haversineKm(target.lat, target.lng, m.lat, m.lng);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return { stop: best, distKm: bestD };
  };

  const oM = nearestTo(origin);
  const dM = nearestTo(dest);

  const legAccess = (distKm: number) => {
    if (distKm <= 0.9) {
      return {
        mode: 'walk' as const,
        min: Math.max(2, Math.ceil((distKm * 1300) / 75)),
        fare: 0,
      };
    }
    const roadKm = distKm * 1.25;
    return {
      mode: 'auto' as const,
      min: Math.max(5, Math.ceil(roadKm * 3.2)),
      fare: Math.max(30, Math.round((roadKm * 15) / 10) * 10),
    };
  };

  const access = legAccess(oM.distKm);
  const egress = legAccess(dM.distKm);
  const metroDistKm = haversineKm(oM.stop.lat, oM.stop.lng, dM.stop.lat, dM.stop.lng);
  const metroRideMin = oM.stop.stopId === dM.stop.stopId ? 0 : Math.max(4, Math.ceil(metroDistKm * 2.4 + 3));
  const metroFareInr =
    oM.stop.stopId === dM.stop.stopId
      ? 0
      : oM.stop.metroLines?.includes('Rapid Metro') && dM.stop.metroLines?.includes('Rapid Metro')
        ? fares.rapidMetroFlatFareInr
        : estimateLegFare(metroDistKm, 'Delhi Metro (Yellow Line)', true, fares).cash;

  return {
    reason,
    originMetro: {
      stopId: oM.stop.stopId,
      name: oM.stop.hubName || oM.stop.name,
      distanceKm: Number(oM.distKm.toFixed(1)),
      lat: oM.stop.lat,
      lng: oM.stop.lng,
    },
    destMetro: {
      stopId: dM.stop.stopId,
      name: dM.stop.hubName || dM.stop.name,
      distanceKm: Number(dM.distKm.toFixed(1)),
      lat: dM.stop.lat,
      lng: dM.stop.lng,
    },
    accessMode: access.mode,
    accessTimeMin: access.min,
    accessFareEstInr: access.fare,
    egressMode: egress.mode,
    egressTimeMin: egress.min,
    egressFareEstInr: egress.fare,
    metroRideMin,
    metroFareInr,
    totalEstMin: access.min + metroRideMin + egress.min,
    totalEstFareInr: access.fare + metroFareInr + egress.fare,
    googleMapsUrl: buildGoogleMapsDirUrl(
      origin.name,
      dest.name,
      { lat: origin.lat, lng: origin.lng },
      { lat: dest.lat, lng: dest.lng },
      'transit'
    ),
  };
}

/* ---------------- Leg Builder Helper ---------------- */

function getAlignedTripTime(dir: RouteDirection, stopIdx: number, tripIdx: number): number | null {
  const times = dir.stops[stopIdx]?.times;
  if (!times || !times.length) return null;
  if (tripIdx < times.length) return times[tripIdx];
  return null;
}

function buildRouteLeg(
  route: TransitRoute,
  dir: RouteDirection,
  boardIdx: number,
  alightIdx: number,
  tripIdx: number,
  stopById: Map<string, StopRecord>,
  fares: FaresData,
  isTransferStart = false
): RouteLeg | null {
  const boardStop = dir.stops[boardIdx];
  const alightStop = dir.stops[alightIdx];
  const departMin = getAlignedTripTime(dir, boardIdx, tripIdx);
  const arriveRaw = getAlignedTripTime(dir, alightIdx, tripIdx);
  if (departMin === null) return null;

  const estDuration = Math.max(
    2,
    Math.round(((alightStop.distanceKm - boardStop.distanceKm) / Math.max(0.5, dir.totalDistanceKm || 10)) * (dir.durationMin || 30))
  );
  const arriveMin = arriveRaw !== null && arriveRaw >= departMin ? arriveRaw : departMin + estDuration;
  const distanceKm = Math.max(0.3, Number((alightStop.distanceKm - boardStop.distanceKm).toFixed(2)));
  const fare = estimateLegFare(distanceKm, route.operator, route.isAC, fares, route.flatFare);

  const stopTimes: RouteLegStopTime[] = [];
  for (let i = boardIdx; i <= alightIdx; i++) {
    const s = dir.stops[i];
    const t = getAlignedTripTime(dir, i, tripIdx);
    const meta = stopById.get(s.stopId);
    let role: RouteLegStopTime['role'] = 'intermediate';
    if (i === boardIdx) role = isTransferStart ? 'transfer' : 'board';
    else if (i === alightIdx) role = 'alight';

    const interpT =
      t !== null && t >= departMin
        ? t
        : Math.round(departMin + ((i - boardIdx) / Math.max(1, alightIdx - boardIdx)) * (arriveMin - departMin));

    stopTimes.push({
      seq: s.seq,
      stopId: s.stopId,
      name: meta?.name || s.rawName,
      nameHi: meta?.nameHi,
      distanceKm: s.distanceKm,
      timeMin: interpT,
      role,
    });
  }

  return {
    routeId: route.routeId,
    routeNumber: route.routeNumber,
    operator: route.operator,
    isAC: route.isAC,
    direction: dir.direction,
    originName: dir.origin,
    destinationName: dir.destination,
    boardStopId: boardStop.stopId,
    boardStopName: stopById.get(boardStop.stopId)?.name || boardStop.rawName,
    alightStopId: alightStop.stopId,
    alightStopName: stopById.get(alightStop.stopId)?.name || alightStop.rawName,
    departMin,
    arriveMin,
    durationMin: arriveMin - departMin,
    distanceKm,
    stopsCount: alightIdx - boardIdx,
    stopTimes,
    timetablePdfUrl: route.timetablePdfUrl,
    routePdfUrl: route.routePdfUrl,
    allDeparturesAtBoardStop: [...boardStop.times].sort((a, b) => a - b),
    tripIndex: tripIdx,
    cashFareInr: fare.cash,
    smartCardFareInr: fare.smartCard,
  };
}

function findNextTripIdxAtStop(dir: RouteDirection, stopIdx: number, minTime: number): number {
  const times = dir.stops[stopIdx]?.times;
  if (!times) return -1;
  for (let k = 0; k < times.length; k++) {
    if (times[k] >= minTime) return k;
  }
  return -1;
}

/* ---------------- Main Deterministic Route Finder ---------------- */

const HUB_PRIORITY_WEIGHT = new Map<string, number>([
  ['hub-millennium-city-centre', 100],
  ['hub-iffco-chowk', 98],
  ['hub-sikanderpur-metro', 96],
  ['hub-phase-1-metro', 95],
  ['hub-rajiv-chowk', 92],
  ['hub-subhash-chowk', 90],
  ['hub-gurugram-bus-stand', 88],
  ['hub-hero-honda-chowk', 85],
  ['hub-cyber-hub', 85],
  ['hub-gurugram-railway', 80],
  ['hub-sector-53-54-metro', 78],
  ['hub-sector-55-56-metro', 76],
  ['hub-mahaveer-chowk', 72],
  ['hub-bakhtawar-chowk', 70],
]);

export function findRoutes(
  originStopId: string,
  destStopId: string,
  departTimeMin: number,
  routes: TransitRoute[],
  stops: StopRecord[],
  fares: FaresData,
  maxResults = 12
): JourneyOption[] {
  if (!originStopId || !destStopId || originStopId === destStopId) return [];

  const stopById = new Map(stops.map((s) => [s.stopId, s]));
  const originStop = stopById.get(originStopId);
  const destStop = stopById.get(destStopId);
  if (!originStop || !destStop) return [];

  const originMatches = expandStopMatches(originStopId, stopById);
  const destMatches = expandStopMatches(destStopId, stopById);
  const verifiedRoutes = routes.filter((r) => r.status === 'VERIFIED' && r.directions.length > 0);

  const options: JourneyOption[] = [];

  interface DirLegEntry {
    route: TransitRoute;
    dir: RouteDirection;
    stopIdx: number;
    transferKey: string;
  }

  const legsServingDest: DirLegEntry[] = [];
  const leg1FromOrigin: { route: TransitRoute; dir: RouteDirection; boardIdx: number }[] = [];

  for (const route of verifiedRoutes) {
    for (const dir of route.directions) {
      let originIdx = -1;
      let destIdx = -1;

      for (let i = 0; i < dir.stops.length; i++) {
        const sid = dir.stops[i].stopId;
        if (originIdx === -1 && originMatches.has(sid)) {
          originIdx = i;
        }
        if (destMatches.has(sid)) {
          if (originIdx !== -1 && i > originIdx && destIdx === -1) {
            destIdx = i;
          } else if (destIdx === -1) {
            destIdx = i;
          }
        }
      }

      if (originIdx !== -1) {
        leg1FromOrigin.push({ route, dir, boardIdx: originIdx });
      }

      if (originIdx !== -1 && destIdx !== -1 && originIdx < destIdx) {
        const boardTimes = dir.stops[originIdx].times;
        if (!boardTimes.length) continue;
        const lastBusTodayMin = Math.max(...boardTimes);
        const nextK = findNextTripIdxAtStop(dir, originIdx, departTimeMin);
        const serviceEnded = nextK === -1;
        const chosenK = serviceEnded ? boardTimes.length - 1 : nextK;

        const leg = buildRouteLeg(route, dir, originIdx, destIdx, chosenK, stopById, fares, false);
        if (!leg) continue;

        const next3: JourneyOption['next3Departures'] = [];
        if (!serviceEnded) {
          for (let k = nextK; k < boardTimes.length && next3.length < 3; k++) {
            const dep = boardTimes[k];
            const arrRaw = getAlignedTripTime(dir, destIdx, k);
            const arr = arrRaw !== null && arrRaw >= dep ? arrRaw : dep + leg.durationMin;
            next3.push({ departMin: dep, arriveMin: arr });
          }
        }

        const waitMinutes = serviceEnded ? 0 : leg.departMin - departTimeMin;
        const isLongGap = !serviceEnded && waitMinutes > LONG_GAP_THRESHOLD_MIN;
        const rescue =
          serviceEnded || isLongGap
            ? computeLongGapRescue(originStop, destStop, serviceEnded ? 'service_ended' : 'long_gap', stops, fares)
            : undefined;

        options.push({
          id: `direct-${route.routeId}-${dir.direction}`,
          transfers: 0,
          legs: [leg],
          transferWaitMinutes: 0,
          waitMinutes,
          departMin: leg.departMin,
          arriveMin: leg.arriveMin,
          totalJourneyMinutes: leg.durationMin,
          totalDistanceKm: leg.distanceKm,
          cashFareInr: leg.cashFareInr,
          smartCardFareInr: leg.smartCardFareInr,
          isAC: leg.isAC,
          isLongGap,
          serviceEnded,
          lastBusTodayMin,
          next3Departures: next3,
          rescue,
          googleMapsUrl: buildGoogleMapsDirUrl(
            originStop.name,
            destStop.name,
            { lat: originStop.lat, lng: originStop.lng },
            { lat: destStop.lat, lng: destStop.lng },
            'transit'
          ),
        });
      }

      if (destIdx > 0) {
        for (let i = 0; i < destIdx; i++) {
          const st = dir.stops[i];
          const meta = stopById.get(st.stopId);
          const transferKey = meta?.hubId || st.stopId;
          legsServingDest.push({ route, dir, stopIdx: i, transferKey });
        }
      }
    }
  }

  const leg2ByTransferKey = new Map<string, Map<string, { route: TransitRoute; dir: RouteDirection; boardIdx: number; destIdx: number }>>();
  for (const cand of legsServingDest) {
    let destIdx = -1;
    for (let j = cand.stopIdx + 1; j < cand.dir.stops.length; j++) {
      if (destMatches.has(cand.dir.stops[j].stopId)) {
        destIdx = j;
        break;
      }
    }
    if (destIdx === -1) continue;
    const mapKey = `${cand.route.routeId}-${cand.dir.direction}`;
    let inner = leg2ByTransferKey.get(cand.transferKey);
    if (!inner) {
      inner = new Map();
      leg2ByTransferKey.set(cand.transferKey, inner);
    }
    if (!inner.has(mapKey)) {
      inner.set(mapKey, { route: cand.route, dir: cand.dir, boardIdx: cand.stopIdx, destIdx });
    }
  }

  // 1-Transfer routes — STRICT SEQUENTIAL TRANSFER TIMING
  const bestTransferByPair = new Map<string, JourneyOption>();

  for (const l1 of leg1FromOrigin) {
    const l1Times = l1.dir.stops[l1.boardIdx].times;
    if (!l1Times.length) continue;

    const k1 = findNextTripIdxAtStop(l1.dir, l1.boardIdx, departTimeMin);
    if (k1 === -1) continue;

    const tLeg1 = l1Times[k1];
    const wait1 = tLeg1 - departTimeMin;
    if (wait1 > 240) continue;

    for (let ti = l1.boardIdx + 1; ti < l1.dir.stops.length; ti++) {
      const tStop = l1.dir.stops[ti];
      if (destMatches.has(tStop.stopId)) continue;
      const tMeta = stopById.get(tStop.stopId);
      const tKey = tMeta?.hubId || tStop.stopId;
      const leg2Cands = leg2ByTransferKey.get(tKey);
      if (!leg2Cands) continue;

      const tArrRaw = getAlignedTripTime(l1.dir, ti, k1);
      const tArriveTransfer =
        tArrRaw !== null && tArrRaw >= tLeg1
          ? tArrRaw
          : tLeg1 + Math.max(2, Math.round((tStop.distanceKm - l1.dir.stops[l1.boardIdx].distanceKm) * 3.1));

      for (const l2 of leg2Cands.values()) {
        if (l2.route.routeId === l1.route.routeId) continue;

        const l2BoardMeta = stopById.get(l2.dir.stops[l2.boardIdx].stopId);
        let transferWalkMin = 0;
        if (tMeta && l2BoardMeta && tMeta.stopId !== l2BoardMeta.stopId) {
          const distM = haversineKm(tMeta.lat, tMeta.lng, l2BoardMeta.lat, l2BoardMeta.lng) * 1000 * 1.3;
          transferWalkMin = Math.ceil(distM / 75);
        }
        const requiredBuffer = Math.max(MIN_TRANSFER_BUFFER_MIN, transferWalkMin);
        const minLeg2Depart = tArriveTransfer + requiredBuffer;

        const k2 = findNextTripIdxAtStop(l2.dir, l2.boardIdx, minLeg2Depart);
        if (k2 === -1) continue;

        const leg1 = buildRouteLeg(l1.route, l1.dir, l1.boardIdx, ti, k1, stopById, fares, false);
        const leg2 = buildRouteLeg(l2.route, l2.dir, l2.boardIdx, l2.destIdx, k2, stopById, fares, true);
        if (!leg1 || !leg2) continue;

        if (leg2.departMin < leg1.arriveMin + MIN_TRANSFER_BUFFER_MIN) continue;

        const transferWaitMinutes = leg2.departMin - leg1.arriveMin;
        if (transferWaitMinutes > 90) continue;

        const totalJourneyMinutes = leg2.arriveMin - leg1.departMin;
        const pairKey = `${l1.route.routeId}->${l2.route.routeId}`;
        const existing = bestTransferByPair.get(pairKey);
        const hubBonus = HUB_PRIORITY_WEIGHT.get(tKey) ?? 0;

        const shouldReplace =
          !existing ||
          totalJourneyMinutes < existing.totalJourneyMinutes - 2 ||
          (Math.abs(totalJourneyMinutes - existing.totalJourneyMinutes) <= 2 &&
            hubBonus > (HUB_PRIORITY_WEIGHT.get(existing.transferHubId || '') ?? 0));

        if (!shouldReplace) continue;

        const next3: JourneyOption['next3Departures'] = [];
        for (let kk1 = k1; kk1 < l1Times.length && next3.length < 3; kk1++) {
          const dep1 = l1Times[kk1];
          const arr1Raw = getAlignedTripTime(l1.dir, ti, kk1);
          const arr1 = arr1Raw !== null && arr1Raw >= dep1 ? arr1Raw : dep1 + leg1.durationMin;
          const kk2 = findNextTripIdxAtStop(l2.dir, l2.boardIdx, arr1 + requiredBuffer);
          if (kk2 === -1) break;
          const dep2 = l2.dir.stops[l2.boardIdx].times[kk2];
          const arr2Raw = getAlignedTripTime(l2.dir, l2.destIdx, kk2);
          const arr2 = arr2Raw !== null && arr2Raw >= dep2 ? arr2Raw : dep2 + leg2.durationMin;
          next3.push({ departMin: dep1, arriveMin: arr2, transferDepartMin: dep2 });
        }

        const isLongGap = wait1 > LONG_GAP_THRESHOLD_MIN || transferWaitMinutes > LONG_GAP_THRESHOLD_MIN;
        const rescue = isLongGap
          ? computeLongGapRescue(originStop, destStop, 'long_gap', stops, fares)
          : undefined;

        const lastBusTodayMin = Math.max(...l1Times);

        bestTransferByPair.set(pairKey, {
          id: `xfer-${l1.route.routeId}-${l2.route.routeId}-${tKey}`,
          transfers: 1,
          legs: [leg1, leg2],
          transferStopName: tMeta?.hubName || tMeta?.name || tStop.rawName,
          transferHubId: tKey,
          transferWaitMinutes,
          waitMinutes: wait1,
          departMin: leg1.departMin,
          arriveMin: leg2.arriveMin,
          totalJourneyMinutes,
          totalDistanceKm: Number((leg1.distanceKm + leg2.distanceKm).toFixed(2)),
          cashFareInr: leg1.cashFareInr + leg2.cashFareInr,
          smartCardFareInr: leg1.smartCardFareInr + leg2.smartCardFareInr,
          isAC: leg1.isAC || leg2.isAC,
          isLongGap,
          serviceEnded: false,
          lastBusTodayMin,
          next3Departures: next3,
          rescue,
          googleMapsUrl: buildGoogleMapsDirUrl(
            originStop.name,
            destStop.name,
            { lat: originStop.lat, lng: originStop.lng },
            { lat: destStop.lat, lng: destStop.lng },
            'transit'
          ),
        });
      }
    }
  }

  options.push(...bestTransferByPair.values());

  options.sort((a, b) => {
    if (a.serviceEnded !== b.serviceEnded) return a.serviceEnded ? 1 : -1;
    const aScore = a.arriveMin + (a.transfers === 1 ? 6 : 0);
    const bScore = b.arriveMin + (b.transfers === 1 ? 6 : 0);
    if (aScore !== bScore) return aScore - bScore;
    if (a.transfers !== b.transfers) return a.transfers - b.transfers;
    return a.totalJourneyMinutes - b.totalJourneyMinutes;
  });

  return options.slice(0, maxResults);
}

/* ---------------- Nearby Walk + Direct Bus Suggestion (#5) ---------------- */

export function findNearbyDirectSuggestion(
  originStopId: string,
  destStopId: string,
  departTimeMin: number,
  routes: TransitRoute[],
  stops: StopRecord[],
  fares: FaresData,
  maxWalkMeters = 750
): NearbyDirectSuggestion | null {
  const stopById = new Map(stops.map((s) => [s.stopId, s]));
  const origin = stopById.get(originStopId);
  if (!origin) return null;

  const candidates = stops
    .filter((s) => s.stopId !== originStopId && s.hubId !== origin.hubId)
    .map((s) => {
      const meters = Math.round(haversineKm(origin.lat, origin.lng, s.lat, s.lng) * 1300);
      return { stop: s, meters };
    })
    .filter((x) => x.meters > 40 && x.meters <= maxWalkMeters)
    .sort((a, b) => a.meters - b.meters)
    .slice(0, 12);

  let best: NearbyDirectSuggestion | null = null;
  for (const cand of candidates) {
    const walkMinutes = Math.max(1, Math.ceil(cand.meters / 75));
    const opts = findRoutes(cand.stop.stopId, destStopId, departTimeMin + walkMinutes, routes, stops, fares, 6);
    const direct = opts.find((o) => o.transfers === 0 && !o.serviceEnded);
    if (!direct) continue;
    if (!best || direct.arriveMin < best.directOption.arriveMin) {
      best = {
        nearbyStop: cand.stop,
        walkMeters: cand.meters,
        walkMinutes,
        directOption: direct,
      };
    }
  }
  return best;
}

/* ---------------- Return Last-Bus Info (#6) ---------------- */

export function getReturnTripInfo(
  originStopId: string,
  destStopId: string,
  routes: TransitRoute[],
  stops: StopRecord[]
): ReturnTripInfo | null {
  if (!originStopId || !destStopId || originStopId === destStopId) return null;
  const stopById = new Map(stops.map((s) => [s.stopId, s]));
  const destMatches = expandStopMatches(destStopId, stopById);
  const originMatches = expandStopMatches(originStopId, stopById);

  let lastReturnBusMin = -1;
  let firstReturnBusMin = Infinity;
  let directCount = 0;

  for (const route of routes) {
    if (route.status !== 'VERIFIED') continue;
    for (const dir of route.directions) {
      const dIdx = dir.stops.findIndex((s) => destMatches.has(s.stopId));
      if (dIdx === -1) continue;
      const oIdx = dir.stops.findIndex((s, i) => i > dIdx && originMatches.has(s.stopId));
      if (oIdx === -1) continue;
      const times = dir.stops[dIdx].times;
      if (!times.length) continue;
      directCount += 1;
      firstReturnBusMin = Math.min(firstReturnBusMin, ...times);
      lastReturnBusMin = Math.max(lastReturnBusMin, ...times);
    }
  }

  if (lastReturnBusMin === -1) return null;
  return { lastReturnBusMin, firstReturnBusMin, directCount };
}

/* ---------------- Scheduled Bus Progress (#10) ---------------- */

export function getScheduledBusProgress(
  leg: RouteLeg,
  currentIstMin: number
): ScheduledBusProgress {
  const stops = leg.stopTimes;
  if (!stops.length) {
    return { status: 'before_start', currentStopIndex: 0, progressPct: 0, approachingStopName: leg.boardStopName };
  }
  if (currentIstMin < leg.departMin) {
    return { status: 'before_start', currentStopIndex: 0, progressPct: 0, approachingStopName: leg.boardStopName };
  }
  if (currentIstMin >= leg.arriveMin) {
    return {
      status: 'completed',
      currentStopIndex: stops.length - 1,
      progressPct: 100,
      approachingStopName: leg.alightStopName,
    };
  }
  const idx = stops.findIndex((s) => s.timeMin >= currentIstMin);
  const currentStopIndex = idx === -1 ? stops.length - 1 : idx;
  const pct = Math.min(
    99,
    Math.max(4, Math.round(((currentIstMin - leg.departMin) / Math.max(1, leg.arriveMin - leg.departMin)) * 100))
  );
  return {
    status: 'en_route',
    currentStopIndex,
    progressPct: pct,
    approachingStopName: stops[currentStopIndex]?.name || leg.alightStopName,
  };
}

/* ---------------- Upcoming Buses for Any Stop ---------------- */

export function getUpcomingBusesForStop(
  stopId: string,
  currentMin: number,
  routes: TransitRoute[],
  stops: StopRecord[],
  limit = 10
): UpcomingStopDeparture[] {
  const stopById = new Map(stops.map((s) => [s.stopId, s]));
  const matchSet = expandStopMatches(stopId, stopById);
  const upcoming: UpcomingStopDeparture[] = [];

  for (const route of routes) {
    if (route.status !== 'VERIFIED') continue;
    for (const dir of route.directions) {
      const idx = dir.stops.findIndex((s) => matchSet.has(s.stopId));
      if (idx === -1 || idx === dir.stops.length - 1) continue;
      const k = findNextTripIdxAtStop(dir, idx, currentMin);
      if (k === -1) continue;
      const dep = dir.stops[idx].times[k];
      upcoming.push({
        routeId: route.routeId,
        routeNumber: route.routeNumber,
        operator: route.operator,
        isAC: route.isAC,
        direction: dir.direction,
        destination: dir.destination,
        departMin: dep,
        waitMin: dep - currentMin,
        timetablePdfUrl: route.timetablePdfUrl,
      });
    }
  }

  return upcoming.sort((a, b) => a.departMin - b.departMin).slice(0, limit);
}

/* ---------------- Share Itinerary & Safe Ride Formatters (#13) ---------------- */

export function formatShareText(option: JourneyOption, fromName: string, toName: string): string {
  const legParts = option.legs
    .map((l) => {
      const tag = l.operator === 'GMCBL' ? `Bus ${l.routeNumber}${l.isAC ? ' AC' : ''}` : `${l.operator} (${l.routeNumber})`;
      return `${tag} (${formatTime12h(l.departMin)})`;
    })
    .join(option.transferStopName ? ` → Switch at ${option.transferStopName} → ` : ' → ');
  return `Gurugaman Trip: ${fromName} → ${toName} | ${legParts} | Est. ${option.totalJourneyMinutes} min • ₹${option.smartCardFareInr}–₹${option.cashFareInr}`;
}

export function formatSafeRideText(
  option: JourneyOption,
  fromName: string,
  toName: string,
  lang: 'en' | 'hi' = 'en'
): string {
  const legLabel = option.legs
    .map((l) => (l.operator === 'GMCBL' ? `Bus ${l.routeNumber}${l.isAC ? ' AC' : ''}` : `${l.operator} (${l.routeNumber})`))
    .join(' → ');
  if (lang === 'hi') {
    return `सुरक्षित यात्रा अपडेट (Gurugaman): मैं ${fromName} से ${legLabel} में निकल रहा/रही हूँ → गंतव्य: ${toName}। चलने का समय: ${formatTime12h(option.departMin)}, पहुँचने का अनुमानित समय: ~${formatTime12h(option.arriveMin)}। रूट देखें: ${option.googleMapsUrl}`;
  }
  return `Safe Ride Update (Gurugaman): Boarding ${legLabel} from ${fromName} → ${toName}. Departure: ${formatTime12h(option.departMin)}, Est. Arrival: ~${formatTime12h(option.arriveMin)}. Track route: ${option.googleMapsUrl}`;
}

/* ---------------- Natural Voice Route Query Parser (EN + HI) ---------------- */

export interface VoiceRouteParseResult {
  raw: string;
  fromStop: StopRecord | null;
  toStop: StopRecord | null;
  singleQuery?: string;
}

export function parseVoiceRouteQuery(transcript: string, stops: StopRecord[]): VoiceRouteParseResult {
  const raw = transcript.trim();
  if (!raw) return { raw: '', fromStop: null, toStop: null };

  const cleaned = raw
    .replace(/^(?:from|route from|bus from|go from)\s+/i, '')
    .replace(/\s+(?:तक|tak|bus|please)$/i, '')
    .trim();

  const parts = cleaned.split(/\s+(?:to|se|से)\s+/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    const q1 = parts[0].replace(/^(?:from|से)\s+/i, '').trim();
    const q2 = parts.slice(1).join(' ').replace(/\s+(?:तक|tak)$/i, '').trim();
    const fromStop = searchStops(q1, stops, 1)[0] ?? null;
    const toStop = searchStops(q2, stops, 1)[0] ?? null;
    return { raw, fromStop, toStop };
  }

  return {
    raw,
    singleQuery: cleaned,
    fromStop: searchStops(cleaned, stops, 1)[0] ?? null,
    toStop: null,
  };
}
