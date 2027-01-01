export type OperatorType =
  | 'GMCBL'
  | 'Rapid Metro'
  | 'Delhi Metro (Yellow Line)'
  | 'Haryana Roadways';

export type RouteStatus = 'VERIFIED' | 'PDF_ONLY';

export type RouteCategory = 'GURUGRAM_LOCAL' | 'DELHI_NCR';

export type StopCategory = 'metro' | 'hub' | 'sector' | 'stop';

export type CoordSource = 'overpass' | 'nominatim' | 'route_interpolated' | 'official_station';

export interface StopRecord {
  stopId: string;
  name: string;
  nameHi?: string;
  aliases: string[];
  hubId?: string;
  hubName?: string;
  lat: number;
  lng: number;
  coordSource: CoordSource;
  category: StopCategory;
  landmark: string;
  roadSideHint: string;
  routesServing: string[];
  isMetroStation?: boolean;
  metroLines?: string[];
}

export interface RouteDirectionStop {
  seq: number;
  stopId: string;
  rawName: string;
  distanceKm: number;
  scheduledTrips: number;
  /** Exact scheduled arrival/departure times in minutes from midnight (IST) */
  times: number[];
}

export interface RouteDirection {
  direction: 'UP' | 'DOWN';
  origin: string;
  destination: string;
  originStopId: string;
  destinationStopId: string;
  operatingDay: string;
  firstBusMin: number;
  lastBusMin: number;
  totalTrips: number;
  durationMin: number;
  totalDistanceKm: number;
  stops: RouteDirectionStop[];
}

export interface TransitRoute {
  routeId: string;
  routeNumber: string;
  displayName: string;
  operator: OperatorType;
  status: RouteStatus;
  category: RouteCategory;
  isAC: boolean;
  source: string;
  destination: string;
  timetablePdfUrl: string;
  routePdfUrl?: string;
  farePdfUrl?: string;
  officialSourceUrl: string;
  isOfficialCorridor?: boolean;
  fareValues?: number[];
  flatFare?: number;
  directions: RouteDirection[];
}

export interface FareSlab {
  label: string;
  labelHi: string;
  maxKm: number;
  nonAcFare: number;
  acFare: number;
}

export interface HelplineEntry {
  id: string;
  name: string;
  nameHi: string;
  number: string;
  telHref: string;
  description: string;
  descriptionHi: string;
  type: 'gmcbl' | 'whatsapp' | 'emergency' | 'women';
}

export interface FaresData {
  updatedAt: string;
  sourceUrl: string;
  smartCardDiscountInr: number;
  freeAgeLimit: number;
  rapidMetroFlatFareInr: number;
  busSlabs: FareSlab[];
  yellowLineSlabs: { maxKm: number; fareInr: number }[];
  rules: { en: string; hi: string }[];
  helplines: HelplineEntry[];
}

export interface DatasetMetadata {
  generatedAt: string;
  gmcblTotalRoutes: number;
  gmcblVerifiedRoutes: number;
  gmcblPdfOnlyRoutes: number;
  corridorRoutes: number;
  totalStops: number;
  geocodedStops: {
    overpass: number;
    nominatim: number;
    official_station: number;
    route_interpolated: number;
  };
  sourceUrls: string[];
}

/* ---------- Routing Engine Types ---------- */

export interface RouteLegStopTime {
  seq: number;
  stopId: string;
  name: string;
  nameHi?: string;
  distanceKm: number;
  timeMin: number;
  role: 'board' | 'intermediate' | 'transfer' | 'alight';
}

export interface RouteLeg {
  routeId: string;
  routeNumber: string;
  operator: OperatorType;
  isAC: boolean;
  direction: 'UP' | 'DOWN';
  originName: string;
  destinationName: string;
  boardStopId: string;
  boardStopName: string;
  alightStopId: string;
  alightStopName: string;
  departMin: number;
  arriveMin: number;
  durationMin: number;
  distanceKm: number;
  stopsCount: number;
  stopTimes: RouteLegStopTime[];
  timetablePdfUrl: string;
  routePdfUrl?: string;
  allDeparturesAtBoardStop: number[];
  tripIndex: number;
  cashFareInr: number;
  smartCardFareInr: number;
}

export interface LongGapRescue {
  reason: 'long_gap' | 'service_ended' | 'no_direct_bus';
  originMetro: { stopId: string; name: string; distanceKm: number; lat: number; lng: number };
  destMetro: { stopId: string; name: string; distanceKm: number; lat: number; lng: number };
  accessMode: 'walk' | 'auto';
  accessTimeMin: number;
  accessFareEstInr: number;
  egressMode: 'walk' | 'auto';
  egressTimeMin: number;
  egressFareEstInr: number;
  metroRideMin: number;
  metroFareInr: number;
  totalEstMin: number;
  totalEstFareInr: number;
  googleMapsUrl: string;
}

export interface JourneyOption {
  id: string;
  transfers: 0 | 1;
  legs: RouteLeg[];
  transferStopName?: string;
  transferHubId?: string;
  transferWaitMinutes: number;
  waitMinutes: number;
  departMin: number;
  arriveMin: number;
  totalJourneyMinutes: number;
  totalDistanceKm: number;
  cashFareInr: number;
  smartCardFareInr: number;
  isAC: boolean;
  isLongGap: boolean;
  serviceEnded: boolean;
  lastBusTodayMin: number;
  next3Departures: { departMin: number; arriveMin: number; transferDepartMin?: number }[];
  rescue?: LongGapRescue;
  googleMapsUrl: string;
}

export interface LeaveNowResult {
  distanceMeters: number;
  walkMinutes: number;
  leaveInMinutes: number;
  status: 'leave_later' | 'leave_now' | 'tight' | 'missed';
}

export interface UpcomingStopDeparture {
  routeId: string;
  routeNumber: string;
  operator: OperatorType;
  isAC: boolean;
  direction: 'UP' | 'DOWN';
  destination: string;
  departMin: number;
  waitMin: number;
  timetablePdfUrl: string;
}

export interface SavedCommute {
  id: string;
  label: string;
  fromStopId: string;
  fromName: string;
  toStopId: string;
  toName: string;
  createdAt: number;
}

export interface BusPulseReport {
  id: string;
  route_number: string;
  stop_name: string;
  status_type: 'spotted' | 'delayed' | 'seats_available' | 'crowded' | 'ac_working';
  delay_minutes: number | null;
  created_at: string;
}

export interface BusReminder {
  id: string;
  routeNumber: string;
  fromStopName: string;
  toStopName: string;
  busDepartMin: number;
  leadMinutes: number;
  walkBufferMinutes: number;
  triggerAtMs: number;
  createdAtMs: number;
}

export interface NearbyDirectSuggestion {
  nearbyStop: StopRecord;
  walkMeters: number;
  walkMinutes: number;
  directOption: JourneyOption;
}

export interface ReturnTripInfo {
  lastReturnBusMin: number;
  firstReturnBusMin: number;
  directCount: number;
}

export interface ScheduledBusProgress {
  status: 'before_start' | 'en_route' | 'completed';
  currentStopIndex: number;
  progressPct: number;
  approachingStopName: string;
}

export interface StopFeedbackEntry {
  id: string;
  stop_id: string;
  stop_name: string;
  feedback_type: 'landmark' | 'boarding_side' | 'timetable_change' | 'other';
  message: string;
  created_at: string;
}
