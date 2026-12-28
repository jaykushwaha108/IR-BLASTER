import React, { useState } from 'react';
import {
  ExternalLink,
  MoreVertical,
  Pencil,
  Plus,
  Power,
  Radio,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ApplianceType, RemoteDevice } from '../types';
import { APPLIANCE_CATALOG } from '../lib/presets';
import { ApplianceIcon } from './ApplianceIcon';

interface HomeViewProps {
  remotes: RemoteDevice[];
  rooms: string[];
  learnedKeys: Set<string>;
  connected: boolean;
  demoMode: boolean;
  syncing: boolean;
  deviceName?: string;
  onQuickAdd: (type: ApplianceType, room: string) => void;
  onOpenCustomBuilder: (room: string) => void;
  onOpenRemote: (remote: RemoteDevice) => void;
  onQuickPower: (remote: RemoteDevice) => void;
  onRenameRemote: (remote: RemoteDevice) => void;
  onDeleteRemote: (remote: RemoteDevice) => void;
  onOpenWifi: () => void;
  onSync: () => void;
  onOpenACAuto: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  remotes,
  rooms,
  learnedKeys,
  connected,
  demoMode,
  syncing,
  deviceName,
  onQuickAdd,
  onOpenCustomBuilder,
  onOpenRemote,
  onQuickPower,
  onRenameRemote,
  onDeleteRemote,
  onOpenWifi,
  onSync,
  onOpenACAuto,
}) => {
  const [selectedRoom, setSelectedRoom] = useState<string>('All');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const filterRooms = ['All', ...rooms];
  const activeDefaultRoom = selectedRoom === 'All' ? rooms[0] || 'Living Room' : selectedRoom;
  const visibleRemotes =
    selectedRoom === 'All' ? remotes : remotes.filter((r) => r.rm === selectedRoom);

  const handleQuickAddClick = (type: ApplianceType) => {
    if (type === 'custom') {
      onOpenCustomBuilder(activeDefaultRoom);
      return;
    }
    onQuickAdd(type, activeDefaultRoom);
  };

  return (
    <div className="px-4 pt-3 pb-24 space-y-5">
      {/* Room Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {filterRooms.map((room) => {
          const active = selectedRoom === room;
          return (
            <button
              key={room}
              type="button"
              onClick={() => setSelectedRoom(room)}
              className={`min-h-[38px] px-4 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors active:scale-95 ${
                active
                  ? 'bg-[#FF6700] text-white'
                  : 'glass-panel text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {room}
            </button>
          );
        })}
      </div>

      {/* Quick Add Appliance Bar */}
      <section aria-label="Quick add appliance">
        <div className="flex items-center justify-between mb-2.5 px-0.5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Add Appliance</h2>
          <span className="text-xs text-[var(--text-muted)]">{activeDefaultRoom}</span>
        </div>
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {APPLIANCE_CATALOG.map((item) => (
            <button
              key={item.type}
              type="button"
              onClick={() => handleQuickAddClick(item.type)}
              className="glass-key min-w-[74px] min-h-[72px] px-2.5 py-2.5 rounded-2xl flex flex-col items-center justify-center gap-1.5 shrink-0"
            >
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                  item.type === 'ac'
                    ? 'bg-[#0B6BCB]/15 text-[#0B6BCB]'
                    : item.type === 'custom'
                    ? 'bg-[#FF6700]/15 text-[#FF6700]'
                    : 'bg-[var(--bg-glass-subtle)] text-[var(--text-primary)]'
                }`}
              >
                <ApplianceIcon type={item.type} className="w-[18px] h-[18px]" />
              </span>
              <span className="text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap">
                {item.shortLabel}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Saved Remotes Grid */}
      <section aria-label="Your remotes">
        <div className="flex items-center justify-between mb-2.5 px-0.5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            {selectedRoom === 'All' ? 'All Remotes' : selectedRoom}
          </h2>
          {visibleRemotes.length > 0 && (
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              {visibleRemotes.length} {visibleRemotes.length === 1 ? 'device' : 'devices'}
            </span>
          )}
        </div>

        {visibleRemotes.length === 0 ? (
          <div className="glass-panel rounded-3xl p-8 text-center flex flex-col items-center">
            <div className="w-14 h-14 rounded-2xl bg-[#FF6700]/12 text-[#FF6700] flex items-center justify-center mb-4">
              <Radio className="w-7 h-7" />
            </div>
            <h3 className="text-base font-semibold text-[var(--text-primary)] mb-1.5">
              {remotes.length === 0 ? 'No remotes yet' : `Nothing in ${selectedRoom}`}
            </h3>
            <p className="text-sm text-[var(--text-secondary)] max-w-[260px] mb-5 leading-relaxed">
              Pick any appliance above to open its real remote layout and learn buttons.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => handleQuickAddClick('tv')}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-xl bg-[#FF6700] text-sm font-semibold text-white active:scale-[0.97] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add TV Remote
              </button>
              <button
                type="button"
                onClick={onOpenACAuto}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl bg-[#0B6BCB]/15 text-[#0B6BCB] text-sm font-semibold active:scale-[0.97] whitespace-nowrap"
              >
                AC Auto
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {visibleRemotes.map((remote) => {
              const mappedCount = remote.b.filter((btn) => learnedKeys.has(btn.k)).length;
              const powerBtn = remote.b.find((btn) => btn.r === 'pwr' || btn.c === 'pwr');
              const powerMapped = powerBtn ? learnedKeys.has(powerBtn.k) : false;
              const menuOpen = openMenuId === remote.id;

              return (
                <div
                  key={remote.id}
                  className="glass-panel rounded-2xl p-3.5 relative flex flex-col justify-between min-h-[142px]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenRemote(remote)}
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 active:scale-95 ${
                        remote.t === 'ac'
                          ? 'bg-[#0B6BCB]/15 text-[#0B6BCB]'
                          : 'bg-[#FF6700]/14 text-[#FF6700]'
                      }`}
                      aria-label={`Open ${remote.n}`}
                    >
                      <ApplianceIcon type={remote.t} className="w-5 h-5" />
                    </button>

                    <div className="flex items-center gap-0.5 -mr-1.5 -mt-1">
                      <button
                        type="button"
                        onClick={() => onQuickPower(remote)}
                        aria-label={`Power ${remote.n}`}
                        title={powerMapped ? 'Send Power IR' : 'Learn Power button'}
                        className={`min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center active:scale-95 ${
                          powerMapped
                            ? 'text-[#FF6700] bg-[#FF6700]/12'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        <Power className="w-[18px] h-[18px]" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setOpenMenuId(menuOpen ? null : remote.id)}
                        aria-label={`Options for ${remote.n}`}
                        className="min-h-[38px] min-w-[32px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenRemote(remote)}
                    className="text-left mt-3 w-full focus:outline-none"
                  >
                    <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {remote.n}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate tabular-nums">
                      {remote.rm} · {mappedCount}/{remote.b.length} ready
                    </div>
                    <div className="mt-2 h-1 w-full rounded-full bg-[var(--bg-glass-subtle)] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          remote.t === 'ac' ? 'bg-[#0B6BCB]' : 'bg-[#FF6700]'
                        }`}
                        style={{
                          width: `${remote.b.length > 0 ? Math.round((mappedCount / remote.b.length) * 100) : 0}%`,
                        }}
                      />
                    </div>
                  </button>

                  {menuOpen && (
                    <>
                      <button
                        type="button"
                        aria-label="Close menu"
                        className="fixed inset-0 z-20 cursor-default"
                        onClick={() => setOpenMenuId(null)}
                      />
                      <div className="absolute right-2 top-12 z-30 w-44 rounded-2xl bg-[var(--bg-surface-solid)] border border-[var(--border-strong)] shadow-xl overflow-hidden py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onOpenRemote(remote);
                          }}
                          className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-glass-subtle)]"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          Open Remote
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onRenameRemote(remote);
                          }}
                          className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-glass-subtle)]"
                        >
                          <Pencil className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          Edit Name &amp; Room
                        </button>
                        <div className="my-1 border-t border-[var(--border-glass)]" />
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onDeleteRemote(remote);
                          }}
                          className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-xs font-medium text-red-500 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete Remote
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Clean Bottom Connection Status Card (moved cleanly out of top header) */}
      <section aria-label="ESP8266 status">
        <div
          onClick={onOpenWifi}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onOpenWifi();
          }}
          className="glass-panel rounded-2xl p-3.5 flex items-center justify-between gap-3 active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                connected
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : demoMode
                  ? 'bg-amber-500/15 text-amber-500'
                  : 'bg-red-500/12 text-red-500'
              }`}
            >
              {connected || demoMode ? <Wifi className="w-[18px] h-[18px]" /> : <WifiOff className="w-[18px] h-[18px]" />}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                {connected ? 'Connected' : demoMode ? 'Demo Mode' : 'Disconnected'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {connected
                  ? `${deviceName || 'IR Blaster'} · Tap to manage WiFi`
                  : 'Tap to connect ESP8266 WiFi'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (connected) onSync();
              else onOpenWifi();
            }}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 active:scale-95 ${
              connected
                ? 'bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] text-[var(--text-primary)]'
                : 'bg-[#FF6700] text-white'
            }`}
          >
            {connected ? (
              <>
                <RefreshCw className={`w-3.5 h-3.5 text-[#FF6700] ${syncing ? 'animate-spin' : ''}`} />
                Sync
              </>
            ) : (
              'Connect'
            )}
          </button>
        </div>
      </section>
    </div>
  );
};
