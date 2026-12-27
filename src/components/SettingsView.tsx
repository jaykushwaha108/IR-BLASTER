import React, { useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  Copy,
  Download,
  Lock,
  Moon,
  RefreshCw,
  Sun,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  ACState,
  ESPStatus,
  LAYOUT_MAX_BYTES,
  LayoutData,
  ThemeMode,
} from '../types';
import { getLayoutByteSize, sanitizeLayout } from '../lib/presets';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  demoMode: boolean;
  connected: boolean;
  checking: boolean;
  syncing: boolean;
  status: ESPStatus | null;
  theme: ThemeMode;
  layout: LayoutData;
  acState: ACState;
  learnedCount: number;
  onToggleDemoMode: (enabled: boolean) => void;
  onToggleTheme: () => void;
  onReconnect: () => void;
  onPullSync: () => void;
  onPushSync: () => void;
  onImportBackup: (layout: LayoutData, acState?: ACState) => Promise<boolean>;
  onNotify: (msg: string, kind: 'info' | 'success' | 'error') => void;
}

const FIXED_SSID = 'IR Blaster';
const FIXED_PASSWORD = '88888888';

function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  demoMode,
  connected,
  checking,
  syncing,
  status,
  theme,
  layout,
  acState,
  learnedCount,
  onToggleDemoMode,
  onToggleTheme,
  onReconnect,
  onPullSync,
  onPushSync,
  onImportBackup,
  onNotify,
}) => {
  const [copiedField, setCopiedField] = useState<'ssid' | 'pass' | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const bytesUsed = getLayoutByteSize(layout);
  const bytesLeft = Math.max(0, LAYOUT_MAX_BYTES - bytesUsed);
  const pct = Math.min(100, Math.round((bytesUsed / LAYOUT_MAX_BYTES) * 100));
  const meterColor =
    bytesUsed > LAYOUT_MAX_BYTES * 0.9
      ? 'bg-red-500'
      : bytesUsed > LAYOUT_MAX_BYTES * 0.72
      ? 'bg-amber-500'
      : 'bg-[#FF6700]';

  const copyValue = async (value: string, field: 'ssid' | 'pass') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      onNotify(field === 'ssid' ? 'WiFi name copied' : 'Password copied', 'success');
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      onNotify(`Copy manually: ${value}`, 'info');
    }
  };

  const handleExport = () => {
    const bundle = {
      app: 'mi-ir-remote',
      exportedAt: new Date().toISOString(),
      layout,
      acState,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mi-ir-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Backup exported', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { layout?: unknown; acState?: ACState };
      const rawLayout =
        parsed && typeof parsed === 'object' && 'layout' in parsed ? parsed.layout : parsed;
      const valid = sanitizeLayout(rawLayout);
      if (!valid) {
        onNotify(`Invalid backup or layout exceeds ${LAYOUT_MAX_BYTES} bytes`, 'error');
        return;
      }
      await onImportBackup(valid, parsed.acState);
    } catch {
      onNotify('Could not read JSON backup file', 'error');
    }
  };

  return (
    <div className="px-4 pt-3 pb-24 space-y-4">
      {/* Connection Status Card */}
      <section className="glass-panel rounded-3xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                demoMode
                  ? 'bg-amber-500/15 text-amber-500'
                  : connected
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-red-500/15 text-red-500'
              }`}
            >
              {connected || demoMode ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                {demoMode ? 'Demo Mode' : connected ? 'Connected' : 'Not Connected'}
              </div>
              <div className="text-xs text-[var(--text-muted)] truncate">
                {demoMode
                  ? 'Simulating IR Blaster locally'
                  : connected
                  ? status
                    ? `${status.name} · v${status.version}`
                    : 'IR BLASTER ready'
                  : `Join "${FIXED_SSID}" WiFi to connect`}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onReconnect}
            disabled={checking || syncing}
            aria-label="Check connection"
            className="min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 shrink-0 active:scale-95 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            Check
          </button>
        </div>

        {status && (
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--border-glass)] text-center">
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">Free RAM</div>
              <div className="text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                {(status.heap / 1024).toFixed(1)} KB
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">Phones</div>
              <div className="text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                {status.clients}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">Uptime</div>
              <div className="text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                {formatUptime(status.uptime)}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Fixed Read-Only WiFi Credentials */}
      <section className="glass-panel rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#FF6700]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Device WiFi</h2>
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">Fixed</span>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3.5 py-3">
            <div className="min-w-0">
              <div className="text-[11px] text-[var(--text-muted)]">WiFi Name (SSID)</div>
              <div className="text-sm font-semibold tracking-wide text-[var(--text-primary)] select-all">
                {FIXED_SSID}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void copyValue(FIXED_SSID, 'ssid')}
              aria-label="Copy WiFi name"
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-95"
            >
              {copiedField === 'ssid' ? (
                <Check className="w-4 h-4 text-emerald-500" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3.5 py-3">
            <div className="min-w-0">
              <div className="text-[11px] text-[var(--text-muted)]">Password</div>
              <div className="text-sm font-semibold font-mono tracking-wider text-[var(--text-primary)] select-all">
                {FIXED_PASSWORD}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void copyValue(FIXED_PASSWORD, 'pass')}
              aria-label="Copy WiFi password"
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-95"
            >
              {copiedField === 'pass' ? (
                <Check className="w-4 h-4 text-emerald-500" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Multi-Phone Sync via ESP8266 */}
      <section className="glass-panel rounded-3xl p-4 space-y-3.5">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Sync Across Phones</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
            Use Pull on a new phone connected to <span className="font-medium text-[var(--text-secondary)]">{FIXED_SSID}</span> to copy your saved remotes and learned keys.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={syncing}
            onClick={onPullSync}
            className="min-h-[48px] rounded-2xl bg-[#FF6700] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.97] disabled:opacity-50"
          >
            <ArrowDownToLine className={`w-4 h-4 ${syncing ? 'animate-bounce' : ''}`} />
            {syncing ? 'Syncing...' : 'Pull from ESP'}
          </button>

          <button
            type="button"
            disabled={syncing}
            onClick={onPushSync}
            className="min-h-[48px] rounded-2xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.97] disabled:opacity-50"
          >
            <ArrowUpFromLine className="w-4 h-4 text-[#FF6700]" />
            Push to ESP
          </button>
        </div>

        {/* ESP Flash Storage Meter */}
        <div className="pt-2.5 border-t border-[var(--border-glass)] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)] font-medium">ESP Memory Used</span>
            <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
              {bytesUsed} / {LAYOUT_MAX_BYTES} B
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[var(--bg-glass-subtle)] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-200 ${meterColor}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
            <span>{layout.remotes.length} remotes · {learnedCount} codes · {layout.scenes.length} scenes</span>
            <span>{bytesLeft} B free</span>
          </div>
        </div>
      </section>

      {/* Theme & App Preferences */}
      <section className="glass-panel rounded-3xl p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[var(--bg-glass-subtle)] flex items-center justify-center text-[var(--text-primary)]">
              {theme === 'dark' ? (
                <Moon className="w-[18px] h-[18px]" />
              ) : (
                <Sun className="w-[18px] h-[18px] text-[#FF6700]" />
              )}
            </div>
            <div>
              <div className="text-sm font-medium text-[var(--text-primary)]">
                {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
              </div>
              <div className="text-xs text-[var(--text-muted)]">App appearance</div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={theme === 'light'}
            aria-label="Toggle light mode"
            onClick={onToggleTheme}
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
              theme === 'light' ? 'bg-[#FF6700]' : 'bg-[var(--border-strong)]'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform duration-150 ${
                theme === 'light' ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-[var(--border-glass)]">
          <div>
            <div className="text-sm font-medium text-[var(--text-primary)]">Demo Mode</div>
            <div className="text-xs text-[var(--text-muted)]">Test without hardware</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={demoMode}
            onClick={() => onToggleDemoMode(!demoMode)}
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
              demoMode ? 'bg-[#FF6700]' : 'bg-[var(--border-strong)]'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform duration-150 ${
                demoMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-glass)]">
          <div>
            <div className="text-sm font-medium text-[var(--text-primary)]">Install App</div>
            <div className="text-xs text-[var(--text-muted)]">Works offline on phone</div>
          </div>
          <PWAInstallButton />
        </div>
      </section>

      {/* JSON Backup Export / Import */}
      <section className="glass-panel rounded-3xl p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Backup &amp; Restore</h2>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-2 active:scale-95"
          >
            <Download className="w-4 h-4" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-2 active:scale-95"
          >
            <Upload className="w-4 h-4" />
            Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              void handleImportFile(e);
            }}
            className="hidden"
          />
        </div>
      </section>
    </div>
  );
};
