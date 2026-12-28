import React from 'react';
import { Home, Settings, Snowflake } from 'lucide-react';
import { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onChange: (tab: TabId) => void;
}

const NAV_ITEMS: Array<{ id: TabId; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'remotes', label: 'Remotes', Icon: Home },
  { id: 'ac', label: 'AC Auto', Icon: Snowflake },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChange }) => {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 z-40 w-full max-w-[480px] bg-[var(--bg-surface)] border-t border-[var(--border-glass)] pb-safe"
    >
      <div className="grid grid-cols-3 h-16 items-center px-4 gap-1">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          const activeText = id === 'ac' ? 'text-[#0B6BCB]' : 'text-[#FF6700]';
          const activeBg = id === 'ac' ? 'bg-[#0B6BCB]/10' : 'bg-[#FF6700]/10';
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[46px] flex flex-col items-center justify-center gap-1 rounded-2xl transition-colors active:scale-95 ${
                active
                  ? `${activeText} ${activeBg}`
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-[20px] h-[20px]" />
              <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap leading-none">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
