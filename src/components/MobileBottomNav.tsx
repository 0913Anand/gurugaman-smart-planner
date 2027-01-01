'use client';

import { Route as RouteIcon, Bus, Map as MapIcon } from 'lucide-react';
import type { ActiveTab } from './HeaderNav';
import type { Translations } from '../../lib/i18n';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  gmcblRouteCount: number;
  t: Translations;
}

export function MobileBottomNav({ activeTab, onSelectTab, gmcblRouteCount, t }: MobileBottomNavProps) {
  const itemClass = (active: boolean) =>
    active
      ? 'flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl bg-light-primary text-white dark:bg-dark-primary dark:text-dark-on-primary font-semibold shadow-sm transition-all'
      : 'flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-all';

  return (
    <nav
      aria-label="Mobile bottom navigation"
      style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      className="glass-bar lg:hidden fixed bottom-3 inset-x-3 z-40 max-w-md mx-auto rounded-[26px] px-2 py-1.5"
    >
      <div className="grid grid-cols-3 gap-1.5 items-center">
        <button
          type="button"
          onClick={() => onSelectTab('planner')}
          aria-current={activeTab === 'planner' ? 'page' : undefined}
          className={itemClass(activeTab === 'planner')}
        >
          <RouteIcon className="w-4 h-4" aria-hidden="true" />
          <span className="text-[11px] leading-none">{t.tabPlanner}</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('routes')}
          aria-current={activeTab === 'routes' ? 'page' : undefined}
          className={itemClass(activeTab === 'routes')}
        >
          <Bus className="w-4 h-4" aria-hidden="true" />
          <span className="text-[11px] leading-none tabular-nums">
            {t.tabRoutes} ({gmcblRouteCount})
          </span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('map')}
          aria-current={activeTab === 'map' ? 'page' : undefined}
          className={itemClass(activeTab === 'map')}
        >
          <MapIcon className="w-4 h-4" aria-hidden="true" />
          <span className="text-[11px] leading-none">{t.tabMap}</span>
        </button>
      </div>
    </nav>
  );
}
