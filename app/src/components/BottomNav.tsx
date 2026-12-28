import React from 'react';
import { Home, PlaySquare, Settings, Snowflake } from 'lucide-react';
import { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onChange: (tab: TabId) => void;
}

const NAV_ITEMS: Array<{ id: TabId; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'remotes', label: 'Remotes', Icon: Home },
  { id: 'ac', label: 'AC Auto', Icon: Snowflake },
  { id: 'scenes', label: 'Scenes', Icon: PlaySquare },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChange }) => {
  return (
    <nav
      aria-label="Primary navigation"
      className="glass-panel fixed bottom-0 left-1/2 -translate-x-1/2 z-40 w-full max-w-[480px] border-b-0 border-x-0 pb-safe"
    >
      <div className="grid grid-cols-4 h-16 items-center px-2">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          const activeColor = id === 'ac' ? 'text-[#0B6BCB]' : 'text-[#FF6700]';
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors active:scale-95 ${
                active ? activeColor : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-[21px] h-[21px]" />
              <span className="text-[11px] font-medium tracking-tight whitespace-nowrap leading-none">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
