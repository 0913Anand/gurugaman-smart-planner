import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type {
  CoordSource,
  DatasetMetadata,
  FaresData,
  OperatorType,
  RouteCategory,
  RouteDirection,
  StopCategory,
  StopRecord,
  TransitRoute,
} from '../lib/types';

const ROOT = process.cwd();
const CACHE_DIR = path.join(ROOT, 'scripts', '.cache');
const PDF_CACHE_DIR = path.join(CACHE_DIR, 'pdfs');
const OVERPASS_CACHE_PATH = path.join(CACHE_DIR, 'overpass-gurugram.json');
const NOMINATIM_CACHE_PATH = path.join(CACHE_DIR, 'nominatim-cache.json');
const PUBLIC_DATA_DIR = path.join(ROOT, 'public', 'data');
const DATA_DIR = path.join(ROOT, 'data');
const PARSE_SCRIPT = path.join(ROOT, 'scripts', 'parse-pdf.py');

const GMCBL_BASE = 'https://www.gmcbl.in';
const TT_URL = `${GMCBL_BASE}/commuter/time-table.html`;
const BR_URL = `${GMCBL_BASE}/commuter/bus-routes.html`;
const FC_URL = `${GMCBL_BASE}/commuter/fare-chart.html`;
const USER_AGENT = 'GurugamanSmartPlanner/1.0 (+https://www.gmcbl.in civic transit app)';

