import React, { useState } from 'react';
import { Check, Copy, ExternalLink, KeyRound, Pencil, Radio, RefreshCw, Send, Trash2, Wifi, WifiOff, X } from 'lucide-react';
import { isNativeAndroid } from '../lib/wifiPlugin';
import {
  BUTTON_COLOR_PRESETS,
  BUTTON_ICON_PRESETS,
  BUTTON_SHAPE_PRESETS,
  getCustomButtonStyle,
  getShapeClass,
  renderButtonIcon,
  resolveButtonHex,
} from '../lib/buttonStyle';
import { ButtonIconName, ButtonShape, RemoteButton, RemoteDevice } from '../types';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-3">
    <div className="glass-panel w-full max-w-[420px] rounded-3xl p-5 bg-[var(--bg-surface-solid)] space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="min-h-[40px] min-w-[40px] -mr-1.5 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

interface CustomRemoteModalProps {
  rooms: string[];
  defaultRoom: string;
  onCreate: (name: string, room: string, options: { dp: boolean; rk: boolean }) => void;
  onClose: () => void;
}

export const CustomRemoteModal: React.FC<CustomRemoteModalProps> = ({
  rooms,
  defaultRoom,
  onCreate,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [room, setRoom] = useState(defaultRoom || rooms[0] || 'Living Room');
  const [dp, setDp] = useState(false);
  const [rk, setRk] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim().slice(0, 32), room, { dp, rk });
  };

  return (
    <ModalShell title="Build Custom Remote" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Remote Name
          </span>
          <input
            type="text"
            maxLength={32}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., LED Strip, Amplifier"
            className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#FF6700]"
          />
        </label>

        <label className="block">
          <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Room
          </span>
          <select
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3 text-sm text-[var(--text-primary)]"
          >
            {rooms.map((rm) => (
              <option key={rm} value={rm} className="bg-[var(--bg-surface-solid)] text-[var(--text-primary)]">
                {rm}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">
            Optional Hardware Sections
          </span>
          <label className="flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dp}
              onChange={(e) => setDp(e.target.checked)}
              className="w-4 h-4 accent-[#FF6700]"
            />
            Include Circular D-Pad Wheel
          </label>
          <label className="flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rk}
              onChange={(e) => setRk(e.target.checked)}
              className="w-4 h-4 accent-[#FF6700]"
            />
            Include Twin Vol / Ch Rockers
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] text-sm font-semibold text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="min-h-[46px] rounded-xl bg-[#FF6700] text-sm font-semibold text-white disabled:opacity-40"
          >
            Create Remote
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

interface RenameRemoteModalProps {
  remote: RemoteDevice;
  rooms: string[];
  onSave: (remoteId: string, name: string, room: string) => void;
  onClose: () => void;
}

export const RenameRemoteModal: React.FC<RenameRemoteModalProps> = ({
  remote,
  rooms,
  onSave,
  onClose,
}) => {
  const [name, setName] = useState(remote.n);
  const [room, setRoom] = useState(remote.rm);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(remote.id, name.trim().slice(0, 32), room);
  };

  return (
    <ModalShell title="Edit Remote" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Device Name
          </span>
          <input
            type="text"
            maxLength={32}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#FF6700]"
          />
        </label>

        <label className="block">
          <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Room
          </span>
          <select
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3 text-sm text-[var(--text-primary)]"
          >
            {rooms.map((rm) => (
              <option key={rm} value={rm} className="bg-[var(--bg-surface-solid)] text-[var(--text-primary)]">
                {rm}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] text-sm font-semibold text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="min-h-[46px] rounded-xl bg-[#FF6700] text-sm font-semibold text-white disabled:opacity-40"
          >
            Save
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export interface ButtonStyleUpdates {
  label: string;
  color?: string;
  shape?: ButtonShape;
  icon?: ButtonIconName;
}

interface ButtonLabelModalProps {
  title: string;
  initialLabel: string;
  initialColor?: string;
  initialShape?: ButtonShape;
  initialIcon?: ButtonIconName;
  keyPreview: string;
  onSave: (updates: ButtonStyleUpdates) => void;
  onClose: () => void;
}

export const ButtonLabelModal: React.FC<ButtonLabelModalProps> = ({
  title,
  initialLabel,
  initialColor,
  initialShape,
  initialIcon,
  keyPreview,
  onSave,
  onClose,
}) => {
  const [label, setLabel] = useState(initialLabel);
  const [color, setColor] = useState<string | null>(() => resolveButtonHex(initialColor));
  const [shape, setShape] = useState<ButtonShape | undefined>(initialShape);
  const [icon, setIcon] = useState<ButtonIconName | undefined>(initialIcon);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    onSave({
      label: label.trim().slice(0, 24),
      color: color ?? undefined,
      shape,
      icon,
    });
  };

  const previewStyle = getCustomButtonStyle(color ?? undefined, true);
  const previewShape = getShapeClass(shape) || 'rounded-2xl';
  const isCircle = shape === 'circle';

  return (
    <ModalShell title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3.5 max-h-[75vh] overflow-y-auto pr-0.5">
        {/* Live Button Preview */}
        <div className="hw-well rounded-2xl py-4 flex items-center justify-center">
          <div
            style={previewStyle}
            className={`inline-flex items-center justify-center gap-1.5 font-semibold border transition-all ${
              color ? '' : 'hw-key'
            } ${previewShape} ${isCircle ? 'w-16 h-16 flex-col gap-0.5' : 'min-w-[116px] h-12 px-4'}`}
          >
            {icon && renderButtonIcon(icon, isCircle ? 'w-5 h-5' : 'w-4 h-4')}
            <span className={`${isCircle && icon ? 'text-[9px]' : 'text-xs'} truncate max-w-[110px]`}>
              {label.trim() || 'Button'}
            </span>
          </div>
        </div>

        {/* Name */}
        <label className="block">
          <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
            Button Name
          </span>
          <input
            type="text"
            maxLength={24}
            autoFocus
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g., Power, Netflix, Sleep"
            className="w-full min-h-[42px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#FF6700]"
          />
        </label>

        {/* Shape Picker */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">Shape</span>
          <div className="grid grid-cols-4 gap-2">
            {BUTTON_SHAPE_PRESETS.map((sp) => {
              const active = shape === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setShape(active ? undefined : sp.id)}
                  className={`min-h-[42px] px-1 rounded-xl border text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition active:scale-95 ${
                    active
                      ? 'border-[#FF6700] bg-[#FF6700]/14 text-[#FF6700]'
                      : 'border-[var(--border-glass)] bg-[var(--bg-glass-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  <span
                    className={`block border-2 border-current ${
                      sp.id === 'circle'
                        ? 'w-4 h-4 rounded-full'
                        : sp.id === 'pill'
                        ? 'w-6 h-3 rounded-full'
                        : sp.id === 'square'
                        ? 'w-4 h-3.5 rounded-[3px]'
                        : 'w-5 h-3.5 rounded-md'
                    }`}
                  />
                  <span>{sp.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Color Picker */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Color</span>
            <label className="text-[11px] font-semibold text-[#FF6700] cursor-pointer inline-flex items-center gap-1">
              Custom
              <input
                type="color"
                value={color || '#FF6700'}
                onChange={(e) => setColor(e.target.value.toUpperCase())}
                className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
              />
            </label>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {BUTTON_COLOR_PRESETS.map((cp) => {
              const active =
                (cp.hex === null && color === null) ||
                (cp.hex !== null && color?.toUpperCase() === cp.hex.toUpperCase());
              return (
                <button
                  key={cp.id}
                  type="button"
                  title={cp.label}
                  aria-label={cp.label}
                  onClick={() => setColor(cp.hex)}
                  className={`h-9 rounded-xl border flex items-center justify-center transition active:scale-95 ${
                    active
                      ? 'border-[#FF6700] ring-2 ring-[#FF6700]/40'
                      : 'border-[var(--border-glass)]'
                  }`}
                  style={{
                    background:
                      cp.hex ?? 'linear-gradient(135deg, #2D3340 50%, #E6EAF0 50%)',
                  }}
                >
                  {active && (
                    <Check
                      className={`w-3.5 h-3.5 ${
                        cp.hex === '#E2E8F0' || cp.hex === '#FBC02D'
                          ? 'text-slate-900'
                          : 'text-white'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Preset Icon Picker */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">
            Preset Symbol (Up, Down, Power, etc.)
          </span>
          <div className="grid grid-cols-6 gap-1.5">
            {BUTTON_ICON_PRESETS.map((ic) => {
              const active = (icon ?? '') === ic.id;
              return (
                <button
                  key={ic.id || 'auto'}
                  type="button"
                  title={ic.label}
                  aria-label={ic.label}
                  onClick={() => setIcon(ic.id ? ic.id : undefined)}
                  className={`h-10 rounded-xl border flex items-center justify-center transition active:scale-95 ${
                    active
                      ? 'border-[#FF6700] bg-[#FF6700]/16 text-[#FF6700]'
                      : 'border-[var(--border-glass)] bg-[var(--bg-glass-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {ic.id ? (
                    renderButtonIcon(ic.id, 'w-4 h-4')
                  ) : (
                    <span className="text-[10px] font-bold">Aa</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-[11px] font-mono text-[var(--text-muted)]">
          Chip Key: {keyPreview}
        </p>

        <div className="grid grid-cols-2 gap-3 pt-0.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] text-sm font-semibold text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!label.trim()}
            className="min-h-[44px] rounded-xl bg-[#FF6700] text-sm font-semibold text-white disabled:opacity-40"
          >
            Save
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

interface ButtonActionSheetProps {
  button: RemoteButton;
  learned: boolean;
  onTest: () => void;
  onRelearn: () => void;
  onRename: () => void;
  onClearCode: () => void;
  onClose: () => void;
}

export const ButtonActionSheet: React.FC<ButtonActionSheetProps> = ({
  button,
  learned,
  onTest,
  onRelearn,
  onRename,
  onClearCode,
  onClose,
}) => (
  <ModalShell title={button.l} onClose={onClose}>
    <p className="text-xs font-mono text-[var(--text-muted)] -mt-2">
      Key: {button.k} · {learned ? 'Learned on chip' : 'Unassigned'}
    </p>
    <div className="space-y-2">
      {learned && (
        <button
          type="button"
          onClick={onTest}
          className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-glass-subtle)] text-sm font-medium text-[var(--text-primary)] flex items-center gap-3 active:scale-[0.98]"
        >
          <Send className="w-4 h-4 text-[#FF6700]" />
          Test Signal
        </button>
      )}
      <button
        type="button"
        onClick={onRelearn}
        className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-glass-subtle)] text-sm font-medium text-[var(--text-primary)] flex items-center gap-3 active:scale-[0.98]"
      >
        <Radio className="w-4 h-4 text-[#FF6700]" />
        {learned ? 'Re-learn IR Code' : 'Learn IR Code'}
      </button>
      <button
        type="button"
        onClick={onRename}
        className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-glass-subtle)] text-sm font-medium text-[var(--text-primary)] flex items-center gap-3 active:scale-[0.98]"
      >
        <Pencil className="w-4 h-4 text-[var(--text-secondary)]" />
        Edit Button (Name, Color, Shape)
      </button>
      {learned && (
        <button
          type="button"
          onClick={onClearCode}
          className="w-full min-h-[48px] px-4 rounded-2xl bg-red-500/12 text-sm font-semibold text-red-500 flex items-center gap-3 active:scale-[0.98]"
        >
          <Trash2 className="w-4 h-4" />
          Clear / Delete Code
        </button>
      )}
    </div>
  </ModalShell>
);

interface AuthPasswordModalProps {
  onSubmit: (password: string) => void;
  onClose: () => void;
}

export const AuthPasswordModal: React.FC<AuthPasswordModalProps> = ({ onSubmit, onClose }) => {
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    onSubmit(password);
  };

  return (
    <ModalShell title="ESP8266 Password Required" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">
          <KeyRound className="w-4 h-4 text-[#FF6700] shrink-0 mt-0.5" />
          <p>
            This device returned 401 Unauthorized. Enter the web admin password for user{' '}
            <span className="font-mono text-[var(--text-primary)]">admin</span>.
          </p>
        </div>
        <input
          type="password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Admin password"
          className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#FF6700]"
        />
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] text-sm font-semibold text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!password}
            className="min-h-[46px] rounded-xl bg-[#FF6700] text-sm font-semibold text-white disabled:opacity-40"
          >
            Unlock
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

interface ConfirmModalProps {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
}) => (
  <ModalShell title={title} onClose={onClose}>
    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{description}</p>
    <div className="grid grid-cols-2 gap-3 pt-1">
      <button
        type="button"
        onClick={onClose}
        className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] text-sm font-semibold text-[var(--text-secondary)]"
      >
        Cancel
      </button>
      <button
        type="button"
        onClick={onConfirm}
        className="min-h-[46px] rounded-xl bg-red-500 text-sm font-semibold text-white active:scale-[0.98]"
      >
        {confirmLabel}
      </button>
    </div>
  </ModalShell>
);

interface WifiConnectModalProps {
  connected: boolean;
  demoMode: boolean;
  checking: boolean;
  deviceName?: string;
  onConnectEsp: (ssid: string, password: string) => Promise<void>;
  onOpenPhoneWifi: () => Promise<void>;
  onRecheck: () => Promise<void>;
  onClose: () => void;
}

const LS_ESP_SSID = 'mi_ir_esp_ssid';
const LS_ESP_PASS = 'mi_ir_esp_pass';

export const WifiConnectModal: React.FC<WifiConnectModalProps> = ({
  connected,
  demoMode,
  checking,
  deviceName,
  onConnectEsp,
  onOpenPhoneWifi,
  onRecheck,
  onClose,
}) => {
  const [ssid, setSsid] = useState<string>(() => {
    try {
      return localStorage.getItem(LS_ESP_SSID) || 'IR Blaster';
    } catch {
      return 'IR Blaster';
    }
  });
  const [password, setPassword] = useState<string>(() => {
    try {
      return localStorage.getItem(LS_ESP_PASS) || '88888888';
    } catch {
      return '88888888';
    }
  });
  const [connecting, setConnecting] = useState(false);
  const [copied, setCopied] = useState(false);
  const native = isNativeAndroid();

  const saveCreds = (nextSsid: string, nextPass: string) => {
    try {
      localStorage.setItem(LS_ESP_SSID, nextSsid);
      localStorage.setItem(LS_ESP_PASS, nextPass);
    } catch {
      // Ignore
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSsid = ssid.trim() || 'IR Blaster';
    saveCreds(cleanSsid, password);
    setConnecting(true);
    try {
      await onConnectEsp(cleanSsid, password);
    } finally {
      setConnecting(false);
    }
  };

  const handleCopyPassword = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore
    }
  };

  return (
    <ModalShell title="ESP8266 WiFi Connection" onClose={onClose}>
      {/* Live Status Pill */}
      <div
        className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border ${
          connected
            ? 'bg-emerald-500/12 border-emerald-500/30'
            : demoMode
            ? 'bg-amber-500/12 border-amber-500/30'
            : 'bg-red-500/12 border-red-500/30'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              connected
                ? 'bg-emerald-500/20 text-emerald-500'
                : demoMode
                ? 'bg-amber-500/20 text-amber-500'
                : 'bg-red-500/20 text-red-500'
            }`}
          >
            {connected ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              {connected ? 'Connected' : demoMode ? 'Demo Mode Active' : 'Disconnected'}
            </div>
            <div className="text-xs text-[var(--text-muted)] truncate">
              {connected
                ? `${deviceName || ssid} · 192.168.4.1`
                : 'ESP8266 hotspot not reachable'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void onRecheck()}
          disabled={checking || connecting}
          className="min-h-[36px] px-3 rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 shrink-0 active:scale-95 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
          Check
        </button>
      </div>

      <form onSubmit={(e) => void handleConnect(e)} className="space-y-3">
        <label className="block">
          <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
            ESP WiFi Name (SSID)
          </span>
          <input
            type="text"
            maxLength={32}
            value={ssid}
            onChange={(e) => setSsid(e.target.value)}
            placeholder="IR Blaster"
            className="w-full min-h-[42px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#FF6700]"
          />
        </label>

        <div className="block">
          <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
            WiFi Password
          </span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={63}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="88888888"
              className="flex-1 min-h-[42px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3.5 text-sm font-mono text-[var(--text-primary)] focus:outline-none focus:border-[#FF6700]"
            />
            <button
              type="button"
              onClick={() => void handleCopyPassword()}
              aria-label="Copy WiFi password"
              className="min-h-[42px] min-w-[42px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] flex items-center justify-center text-[var(--text-secondary)] active:scale-95"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={connecting}
          className="w-full min-h-[48px] rounded-2xl bg-[#FF6700] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20 active:scale-[0.98] disabled:opacity-50"
        >
          <Wifi className={`w-4 h-4 ${connecting ? 'animate-pulse' : ''}`} />
          {connecting
            ? 'Connecting to ESP WiFi...'
            : native
            ? 'Connect to ESP WiFi'
            : 'Connect / Check ESP'}
        </button>
      </form>

      {native && (
        <button
          type="button"
          onClick={() => void onOpenPhoneWifi()}
          className="w-full min-h-[44px] rounded-2xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-2 active:scale-[0.98]"
        >
          <ExternalLink className="w-3.5 h-3.5 text-[#FF6700]" />
          Open Phone WiFi Settings
        </button>
      )}
    </ModalShell>
  );
};
