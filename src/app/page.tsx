import fs from 'node:fs';
import path from 'node:path';
import type { FaresData, StopRecord, TransitRoute } from '../../lib/types';
import { GurugamanApp } from '@/components/GurugamanApp';

export default function HomePage() {
  const dataDir = path.join(process.cwd(), 'public', 'data');
  const routes = JSON.parse(fs.readFileSync(path.join(dataDir, 'routes.json'), 'utf8')) as TransitRoute[];
  const stops = JSON.parse(fs.readFileSync(path.join(dataDir, 'stops.json'), 'utf8')) as StopRecord[];
  const fares = JSON.parse(fs.readFileSync(path.join(dataDir, 'fares.json'), 'utf8')) as FaresData;

  return <GurugamanApp initialRoutes={routes} initialStops={stops} initialFares={fares} />;
}
