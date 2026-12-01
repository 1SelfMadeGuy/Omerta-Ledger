import React from 'react';
import {
  ChevronRight,
  EyeOff,
  Globe,
  MapPin,
  Route,
  Users,
} from 'lucide-react';
import type {NavTab} from '../types/game';

interface BottomThumbNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onAdvanceDay: () => void;
  onAdvanceWeek: () => void;
  onAdvanceMonth: () => void;
  hasPendingEvent: boolean;
}

const NAV_ITEMS: {id: NavTab; label: string; icon: React.ComponentType<{className?: string}>}[] = [
  {id: 'map', label: 'Map', icon: MapPin},
  {id: 'family', label: 'Family', icon: Users},
  {id: 'routes', label: 'Routes', icon: Route},
  {id: 'intrigue', label: 'Intrigue', icon: EyeOff},
  {id: 'world', label: 'World', icon: Globe},
];

export const BottomThumbNav: React.FC<BottomThumbNavProps> = ({
  activeTab,
  onSelectTab,
  onAdvanceDay,
  onAdvanceWeek,
  onAdvanceMonth,
  hasPendingEvent,
}) => {
  return (
    <nav
      aria-label="Primary Syndicate Navigation"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#1C1917]/18 bg-[#FAF5E8]/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex h-[56px] max-w-7xl items-center justify-between gap-1.5 px-2 lg:px-6">
        <div className="grid flex-1 grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg px-0.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'text-[#8B1E1E]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                <span className="mt-0.5 text-[10px] font-semibold tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {hasPendingEvent ? (
          <button
            type="button"
            disabled
            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg bg-[#8B1E1E] px-3 py-2 text-xs font-semibold text-[#FAF5E8] opacity-55 whitespace-nowrap shrink-0"
          >
            <span>Resolve Event</span>
          </button>
        ) : (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onAdvanceDay}
              title="Advance 1 day and refresh Boss operations"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#1C1917]/25 bg-[#F2EAD7] px-2.5 py-2 text-[11px] font-semibold text-[#1C1917] transition-colors hover:bg-[#E6DAC0] whitespace-nowrap sm:px-3 sm:text-xs"
            >
              <span className="md:hidden">Day</span>
              <span className="hidden md:inline">Next Day</span>
            </button>
            <button
              type="button"
              onClick={onAdvanceWeek}
              title="Advance 7 days"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-2.5 py-2 text-[11px] font-semibold text-[#1C1917] transition-colors hover:bg-[#E6DAC0] whitespace-nowrap sm:px-3 sm:text-xs"
            >
              <span className="md:hidden">Wk</span>
              <span className="hidden md:inline">Next Week</span>
            </button>
            <button
              type="button"
              onClick={onAdvanceMonth}
              title="Advance to next month"
              className="inline-flex min-h-[44px] items-center justify-center gap-0.5 rounded-lg bg-[#8B1E1E] px-2.5 py-2 text-[11px] font-semibold text-[#FAF5E8] shadow-sm transition-colors hover:bg-[#701616] whitespace-nowrap sm:px-3.5 sm:text-xs"
            >
              <span className="md:hidden">Mo</span>
              <span className="hidden md:inline">Next Month</span>
              <ChevronRight className="h-3.5 w-3.5 hidden sm:inline" />
            </button>
          </div>
        )}
      </div>
    </nav>
  );
};