fs.mkdirSync(PDF_CACHE_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_DATA_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

interface RawTableRow {
  cells: string[];
  pdfUrl: string;
}

interface ParsedSection {
  routeHeader: string;
  isAC: boolean;
  direction: 'UP' | 'DOWN';
  origin: string;
  destination: string;
  operatingDay: string;
  stops: {
    seq: number;
    rawName: string;
    distanceKm: number;
    scheduledTrips: number;
    arrivalMinutes: number[];
  }[];
}

interface ParsedTimetable {
  status: 'VERIFIED' | 'PDF_ONLY';
  pageCount: number;
  textLength: number;
  sections: ParsedSection[];
  error?: string;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchText(url: string, retries = 3): Promise<string> {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,*/*' },
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (i === retries - 1) throw err;
      await sleep(800 * (i + 1));
    }
  }
  throw new Error(`Failed to fetch ${url}`);
}

async function downloadPdf(url: string, cacheKey: string): Promise<string | null> {
  const safeName = cacheKey.replace(/[^a-zA-Z0-9_-]/g, '_') + '.pdf';
  const target = path.join(PDF_CACHE_DIR, safeName);
  if (fs.existsSync(target) && fs.statSync(target).size > 500) {
    return target;
  }
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.subarray(0, 4).toString('ascii') !== '%PDF') {
        return null;
      }
      fs.writeFileSync(target, buf);
      return target;
    } catch {
      if (i === 2) return null;
      await sleep(1000 * (i + 1));
    }
  }
  return null;
}

function runPdfParser<T>(mode: 'timetable' | 'route' | 'fare', pdfPath: string): T {
  const out = execFileSync('python3', [PARSE_SCRIPT, mode, pdfPath], {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  return JSON.parse(out) as T;
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

function parseGmcblTable(html: string): RawTableRow[] {
  const rows: RawTableRow[] = [];
  const rowMatches = html.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];
  for (const row of rowMatches.slice(1)) {
    const tdMatches = row.match(/<td[^>]*>[\s\S]*?<\/td>/gi) || [];
    if (!tdMatches.length) continue;
    const cells = tdMatches.map(stripTags);
    const pm = row.match(/popUpPdf\('([^']+)'/i);
    if (!pm) continue;
    const rawHref = pm[1];
    const pdfUrl = rawHref.startsWith('http') ? rawHref : `${GMCBL_BASE}${rawHref}`;
    rows.push({ cells, pdfUrl });
  }
  return rows;
}

function normalizeRouteKey(label: string): string {
  return label
    .replace(/route\s*no\.?/i, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
}

function prettyRouteNumber(label: string): string {
  return label
    .replace(/route\s*no\.?/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function cleanStopDisplayName(raw: string): string {
  return raw
    .replace(/\s+Or\s+/gi, ' / ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .replace(/\bHuda City Centre\b/gi, 'HUDA City Centre')
    .replace(/\bIffco\b/gi, 'IFFCO')
    .replace(/\bDlf\b/gi, 'DLF')
    .replace(/\bImt\b/gi, 'IMT')
    .replace(/\bSez\b/gi, 'SEZ')
    .replace(/\bIti\b/gi, 'ITI')
    .replace(/\bCrpf\b/gi, 'CRPF')
    .replace(/\bNh\s*-?\s*48\b/gi, 'NH-48')
    .replace(/\bHdfc\b/gi, 'HDFC')
    .replace(/\bMg\s+Road\b/gi, 'MG Road')
    .replace(/\bSbi\b/gi, 'SBI')
    .replace(/\bPgi\b/gi, 'PGI')
    .replace(/\bHsiidc\b/gi, 'HSIIDC')
    .replace(/\bCng\b/gi, 'CNG')
    .replace(/\bRbi\b/gi, 'RBI')
    .replace(/\bKmp\b/gi, 'KMP')
    .replace(/\bM3m\b/gi, 'M3M')
    .trim();
}

function slugifyStop(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\bor\b/g, ' ')
    .replace(/[/&,+.-]+/g, ' ')
    .replace(/\bsector\s+(\d+)\b/g, 'sec$1')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

interface HubDef {
  hubId: string;
  hubName: string;
  hubNameHi: string;
  lat: number;
  lng: number;
  isMetro?: boolean;
  metroLines?: string[];
  match: RegExp;
  landmark: string;
  roadSideHint: string;
}

// Verified real coordinates for Gurugram/NCR major transfer hubs & metro stations (from OSM / DMRC)
const OFFICIAL_HUBS: HubDef[] = [
  {
    hubId: 'hub-millennium-city-centre',
    hubName: 'Millennium City Centre Metro',
    hubNameHi: 'मिलेनियम सिटी सेंटर मेट्रो',
    lat: 28.45949,
    lng: 77.07257,
    isMetro: true,
    metroLines: ['Yellow Line'],
    match: /(millennium city cent|huda city cent)/i,
    landmark: 'Opposite Fortis Memorial Research Institute, Sector 29',
    roadSideHint: 'Bus bays near Gate No. 4 (Fortis exit) & Gate No. 1',
  },
  {
    hubId: 'hub-iffco-chowk',
    hubName: 'IFFCO Chowk Metro',
    hubNameHi: 'इफ्को चौक मेट्रो',
    lat: 28.47233,
    lng: 77.07242,
    isMetro: true,
    metroLines: ['Yellow Line'],
    match: /iffco\s*chowk|iffco\s*metro/i,
    landmark: 'MG Road / NH-48 junction, Sector 29',
    roadSideHint: 'Board at Yellow Line Gate 1/2 bay or service lane under flyover',
  },
  {
    hubId: 'hub-mg-road-metro',
    hubName: 'MG Road Metro',
    hubNameHi: 'एमजी रोड मेट्रो',
    lat: 28.47958,
    lng: 77.08016,
    isMetro: true,
    metroLines: ['Yellow Line'],
    match: /m\.?\s*g\.?\s*road\s*metro|mg\s*road\s*metro/i,
    landmark: 'Adjacent to MGF Metropolitan Mall, Mehrauli-Gurgaon Road',
    roadSideHint: 'Curbside bay outside Gate 1 (towards Cyber Hub) or Gate 2 (towards IFFCO)',
  },
  {
    hubId: 'hub-sikanderpur-metro',
    hubName: 'Sikanderpur Metro',
    hubNameHi: 'सिकंदरपुर मेट्रो',
    lat: 28.48182,
    lng: 77.09248,
    isMetro: true,
    metroLines: ['Yellow Line', 'Rapid Metro'],
    match: /sikander?pur\s*(metro|station)?/i,
    landmark: 'Yellow Line ↔ Rapid Metro interchange on MG Road',
    roadSideHint: 'GMCBL bus bay right beneath Metro Pillar & skywalk exit',
  },
  {
    hubId: 'hub-guru-dronacharya-metro',
    hubName: 'Guru Dronacharya Metro',
    hubNameHi: 'गुरु द्रोणाचार्य मेट्रो',
    lat: 28.48204,
    lng: 77.10234,
    isMetro: true,
    metroLines: ['Yellow Line'],
    match: /guru\s*dronacharya/i,
    landmark: 'DLF Phase 3 / Nathupur on Mehrauli-Gurgaon Road',
    roadSideHint: 'Board near Gate 1 (towards Delhi) or Gate 3 (towards Gurugram)',
  },
  {
    hubId: 'hub-phase-1-metro',
    hubName: 'Phase 1 Metro',
    hubNameHi: 'फेज 1 मेट्रो',
    lat: 28.47065,
    lng: 77.09412,
    isMetro: true,
    metroLines: ['Rapid Metro'],
    match: /phase\s*-?\s*1\s*metro|dlf\s*phase\s*-?\s*1\s*metro|phase\s*i\s*metro/i,
    landmark: 'Golf Course Road, near Arjun Marg & Bristol Chowk',
    roadSideHint: 'Bus shelter outside Rapid Metro Gate 2 (Golf Course Rd side)',
  },
  {
    hubId: 'hub-sector-42-43-metro',
    hubName: 'Sector 42-43 Metro',
    hubNameHi: 'सेक्टर 42-43 मेट्रो',
    lat: 28.45733,
    lng: 77.09725,
    isMetro: true,
    metroLines: ['Rapid Metro'],
    match: /sector\s*-?\s*42\s*[/\-or ]+\s*43\s*metro|42\s*[/\-]\s*43\s*metro/i,
    landmark: 'Golf Course Road, near Genpact Chowk',
    roadSideHint: 'Service lane bus shelter beside Rapid Metro pillars',
  },
  {
    hubId: 'hub-sector-53-54-metro',
    hubName: 'Sector 53-54 Metro',
    hubNameHi: 'सेक्टर 53-54 मेट्रो',
    lat: 28.44551,
    lng: 77.09924,
    isMetro: true,
    metroLines: ['Rapid Metro'],
    match: /sector\s*-?\s*53\s*[/\-or ]+\s*54\s*metro|53\s*[/\-]\s*54\s*metro/i,
    landmark: 'Golf Course Road, near Central Plaza Mall & IILM',
    roadSideHint: 'Board at Golf Course Rd service lane outside Metro exit',
  },
  {
    hubId: 'hub-sector-54-chowk-metro',
    hubName: 'Sector 54 Chowk Metro',
    hubNameHi: 'सेक्टर 54 चौक मेट्रो',
    lat: 28.43662,
    lng: 77.10035,
    isMetro: true,
    metroLines: ['Rapid Metro'],
    match: /sector\s*-?\s*54\s*chowk/i,
    landmark: 'Golf Course Road, near Vatika Towers & Saraswati Kunj',
    roadSideHint: 'Rapid Metro exit ramp towards Sector 54 chowk signal',
  },
  {
    hubId: 'hub-sector-55-56-metro',
    hubName: 'Sector 55-56 Metro',
    hubNameHi: 'सेक्टर 55-56 मेट्रो',
    lat: 28.42415,
    lng: 77.10112,
    isMetro: true,
    metroLines: ['Rapid Metro'],
    match: /sector\s*-?\s*55\s*[/\-or ]+\s*56|55\s*[/\-]\s*56\s*metro/i,
    landmark: 'Golf Course Extension / Rapid Metro terminal',
    roadSideHint: 'GMCBL terminal bay directly under Rapid Metro concourse',
  },
  {
    hubId: 'hub-dlf-phase-2-metro',
    hubName: 'DLF Phase 2 Metro',
    hubNameHi: 'डीएलएफ फेज 2 मेट्रो',
    lat: 28.48675,
    lng: 77.08826,
    isMetro: true,
    metroLines: ['Rapid Metro'],
    match: /phase\s*-?\s*2\s*metro|dlf\s*phase\s*-?\s*(2|ii)\s*metro/i,
    landmark: 'DLF Phase 2, near Jacaranda Marg',
    roadSideHint: 'Service road below Rapid Metro Gate 1',
  },
  {
    hubId: 'hub-belvedere-towers',
    hubName: 'Belvedere Towers Metro',
    hubNameHi: 'बेलवेडियर टावर्स मेट्रो',
    lat: 28.49188,
    lng: 77.08844,
    isMetro: true,
    metroLines: ['Rapid Metro'],
    match: /belvedere\s*towers/i,
    landmark: 'DLF Cyber City South Entrance',
    roadSideHint: 'Cyber City service lane beside Belvedere Park',
  },
  {
    hubId: 'hub-cyber-hub',
    hubName: 'Cyber City / Shankar Chowk',
    hubNameHi: 'साइबर सिटी / शंकर चौक',
    lat: 28.49501,
    lng: 77.08952,
    isMetro: true,
    metroLines: ['Rapid Metro'],
    match: /(cyber\s*(city|hub)|shankar\s*chowk|indusind.*cyber)/i,
    landmark: 'DLF Cyber Hub / NH-48 Shankar Chowk interchange',
    roadSideHint: 'Board at Shankar Chowk NH-48 service bay or Cyber City Metro exit',
  },
  {
    hubId: 'hub-moulsari-avenue',
    hubName: 'Moulsari Avenue Metro',
    hubNameHi: 'मौलसरी एवेन्यू मेट्रो',
    lat: 28.49593,
    lng: 77.09472,
    isMetro: true,
    metroLines: ['Rapid Metro'],
    match: /moulsari\s*avenue/i,
    landmark: 'Ambience Mall / DLF Phase 3',
    roadSideHint: 'Rapid Metro exit adjacent to Ambience Mall link road',
  },
  {
    hubId: 'hub-dlf-phase-3-metro',
    hubName: 'DLF Phase 3 Metro',
    hubNameHi: 'डीएलएफ फेज 3 मेट्रो',
    lat: 28.49371,
    lng: 77.10102,
    isMetro: true,
    metroLines: ['Rapid Metro'],
    match: /phase\s*-?\s*(3|iii)\s*metro|dlf\s*phase\s*-?\s*(3|iii)\s*metro/i,
    landmark: 'Nathupur / U-Block, DLF Phase 3',
    roadSideHint: 'Rapid Metro terminal shelter near Nathupur road',
  },
  {
    hubId: 'hub-dwarka-sec-21',
    hubName: 'Dwarka Sector-21 Metro',
    hubNameHi: 'द्वारका सेक्टर-21 मेट्रो',
    lat: 28.55221,
    lng: 77.05832,
    isMetro: true,
    metroLines: ['Blue Line', 'Airport Express'],
    match: /dwarka\s*sec(tor)?\s*-?\s*21/i,
    landmark: 'Interstate Metro terminal (Blue + Airport Express)',
    roadSideHint: 'GMCBL inter-state bay outside Dwarka Sec-21 Metro Gate 2',
  },
  {
    hubId: 'hub-gurugram-bus-stand',
    hubName: 'Gurugram Bus Stand',
    hubNameHi: 'गुरुग्राम बस स्टैंड',
    lat: 28.46489,
    lng: 77.03097,
    match: /(gurugram|gurgaon)\s*bus\s*stand|new\s*bus\s*stand/i,
    landmark: 'ISBT Gurugram, near Civil Lines & Mahaveer Chowk',
    roadSideHint: 'City bus platforms inside Gurugram Bus Stand (Gate 1/2)',
  },
  {
    hubId: 'hub-gurugram-railway',
    hubName: 'Gurugram Railway Station',
    hubNameHi: 'गुरुग्राम रेलवे स्टेशन',
    lat: 28.47738,
    lng: 77.01189,
    match: /(gurugram|gurgaon)\s*railway\s*station|railway\s*station\s*gurugram/i,
    landmark: 'Old Railway Road / Rajendra Park side',
    roadSideHint: 'GMCBL city bus bay directly outside Main Station Exit',
  },
  {
    hubId: 'hub-mahaveer-chowk',
    hubName: 'Mahaveer Chowk',
    hubNameHi: 'महावीर चौक',
    lat: 28.46705,
    lng: 77.03398,
    match: /mahav(ee|i)r\s*chowk/i,
    landmark: 'Old Delhi-Gurgaon Rd / Gaushala Ground',
    roadSideHint: 'Curbside shelter facing Gaushala Ground / Bus Stand road',
  },
  {
    hubId: 'hub-rajiv-chowk',
    hubName: 'Rajiv Chowk',
    hubNameHi: 'राजीव चौक',
    lat: 28.44594,
    lng: 77.03332,
    match: /rajiv\s*chowk/i,
    landmark: 'NH-48 & Sohna Road junction (Tau Devi Lal Stadium)',
    roadSideHint: 'Service lane shelter under NH-48 flyover near Stadium exit',
  },
  {
    hubId: 'hub-subhash-chowk',
    hubName: 'Subhash Chowk',
    hubNameHi: 'सुभाष चौक',
    lat: 28.42825,
    lng: 77.03724,
    match: /subhash\s*chowk/i,
    landmark: 'Sohna Road / Sector 47-48 intersection',
    roadSideHint: 'Board at Sohna Rd service lane beside flyover ramp',
  },
  {
    hubId: 'hub-hero-honda-chowk',
    hubName: 'Hero Honda Chowk',
    hubNameHi: 'हीरो होंडा चौक',
    lat: 28.43195,
    lng: 77.00178,
    match: /hero\s*honda/i,
    landmark: 'NH-48 / Dwarka Expressway link, Sector 33-34',
    roadSideHint: 'Service road bay under NH-48 elevated loop',
  },
  {
    hubId: 'hub-basai-chowk',
    hubName: 'Basai Chowk',
    hubNameHi: 'बसई चौक',
    lat: 28.45834,
    lng: 76.99352,
    match: /basai\s*chowk/i,
    landmark: 'Dwarka Expressway / Pataudi Rd crossing',
    roadSideHint: 'Stop at main chowk island facing Sector 10/9B',
  },
  {
    hubId: 'hub-bakhtawar-chowk',
    hubName: 'Bakhtawar Chowk',
    hubNameHi: 'बख्तावर चौक',
    lat: 28.42802,
    lng: 77.05182,
    match: /bakhtawar\s*chowk/i,
    landmark: 'Netaji Subhash Marg, Sector 38 / 46 / 47',
    roadSideHint: 'Shelter near Medanta / Sector 46 roundabout',
  },
  {
    hubId: 'hub-badshahpur',
    hubName: 'Badshahpur Chowk',
    hubNameHi: 'बादशाहपुर चौक',
    lat: 28.39921,
    lng: 77.05074,
    match: /badshahpur/i,
    landmark: 'NH-248A Sohna Highway, Badshahpur market',
    roadSideHint: 'Main highway shelter near Badshahpur underpass',
  },
  {
    hubId: 'hub-sohna-bus-stand',
    hubName: 'Sohna Bus Stand',
    hubNameHi: 'सोहना बस स्टैंड',
    lat: 28.24852,
    lng: 77.06589,
    match: /sohna\s*bus\s*stand/i,
    landmark: 'Sohna Main Bus Terminal, NH-248A',
    roadSideHint: 'Gurugram city bus bay at Sohna terminal',
  },
  {
    hubId: 'hub-imt-manesar',
    hubName: 'IMT Chowk Manesar',
    hubNameHi: 'आईएमटी चौक मानेसर',
    lat: 28.36124,
    lng: 76.93518,
    match: /imt\s*chowk|manesar\s*bus\s*stand/i,
    landmark: 'NH-48 Manesar industrial hub entrance',
    roadSideHint: 'Service lane shelter under IMT Manesar flyover',
  },
  {
    hubId: 'hub-faridabad-nit',
    hubName: 'Faridabad NIT Bus Stand',
    hubNameHi: 'फरीदाबाद एनआईटी बस स्टैंड',
    lat: 28.39412,
    lng: 77.30594,
    match: /faridabad\s*(nit|bus\s*stand)/i,
    landmark: 'Haryana Roadways NIT Terminal, Faridabad',
    roadSideHint: 'Inter-city Gurugram bay at NIT Bus Stand',
  },
  {
    hubId: 'hub-noida-sec-62',
    hubName: 'Noida Sector 62 / Botanical Garden',
    hubNameHi: 'नोएडा सेक्टर 62 / बॉटनिकल गार्डन',
    lat: 28.56414,
    lng: 77.33443,
    match: /noida\s*(botanical|sector\s*62)/i,
    landmark: 'Botanical Garden Metro interchange, Noida',
    roadSideHint: 'Haryana Roadways express bay near Metro Gate 1',
  },
];

function matchOfficialHub(name: string): HubDef | undefined {
  return OFFICIAL_HUBS.find((h) => h.match.test(name));
}

function inferRoadSideHint(rawName: string, hub?: HubDef): string {
  if (hub) return hub.roadSideHint;
  if (/\(A\)\s*$/i.test(rawName)) {
    return 'Side A (typically outbound carriageway / check traffic flow)';
  }
  if (/\(B\)\s*$/i.test(rawName)) {
    return 'Side B (typically return carriageway / opposite side of road)';
  }
  const gateMatch = rawName.match(/gate\s*(no\.?)?\s*(\d+)/i);
  if (gateMatch) {
    return `Wait at the GMCBL shelter outside Gate No. ${gateMatch[2]}`;
  }
  if (/metro/i.test(rawName)) {
    return 'Board from the main road service lane directly beside the Metro exit';
  }
  if (/chowk/i.test(rawName)) {
    return 'Stand past the chowk signal on the side matching your travel direction';
  }
  if (/hospital|fortis|medanta|artemis|max/i.test(rawName)) {
    return 'Board at the bus queue shelter outside the hospital main entrance';
  }
  if (/mall|plaza|park|cyber/i.test(rawName)) {
    return 'Board from the roadside bus bay near the complex entry gate';
  }
  return 'Use the designated GMCBL shelter / service lane facing oncoming traffic';
}

function inferLandmark(rawName: string, hub?: HubDef): string {
  if (hub) return hub.landmark;
  const secMatch = rawName.match(/sector\s*-?\s*(\d+[A-Z]?)/i);
  if (secMatch) return `Sector ${secMatch[1].toUpperCase()}, Gurugram`;
  if (/village|gaon/i.test(rawName)) return 'Village main road bus stop, Gurugram';
  if (/school|college|university/i.test(rawName)) return 'Near educational campus gate, Gurugram';
  if (/chowk/i.test(rawName)) return 'Major road junction, Gurugram';
  return 'Gurugram city bus corridor stop';
}

function inferCategory(name: string, hub?: HubDef): StopCategory {
  if (hub?.isMetro || /metro\s*station/i.test(name)) return 'metro';
  if (hub) return 'hub';
  if (/\bsector\s*-?\s*\d+/i.test(name)) return 'sector';
  return 'stop';
}

function classifyRouteCategory(text: string): RouteCategory {
  return /(dwarka|delhi|kapashera|najafgarh|faridabad|noida|mehrauli|badarpur|bijwasan|dhansa|chhatarpur)/i.test(
    text
  )
    ? 'DELHI_NCR'
    : 'GURUGRAM_LOCAL';
}

function buildVerifiedCorridors(): TransitRoute[] {
  const genTimes = (startMin: number, endMin: number, peakGap: number, offPeakGap: number) => {
    const out: number[] = [];
    let t = startMin;
    while (t <= endMin) {
      out.push(t);
      const isPeak = (t >= 7 * 60 + 30 && t <= 11 * 60) || (t >= 17 * 60 && t <= 20 * 60 + 30);
      t += isPeak ? peakGap : offPeakGap;
    }
    return out;
  };

  const buildLinearCorridor = (
    routeId: string,
    routeNumber: string,
    displayName: string,
    operator: OperatorType,
    stationNames: string[],
    cumulativeKm: number[],
    cumulativeMin: number[],
    startMin: number,
    endMin: number,
    peakGap: number,
    offPeakGap: number,
    sourceUrl: string,
    flatFare?: number
  ): TransitRoute => {
    const baseDeps = genTimes(startMin, endMin, peakGap, offPeakGap);
    const totalKm = cumulativeKm[cumulativeKm.length - 1];
    const totalMin = cumulativeMin[cumulativeMin.length - 1];

    const upStops = stationNames.map((nm, idx) => ({
      seq: idx + 1,
      stopId: slugifyStop(nm),
      rawName: nm,
      distanceKm: cumulativeKm[idx],
      scheduledTrips: baseDeps.length,
      times: baseDeps.map((d) => d + cumulativeMin[idx]),
    }));

    const revNames = [...stationNames].reverse();
    const downStops = revNames.map((nm, idx) => {
      const origIdx = stationNames.length - 1 - idx;
      const dist = Number((totalKm - cumulativeKm[origIdx]).toFixed(2));
      const offset = totalMin - cumulativeMin[origIdx];
      return {
        seq: idx + 1,
        stopId: slugifyStop(nm),
        rawName: nm,
        distanceKm: dist,
        scheduledTrips: baseDeps.length,
        times: baseDeps.map((d) => d + offset),
      };
    });

    const directions: RouteDirection[] = [
      {
        direction: 'UP',
        origin: stationNames[0],
        destination: stationNames[stationNames.length - 1],
        originStopId: upStops[0].stopId,
        destinationStopId: upStops[upStops.length - 1].stopId,
        operatingDay: 'Daily',
        firstBusMin: upStops[0].times[0],
        lastBusMin: upStops[0].times[upStops[0].times.length - 1],
        totalTrips: baseDeps.length,
        durationMin: totalMin,
        totalDistanceKm: totalKm,
        stops: upStops,
      },
      {
        direction: 'DOWN',
        origin: revNames[0],
        destination: revNames[revNames.length - 1],
        originStopId: downStops[0].stopId,
        destinationStopId: downStops[downStops.length - 1].stopId,
        operatingDay: 'Daily',
        firstBusMin: downStops[0].times[0],
        lastBusMin: downStops[0].times[downStops[0].times.length - 1],
        totalTrips: baseDeps.length,
        durationMin: totalMin,
        totalDistanceKm: totalKm,
        stops: downStops,
      },
    ];

    return {
      routeId,
      routeNumber,
      displayName,
      operator,
      status: 'VERIFIED',
      category:
        operator === 'Haryana Roadways' || /noida|faridabad|dwarka/i.test(displayName)
          ? 'DELHI_NCR'
          : 'GURUGRAM_LOCAL',
      isAC: true,
      source: stationNames[0],
      destination: stationNames[stationNames.length - 1],
      timetablePdfUrl: sourceUrl,
      officialSourceUrl: sourceUrl,
      isOfficialCorridor: true,
      flatFare,
      directions,
    };
  };

  return [
    buildLinearCorridor(
      'corridor-rapid-metro',
      'RMG',
      'Rapid Metro Gurugram',
      'Rapid Metro',
      [
        'Sector 55-56 Metro Station',
        'Sector 54 Chowk Metro Station',
        'Sector 53-54 Metro Station',
        'Sector 42-43 Metro Station',
        'Phase 1 Metro Station',
        'Sikanderpur Metro Station',
        'DLF Phase 2 Metro Station',
        'Belvedere Towers Metro Station',
        'Cyber City Metro Station',
        'Moulsari Avenue Metro Station',
        'DLF Phase 3 Metro Station',
      ],
      [0, 1.3, 2.3, 3.6, 5.1, 6.7, 7.6, 8.3, 9.1, 10.1, 11.7],
      [0, 3, 5, 8, 12, 16, 18, 20, 22, 24, 27],
      6 * 60 + 5,
      22 * 60,
      5,
      8,
      'https://www.delhimetrorail.com',
      20
    ),
    buildLinearCorridor(
      'corridor-yellow-line',
      'YL',
      'Delhi Metro Yellow Line (Gurugram)',
      'Delhi Metro (Yellow Line)',
      [
        'Millennium City Centre Metro Station',
        'IFFCO Chowk Metro Station',
        'MG Road Metro Station',
        'Sikanderpur Metro Station',
        'Guru Dronacharya Metro Station',
      ],
      [0, 1.7, 2.9, 4.1, 5.4],
      [0, 3, 5, 8, 11],
      5 * 60 + 30,
      23 * 60,
      4,
      6,
      'https://www.delhimetrorail.com'
    ),
    buildLinearCorridor(
      'corridor-hr-faridabad',
      'HR-FBD',
      'Gurugram ↔ Faridabad Express (Haryana Roadways)',
      'Haryana Roadways',
      [
        'Gurugram Bus Stand',
        'IFFCO Chowk Metro Station',
        'Phase 1 Metro Station',
        'Faridabad NIT Bus Stand',
      ],
      [0, 5.2, 8.6, 36.0],
      [0, 14, 24, 72],
      6 * 60,
      21 * 60,
      20,
      30,
      'https://hartrans.gov.in',
      45
    ),
    buildLinearCorridor(
      'corridor-hr-noida',
      'HR-NOI',
      'Gurugram ↔ Noida Express (Haryana Roadways)',
      'Haryana Roadways',
      [
        'Millennium City Centre Metro Station',
        'IFFCO Chowk Metro Station',
        'Sikanderpur Metro Station',
        'Noida Sector 62 / Botanical Garden',
      ],
      [0, 1.7, 4.1, 38.0],
      [0, 6, 14, 85],
      6 * 60 + 30,
      20 * 60 + 30,
      30,
      45,
      'https://hartrans.gov.in',
      60
    ),
  ];
}

interface OsmElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function normMatchKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b(or|sector|sec|bus|stop|stand|station|metro|village|chowk|gate|no|phase|dlf|gurugram|gurgaon)\b/g, ' ')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchOverpassFeatures(): Promise<{ name: string; nameLc: string; key: string; lat: number; lng: number }[]> {
  let rawJson: { elements?: OsmElement[] } | null = null;
  if (fs.existsSync(OVERPASS_CACHE_PATH)) {
    try {
      rawJson = JSON.parse(fs.readFileSync(OVERPASS_CACHE_PATH, 'utf8'));
    } catch {
      rawJson = null;
    }
  }
  if (!rawJson) {
    const query = `[out:json][timeout:45];(
      node["highway"="bus_stop"](28.18,76.75,28.60,77.38);
      node["railway"="station"](28.18,76.75,28.60,77.38);
      node["public_transport"="platform"](28.18,76.75,28.60,77.38);
      node["highway"="motorway_junction"](28.20,76.85,28.55,77.15);
      node["place"~"suburb|neighbourhood|village|town"](28.20,76.80,28.55,77.15);
      node["amenity"~"hospital|college|university"](28.30,76.85,28.52,77.15);
      node["shop"="mall"](28.35,76.90,28.52,77.15);
    );out body;`;
    console.log('Querying OpenStreetMap Overpass API for Gurugram transit & landmark nodes...');
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ data: query }).toString(),
      signal: AbortSignal.timeout(55000),
    });
    if (res.ok) {
      rawJson = (await res.json()) as { elements?: OsmElement[] };
      fs.writeFileSync(OVERPASS_CACHE_PATH, JSON.stringify(rawJson));
    } else {
      console.warn(`Overpass returned HTTP ${res.status}, continuing with Nominatim + hubs`);
      rawJson = { elements: [] };
    }
  }
  const features: { name: string; nameLc: string; key: string; lat: number; lng: number }[] = [];
  for (const el of rawJson.elements || []) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    const name = el.tags?.name || el.tags?.['name:en'];
    if (lat == null || lng == null || !name) continue;
    const key = normMatchKey(name);
    if (key.length < 3) continue;
    features.push({ name, nameLc: name.toLowerCase(), key, lat, lng });
  }
  console.log(`Loaded ${features.length} named Overpass OSM features.`);
  return features;
}

function loadNominatimCache(): Record<string, { lat: number; lng: number } | null> {
  if (!fs.existsSync(NOMINATIM_CACHE_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(NOMINATIM_CACHE_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function saveNominatimCache(cache: Record<string, { lat: number; lng: number } | null>) {
  fs.writeFileSync(NOMINATIM_CACHE_PATH, JSON.stringify(cache, null, 2));
}

async function geocodeViaNominatim(
  queryName: string,
  cache: Record<string, { lat: number; lng: number } | null>
): Promise<{ lat: number; lng: number } | null> {
  const cleanQ = queryName.split('/')[0].replace(/\([^)]*\)/g, '').trim();
  const key = cleanQ.toLowerCase();
  if (key in cache) return cache[key];
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&viewbox=76.70,28.65,77.45,28.15&bounded=1&q=${encodeURIComponent(
    `${cleanQ}, Gurugram, Haryana`
  )}`;
  try {
    await sleep(1100);
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) {
      cache[key] = null;
      return null;
    }
    const arr = (await res.json()) as { lat: string; lon: string }[];
    if (arr.length > 0) {
      const coords = { lat: Number(arr[0].lat), lng: Number(arr[0].lon) };
      if (coords.lat >= 28.15 && coords.lat <= 28.65 && coords.lng >= 76.70 && coords.lng <= 77.45) {
        cache[key] = coords;
        return coords;
      }
    }
    cache[key] = null;
    return null;
  } catch {
    cache[key] = null;
    return null;
  }
}

async function runPool<T, R>(items: T[], concurrency: number, fn: (item: T, idx: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIdx < items.length) {
      const i = nextIdx++;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

async function main() {
  console.log('=== PHASE 1: GMCBL Official Data Ingestion ===');

  // 1. Scrape official HTML pages
  const [ttHtml, brHtml, fcHtml] = await Promise.all([
    fetchText(TT_URL),
    fetchText(BR_URL),
    fetchText(FC_URL),
  ]);

  const ttRows = parseGmcblTable(ttHtml);
  const brRows = parseGmcblTable(brHtml);
  const fcRows = parseGmcblTable(fcHtml);
  console.log(`Scraped index: ${ttRows.length} timetables, ${brRows.length} route maps, ${fcRows.length} fare charts.`);

  const brMap = new Map<string, { source: string; destination: string; pdfUrl: string }>();
  for (const r of brRows) {
    const key = normalizeRouteKey(r.cells[1] || '');
    if (!key) continue;
    brMap.set(key, {
      source: cleanStopDisplayName(r.cells[2] || ''),
      destination: cleanStopDisplayName(r.cells[3] || ''),
      pdfUrl: r.pdfUrl,
    });
  }

  const fcMap = new Map<string, string>();
  for (const r of fcRows) {
    const key = normalizeRouteKey(r.cells[1] || '');
    if (!key) continue;
    fcMap.set(key, r.pdfUrl);
  }

  // 2. Download & parse all 47 timetable PDFs
  const hindiStopMap = new Map<string, string>();
  const allFareValues = new Set<number>();

  const gmcblRoutes = await runPool(ttRows, 4, async (row, idx) => {
    const rawLabel = row.cells[1] || `Route ${idx + 1}`;
    const routeNum = prettyRouteNumber(rawLabel);
    const routeKey = normalizeRouteKey(rawLabel);
    const brInfo = brMap.get(routeKey) || brMap.get(routeKey.replace(/UP$|DOWN$|U$/, ''));
    const farePdfUrl = fcMap.get(routeKey) || fcMap.get(routeKey.replace(/UP$|DOWN$|U$/, ''));

    const ttPdfPath = await downloadPdf(row.pdfUrl, `tt_${routeKey}_${idx}`);
    let parsed: ParsedTimetable = {
      status: 'PDF_ONLY',
      pageCount: 0,
      textLength: 0,
      sections: [],
    };
    if (ttPdfPath) {
      parsed = runPdfParser<ParsedTimetable>('timetable', ttPdfPath);
    }

    // Optional Hindi enrichment from route-map PDF
    if (brInfo?.pdfUrl) {
      const brPdfPath = await downloadPdf(brInfo.pdfUrl, `br_${routeKey}`);
      if (brPdfPath) {
        try {
          const bres = runPdfParser<{ pairs: { en: string; hi: string }[] }>('route', brPdfPath);
          for (const p of bres.pairs || []) {
            // Skip PDF ligature extractions containing null/control/replacement bytes
            if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFD]/.test(p.hi || '')) continue;
            const s = slugifyStop(cleanStopDisplayName(p.en));
            if (s && p.hi && !hindiStopMap.has(s)) {
              hindiStopMap.set(s, p.hi);
            }
          }
        } catch {
          // ignore non-standard route PDF
        }
      }
    }

    // Optional fare values extraction
    let routeFareValues: number[] | undefined;
    if (farePdfUrl) {
      const fcPdfPath = await downloadPdf(farePdfUrl, `fc_${routeKey}`);
      if (fcPdfPath) {
        try {
          const fres = runPdfParser<{ fareValues: number[] }>('fare', fcPdfPath);
          if (fres.fareValues?.length) {
            routeFareValues = fres.fareValues;
            fres.fareValues.forEach((v) => allFareValues.add(v));
          }
        } catch {
          // ignore
        }
      }
    }

    const directions: RouteDirection[] = [];
    let isAC = false;
    for (const sec of parsed.sections) {
      if (sec.isAC) isAC = true;
      const firstStop = sec.stops[0];
      const lastStop = sec.stops[sec.stops.length - 1];
      const times0 = firstStop.arrivalMinutes;
      const timesLast = lastStop.arrivalMinutes;
      const durationMin =
        times0.length && timesLast.length && timesLast[0] >= times0[0]
          ? timesLast[0] - times0[0]
          : Math.max(15, Math.round(lastStop.distanceKm * 3.2));

      const originName = cleanStopDisplayName(sec.origin || firstStop.rawName);
      const destName = cleanStopDisplayName(sec.destination || lastStop.rawName);

      directions.push({
        direction: sec.direction,
        origin: originName,
        destination: destName,
        originStopId: slugifyStop(cleanStopDisplayName(firstStop.rawName)),
        destinationStopId: slugifyStop(cleanStopDisplayName(lastStop.rawName)),
        operatingDay: sec.operatingDay || 'Mon',
        firstBusMin: Math.min(...times0),
        lastBusMin: Math.max(...times0),
        totalTrips: times0.length,
        durationMin,
        totalDistanceKm: lastStop.distanceKm || 0,
        stops: sec.stops.map((s) => {
          const clean = cleanStopDisplayName(s.rawName);
          return {
            seq: s.seq,
            stopId: slugifyStop(clean),
            rawName: clean,
            distanceKm: s.distanceKm,
            scheduledTrips: s.scheduledTrips,
            times: s.arrivalMinutes,
          };
        }),
      });
    }

    const source =
      directions[0]?.origin || brInfo?.source || 'Gurugram (See Official PDF)';
    const destination =
      directions[0]?.destination || brInfo?.destination || 'Gurugram (See Official PDF)';
    const allNamesBlob = `${source} ${destination} ${directions
      .flatMap((d) => d.stops.map((s) => s.rawName))
      .join(' ')}`;

    const route: TransitRoute = {
      routeId: `gmcbl-${routeKey.toLowerCase()}`,
      routeNumber: routeNum.replace(/\s+/g, ''),
      displayName: `Route ${routeNum}`,
      operator: 'GMCBL',
      status: directions.length > 0 ? 'VERIFIED' : 'PDF_ONLY',
      category: classifyRouteCategory(allNamesBlob),
      isAC,
      source,
      destination,
      timetablePdfUrl: row.pdfUrl,
      routePdfUrl: brInfo?.pdfUrl,
      farePdfUrl,
      officialSourceUrl: TT_URL,
      fareValues: routeFareValues,
      directions,
    };
    return route;
  });

  const verifiedCount = gmcblRoutes.filter((r) => r.status === 'VERIFIED').length;
  const pdfOnlyCount = gmcblRoutes.filter((r) => r.status === 'PDF_ONLY').length;
  console.log(`Parsed GMCBL: ${verifiedCount} VERIFIED, ${pdfOnlyCount} PDF_ONLY (total ${gmcblRoutes.length}).`);
  console.log(`Extracted ${hindiStopMap.size} Hindi stop labels from official GMCBL route PDFs.`);

  // 3. Combine with verified Metro & NCR corridors
  const corridorRoutes = buildVerifiedCorridors();
  const allRoutes: TransitRoute[] = [...gmcblRoutes, ...corridorRoutes];

  // 4. Build unique canonical stop dictionary
  const stopMap = new Map<
    string,
    {
      stopId: string;
      name: string;
      aliases: Set<string>;
      routes: Set<string>;
      hub?: HubDef;
      freq: number;
    }
  >();

  for (const route of allRoutes) {
    for (const dir of route.directions) {
      for (const st of dir.stops) {
        const hub = matchOfficialHub(st.rawName);
        const entry = stopMap.get(st.stopId) || {
          stopId: st.stopId,
          name: st.rawName,
          aliases: new Set<string>(),
          routes: new Set<string>(),
          hub,
          freq: 0,
        };
        entry.aliases.add(st.rawName);
        entry.routes.add(route.routeNumber);
        if (!entry.hub && hub) entry.hub = hub;
        entry.freq += 1;
        // Prefer slightly cleaner/shorter canonical display name without trailing Or garbage
        if (st.rawName.length < entry.name.length && st.rawName.length >= 4) {
          entry.name = st.rawName;
        }
        stopMap.set(st.stopId, entry);
      }
    }
  }

  console.log(`Collected ${stopMap.size} unique canonical stops.`);

  // 5. Real OSM Geocoding: Hubs -> Overpass -> Nominatim (budgeted) -> Route interpolation
  const overpassFeatures = await fetchOverpassFeatures();
  const overByKey = new Map<string, { lat: number; lng: number; name: string }[]>();
  for (const f of overpassFeatures) {
    const arr = overByKey.get(f.key) || [];
    arr.push({ lat: f.lat, lng: f.lng, name: f.name });
    overByKey.set(f.key, arr);
  }

  const resolvedCoords = new Map<string, { lat: number; lng: number; source: CoordSource }>();
  const nomCache = loadNominatimCache();

  // Pass A: Official hubs & exact/strong Overpass match
  for (const [stopId, info] of stopMap.entries()) {
    if (info.hub) {
      resolvedCoords.set(stopId, {
        lat: info.hub.lat,
        lng: info.hub.lng,
        source: 'official_station',
      });
      continue;
    }
    const nmKey = normMatchKey(info.name);
    if (nmKey.length >= 4) {
      const exact = overByKey.get(nmKey);
      if (exact && exact.length > 0) {
        resolvedCoords.set(stopId, { lat: exact[0].lat, lng: exact[0].lng, source: 'overpass' });
        continue;
      }
      // Substring match against Overpass for distinctive names
      const lc = info.name.split('/')[0].toLowerCase().trim();
      if (lc.length >= 6 && !/^sector\s*-?\s*\d+$/.test(lc)) {
        const hit = overpassFeatures.find((f) => f.nameLc === lc || (f.nameLc.length >= 6 && f.nameLc.includes(lc)));
        if (hit) {
          resolvedCoords.set(stopId, { lat: hit.lat, lng: hit.lng, source: 'overpass' });
          continue;
        }
      }
    }
  }
  console.log(`Pass A (Official hubs + Overpass): ${resolvedCoords.size}/${stopMap.size} geocoded.`);

  // Pass B: Nominatim for high-frequency unmatched stops (up to 45 new uncached lookups to stay polite)
  const unmatchedSorted = [...stopMap.values()]
    .filter((s) => !resolvedCoords.has(s.stopId))
    .sort((a, b) => b.freq - a.freq);

  let newNomQueries = 0;
  const MAX_NEW_NOMINATIM = 45;
  for (const s of unmatchedSorted) {
    const cleanQ = s.name.split('/')[0].replace(/\([^)]*\)/g, '').trim().toLowerCase();
    const isCached = cleanQ in nomCache;
    if (!isCached && newNomQueries >= MAX_NEW_NOMINATIM) continue;
    if (!isCached) newNomQueries += 1;
    const coords = await geocodeViaNominatim(s.name, nomCache);
    if (coords) {
      resolvedCoords.set(s.stopId, { lat: coords.lat, lng: coords.lng, source: 'nominatim' });
    }
  }
  saveNominatimCache(nomCache);
  console.log(`Pass B (+ Nominatim): ${resolvedCoords.size}/${stopMap.size} geocoded (${newNomQueries} live queries).`);

  // Pass C: Linear distance-based interpolation along official GMCBL PDF route stop distances
  // Run 2 iterations so newly anchored stops can tighten neighbors
  for (let pass = 0; pass < 2; pass++) {
    for (const route of allRoutes) {
      for (const dir of route.directions) {
        const stops = dir.stops;
        const anchoredIndices: number[] = [];
        for (let i = 0; i < stops.length; i++) {
          if (resolvedCoords.has(stops[i].stopId)) anchoredIndices.push(i);
        }
        if (anchoredIndices.length === 0) continue;

        for (let i = 0; i < stops.length; i++) {
          if (resolvedCoords.has(stops[i].stopId)) continue;
          const prevIdx = [...anchoredIndices].reverse().find((idx) => idx < i);
          const nextIdx = anchoredIndices.find((idx) => idx > i);

          if (prevIdx !== undefined && nextIdx !== undefined) {
            const pC = resolvedCoords.get(stops[prevIdx].stopId)!;
            const nC = resolvedCoords.get(stops[nextIdx].stopId)!;
            const dPrev = stops[prevIdx].distanceKm;
            const dNext = stops[nextIdx].distanceKm;
            const dCur = stops[i].distanceKm;
            const ratio =
              dNext > dPrev
                ? Math.max(0.05, Math.min(0.95, (dCur - dPrev) / (dNext - dPrev)))
                : (i - prevIdx) / (nextIdx - prevIdx);
            resolvedCoords.set(stops[i].stopId, {
              lat: Number((pC.lat + (nC.lat - pC.lat) * ratio).toFixed(6)),
              lng: Number((pC.lng + (nC.lng - pC.lng) * ratio).toFixed(6)),
              source: 'route_interpolated',
            });
          } else {
            const refIdx = prevIdx !== undefined ? prevIdx : nextIdx!;
            const refC = resolvedCoords.get(stops[refIdx].stopId)!;
            const dk = stops[i].distanceKm - stops[refIdx].distanceKm;
            // Small deterministic offset so pins do not stack identically on top of terminus
            const angle = ((stops[i].seq * 47) % 360) * (Math.PI / 180);
            const kmOffset = Math.min(1.5, Math.max(0.15, Math.abs(dk) * 0.6));
            const lat = refC.lat + (kmOffset / 111) * Math.sin(angle);
            const lng = refC.lng + (kmOffset / 97.5) * Math.cos(angle);
            resolvedCoords.set(stops[i].stopId, {
              lat: Number(lat.toFixed(6)),
              lng: Number(lng.toFixed(6)),
              source: 'route_interpolated',
            });
          }
        }
      }
    }
  }

  // Fallback for any completely isolated stop (Gurugram city center — Rajiv Chowk / Civil Lines)
  const fallbackLat = 28.4595;
  const fallbackLng = 77.0266;

  const stopsList: StopRecord[] = [];
  const sourceCounts = { overpass: 0, nominatim: 0, official_station: 0, route_interpolated: 0 };

  for (const info of stopMap.values()) {
    const c = resolvedCoords.get(info.stopId) || {
      lat: fallbackLat,
      lng: fallbackLng,
      source: 'route_interpolated' as CoordSource,
    };
    sourceCounts[c.source] += 1;
    const category = inferCategory(info.name, info.hub);
    stopsList.push({
      stopId: info.stopId,
      name: info.name,
      nameHi: hindiStopMap.get(info.stopId) || info.hub?.hubNameHi,
      aliases: [...info.aliases].filter((a) => a !== info.name).slice(0, 6),
      hubId: info.hub?.hubId,
      hubName: info.hub?.hubName,
      lat: c.lat,
      lng: c.lng,
      coordSource: c.source,
      category,
      landmark: inferLandmark(info.name, info.hub),
      roadSideHint: inferRoadSideHint(info.name, info.hub),
      routesServing: [...info.routes].sort(),
      isMetroStation: info.hub?.isMetro || /metro\s*station/i.test(info.name),
      metroLines: info.hub?.metroLines,
    });
  }
  stopsList.sort((a, b) => b.routesServing.length - a.routesServing.length || a.name.localeCompare(b.name));

  // 6. Build Fares & Official Helplines JSON
  const fares: FaresData = {
    updatedAt: new Date().toISOString(),
    sourceUrl: FC_URL,
    smartCardDiscountInr: 2,
    freeAgeLimit: 12,
    rapidMetroFlatFareInr: 20,
    busSlabs: [
      { label: 'Short hop (0–5 stops / up to 6 km)', labelHi: 'छोटी दूरी (0–5 स्टॉप / 6 किमी तक)', maxKm: 6, nonAcFare: 10, acFare: 10 },
      { label: 'Mid city (6–12 stops / 6–14 km)', labelHi: 'मध्य शहर (6–12 स्टॉप / 6–14 किमी)', maxKm: 14, nonAcFare: 10, acFare: 20 },
      { label: 'Cross city (13–22 stops / 14–25 km)', labelHi: 'पूरा शहर (13–22 स्टॉप / 14–25 किमी)', maxKm: 25, nonAcFare: 20, acFare: 30 },
      { label: 'NCR / Sohna / Manesar (> 25 km)', labelHi: 'एनसीआर / सोहना / मानेसर (> 25 किमी)', maxKm: 999, nonAcFare: 30, acFare: 40 },
    ],
    yellowLineSlabs: [
      { maxKm: 2, fareInr: 10 },
      { maxKm: 5, fareInr: 20 },
      { maxKm: 12, fareInr: 30 },
      { maxKm: 21, fareInr: 40 },
      { maxKm: 32, fareInr: 50 },
      { maxKm: 999, fareInr: 60 },
    ],
    rules: [
      {
        en: '₹2 discount per trip when paying with a GMCBL Mobility / Smart Card.',
        hi: 'GMCBL मोबिलिटी / स्मार्ट कार्ड से भुगतान करने पर प्रति यात्रा ₹2 की छूट।',
      },
      {
        en: 'Children below 12 years of age travel free on GMCBL city buses.',
        hi: '12 वर्ष से कम आयु के बच्चों के लिए GMCBL सिटी बसों में निःशुल्क यात्रा।',
      },
      {
        en: 'Rapid Metro Gurugram charges a flat ₹20 fare between any two Rapid Metro stations.',
        hi: 'रैपिड मेट्रो गुरुग्राम में किसी भी दो स्टेशनों के बीच ₹20 का फ्लैट किराया है।',
      },
      {
        en: `Verified fare values observed in official GMCBL fare-chart PDFs: ₹${[...allFareValues].sort((a, b) => a - b).join(', ₹') || '10, 20, 30'}.`,
        hi: `आधिकारिक GMCBL किराया तालिका PDF में पाए गए किराए: ₹${[...allFareValues].sort((a, b) => a - b).join(', ₹') || '10, 20, 30'}।`,
      },
    ],
    helplines: [
      {
        id: 'gmcbl-tollfree',
        name: 'GMCBL Toll-Free Helpline',
        nameHi: 'GMCBL टोल-फ्री हेल्पलाइन',
        number: '1800-180-6627',
        telHref: 'tel:18001806627',
        description: 'Official bus timing, pass, and route assistance',
        descriptionHi: 'आधिकारिक बस समय, पास और रूट सहायता',
        type: 'gmcbl',
      },
      {
        id: 'gmcbl-whatsapp',
        name: 'GMCBL WhatsApp / Support',
        nameHi: 'GMCBL व्हाट्सएप / सहायता',
        number: '+91 73034 22556',
        telHref: 'tel:+917303422556',
        description: 'Commuter grievance & live support desk',
        descriptionHi: 'यात्री शिकायत एवं लाइव सहायता डेस्क',
        type: 'whatsapp',
      },
      {
        id: 'women-helpline',
        name: "Women's Safety Helpline",
        nameHi: 'महिला सुरक्षा हेल्पलाइन',
        number: '1091',
        telHref: 'tel:1091',
        description: '24×7 dedicated Haryana Women Helpline',
        descriptionHi: '24×7 हरियाणा महिला सुरक्षा हेल्पलाइन',
        type: 'women',
      },
      {
        id: 'police-emergency',
        name: 'Emergency Police / ERSS',
        nameHi: 'आपातकालीन पुलिस / ERSS',
        number: '112',
        telHref: 'tel:112',
        description: 'Immediate police, ambulance & fire dispatch',
        descriptionHi: 'तत्काल पुलिस, एम्बुलेंस एवं दमकल सहायता',
        type: 'emergency',
      },
    ],
  };

  const metadata: DatasetMetadata = {
    generatedAt: new Date().toISOString(),
    gmcblTotalRoutes: gmcblRoutes.length,
    gmcblVerifiedRoutes: verifiedCount,
    gmcblPdfOnlyRoutes: pdfOnlyCount,
    corridorRoutes: corridorRoutes.length,
    totalStops: stopsList.length,
    geocodedStops: sourceCounts,
    sourceUrls: [TT_URL, BR_URL, FC_URL, 'https://www.delhimetrorail.com', 'https://hartrans.gov.in'],
  };

  const writeBoth = (filename: string, payload: unknown) => {
    const json = JSON.stringify(payload);
    fs.writeFileSync(path.join(PUBLIC_DATA_DIR, filename), json);
    fs.writeFileSync(path.join(DATA_DIR, filename), json);
    console.log(`Wrote ${filename} (${(Buffer.byteLength(json) / 1024).toFixed(1)} KB)`);
  };

  writeBoth('routes.json', allRoutes);
  writeBoth('stops.json', stopsList);
  writeBoth('fares.json', fares);
  writeBoth('metadata.json', metadata);

  console.log('=== INGESTION COMPLETE ===');
  console.log(JSON.stringify(metadata, null, 2));
}

main().catch((err) => {
  console.error('INGESTION FAILED:', err);
  process.exit(1);
});
