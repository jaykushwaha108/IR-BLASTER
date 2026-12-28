import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpDown,
  Droplets,
  Fan,
  Flame,
  Leaf,
  Lightbulb,
  Minus,
  Moon,
  Plus,
  Power,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  Zap,
  RefreshCw,
} from 'lucide-react';
import { ACFanSpeed, ACMode, ACState, ACSwingH, ACSwingV } from '../types';

interface ACViewProps {
  acState: ACState;
  vendors: string[];
  loadingVendors: boolean;
  onUpdate: (patch: Partial<ACState>) => void;
  onSendPower: (power: boolean) => void;
  onReloadVendors: () => void;
}

const MODES: Array<{ id: ACMode; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'Cool', label: 'Cool', Icon: Snowflake },
  { id: 'Heat', label: 'Heat', Icon: Flame },
  { id: 'Dry', label: 'Dry', Icon: Droplets },
  { id: 'Fan', label: 'Fan', Icon: Fan },
  { id: 'Auto', label: 'Auto', Icon: Wind },
];

const FAN_SPEEDS: ACFanSpeed[] = ['Auto', 'Min', 'Low', 'Med', 'High', 'Max'];
const SWING_V_OPTIONS: ACSwingV[] = ['Off', 'Auto', 'Highest', 'High', 'Middle', 'Low', 'Lowest'];
const SWING_H_OPTIONS: ACSwingH[] = ['Off', 'Auto', 'LeftMax', 'Left', 'Middle', 'Right', 'RightMax'];

const MIN_TEMP = 16;
const MAX_TEMP = 32;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const ACView: React.FC<ACViewProps> = ({
  acState,
  vendors,
  loadingVendors,
  onUpdate,
  onSendPower,
  onReloadVendors,
}) => {
  const clampedTemp = Math.min(MAX_TEMP, Math.max(MIN_TEMP, acState.Temp));
  const [draftTemp, setDraftTemp] = useState<number>(clampedTemp);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!dragging) {
      setDraftTemp(clampedTemp);
    }
  }, [clampedTemp, dragging]);

  const displayTemp = dragging ? draftTemp : clampedTemp;
  const ratio = (displayTemp - MIN_TEMP) / (MAX_TEMP - MIN_TEMP);
  const startAngle = -125;
  const endAngle = 125;
  const valueAngle = startAngle + ratio * (endAngle - startAngle);

  const trackPath = describeArc(120, 118, 92, startAngle, endAngle);
  const activePath = ratio > 0.001 ? describeArc(120, 118, 92, startAngle, valueAngle) : '';
  const knobPos = polarToCartesian(120, 118, 92, valueAngle);

  const dialColor = !acState.Power
    ? 'var(--text-muted)'
    : acState.Mode === 'Heat'
    ? '#FF6700'
    : '#0B6BCB';

  const stepTemp = (delta: number) => {
    const next = Math.min(MAX_TEMP, Math.max(MIN_TEMP, clampedTemp + delta));
    if (next !== clampedTemp) {
      setDraftTemp(next);
      onUpdate({ Temp: next, Power: true });
    }
  };

  const commitSliderTemp = () => {
    if (!dragging) return;
    setDragging(false);
    if (draftTemp !== clampedTemp) {
      onUpdate({ Temp: draftTemp, Power: true });
    }
  };

  const toggles: Array<{
    key: 'Turbo' | 'Quiet' | 'Econo' | 'Light' | 'Beep' | 'Filter' | 'Clean';
    label: string;
    Icon: React.FC<{ className?: string }>;
  }> = [
    { key: 'Turbo', label: 'Turbo', Icon: Zap },
    { key: 'Quiet', label: 'Quiet', Icon: VolumeX },
    { key: 'Econo', label: 'Eco', Icon: Leaf },
    { key: 'Light', label: 'Light', Icon: Lightbulb },
    { key: 'Beep', label: 'Beep', Icon: Volume2 },
    { key: 'Filter', label: 'Filter', Icon: ShieldCheck },
    { key: 'Clean', label: 'Clean', Icon: Sparkles },
  ];

  return (
    <div className="px-4 pt-3 pb-24 space-y-4">
      {/* Brand & Model Card */}
      <section className="glass-panel rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Brand &amp; Model</h2>
          <button
            type="button"
            onClick={onReloadVendors}
            disabled={loadingVendors}
            className="min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium text-[#0B6BCB] hover:bg-[#0B6BCB]/10 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingVendors ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <label className="col-span-2 block">
            <span className="block text-[11px] text-[var(--text-muted)] mb-1">AC Brand</span>
            <select
              value={acState.Vendor}
              onChange={(e) => onUpdate({ Vendor: e.target.value })}
              className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3 text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:border-[#0B6BCB]"
            >
              {vendors.map((v) => (
                <option key={v} value={v} className="bg-[var(--bg-surface-solid)] text-[var(--text-primary)]">
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-[11px] text-[var(--text-muted)] mb-1">Model</span>
            <input
              type="number"
              min={-1}
              max={99}
              value={acState.Model}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                onUpdate({ Model: Number.isNaN(val) ? -1 : Math.min(99, Math.max(-1, val)) });
              }}
              className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3 text-sm font-medium tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[#0B6BCB]"
              title="-1 uses default model"
            />
          </label>
        </div>
      </section>

      {/* Large Curved LCD Temperature Dial */}
      <section className="glass-panel rounded-3xl p-5 flex flex-col items-center">
        <div className="w-full flex items-center justify-between text-xs text-[var(--text-muted)] mb-1">
          <span className="font-medium text-[var(--text-secondary)]">
            {acState.Power ? `${acState.Mode} · Fan ${acState.FanSpeed}` : 'Standby'}
          </span>
          <button
            type="button"
            onClick={() => onUpdate({ Celsius: !acState.Celsius })}
            className="px-2 py-1 rounded-lg bg-[var(--bg-glass-subtle)] text-[11px] font-semibold text-[var(--text-secondary)] tabular-nums"
          >
            {acState.Celsius ? '°C' : '°F'}
          </button>
        </div>

        <div className="relative w-[240px] h-[196px] flex items-center justify-center select-none">
          <svg viewBox="0 0 240 206" className="w-full h-full overflow-visible" aria-hidden="true">
            <path
              d={trackPath}
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            {activePath && (
              <path
                d={activePath}
                fill="none"
                stroke={dialColor}
                strokeWidth="12"
                strokeLinecap="round"
              />
            )}
            <circle
              cx={knobPos.x}
              cy={knobPos.y}
              r="9"
              fill="#FFFFFF"
              stroke={dialColor}
              strokeWidth="4"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center pt-5">
            <div className="text-[54px] font-semibold leading-none tracking-tight tabular-nums text-[var(--text-primary)]">
              {acState.Celsius ? displayTemp : Math.round((displayTemp * 9) / 5 + 32)}
              <span className="text-2xl font-normal text-[var(--text-muted)] align-top ml-0.5">
                °
              </span>
            </div>
            <div className="mt-2 text-xs text-[var(--text-muted)] tabular-nums">
              {MIN_TEMP}°C — {MAX_TEMP}°C
            </div>
          </div>
        </div>

        {/* Temp +/- Controls */}
        <div className="w-full grid grid-cols-3 gap-3 items-center mt-1">
          <button
            type="button"
            onClick={() => stepTemp(-1)}
            disabled={clampedTemp <= MIN_TEMP}
            aria-label="Decrease temperature"
            className="glass-key min-h-[52px] rounded-2xl flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35"
          >
            <Minus className="w-5 h-5" />
          </button>

          <div className="flex flex-col items-center">
            <input
              type="range"
              min={MIN_TEMP}
              max={MAX_TEMP}
              value={displayTemp}
              onPointerDown={() => setDragging(true)}
              onChange={(e) => {
                setDragging(true);
                setDraftTemp(Number(e.target.value));
              }}
              onPointerUp={commitSliderTemp}
              onTouchEnd={commitSliderTemp}
              onKeyUp={commitSliderTemp}
              aria-label="Temperature slider"
              className="w-full accent-[#0B6BCB] cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => stepTemp(1)}
            disabled={clampedTemp >= MAX_TEMP}
            aria-label="Increase temperature"
            className="glass-key min-h-[52px] rounded-2xl flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        {/* Dedicated ON / OFF Buttons */}
        <div className="w-full grid grid-cols-2 gap-3 mt-4">
          <button
            type="button"
            onClick={() => onSendPower(true)}
            className={`min-h-[48px] rounded-2xl inline-flex items-center justify-center gap-2 text-sm font-semibold transition-colors active:scale-[0.97] ${
              acState.Power
                ? 'bg-[#0B6BCB] text-white'
                : 'bg-[#0B6BCB]/15 text-[#0B6BCB] border border-[#0B6BCB]/30'
            }`}
          >
            <Power className="w-4 h-4" />
            ON
          </button>

          <button
            type="button"
            onClick={() => onSendPower(false)}
            className={`min-h-[48px] rounded-2xl inline-flex items-center justify-center gap-2 text-sm font-semibold transition-colors active:scale-[0.97] ${
              !acState.Power
                ? 'bg-[#FF6700] text-white'
                : 'glass-key text-[var(--text-primary)]'
            }`}
          >
            <Power className="w-4 h-4" />
            OFF
          </button>
        </div>
      </section>

      {/* Mode Selector */}
      <section className="glass-panel rounded-3xl p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Mode</h2>
        <div className="grid grid-cols-5 gap-2">
          {MODES.map(({ id, label, Icon }) => {
            const active = acState.Mode === id;
            const activeBg = id === 'Heat' ? 'bg-[#FF6700] text-white' : 'bg-[#0B6BCB] text-white';
            return (
              <button
                key={id}
                type="button"
                onClick={() => onUpdate({ Mode: id, Power: true })}
                className={`min-h-[60px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors active:scale-95 ${
                  active
                    ? activeBg
                    : 'bg-[var(--bg-glass-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span className="text-[11px] font-medium whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Fan Speed & Swing */}
      <section className="glass-panel rounded-3xl p-4 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-2.5">Fan Speed</h2>
          <div className="grid grid-cols-6 gap-1.5">
            {FAN_SPEEDS.map((spd) => {
              const active = acState.FanSpeed === spd;
              return (
                <button
                  key={spd}
                  type="button"
                  onClick={() => onUpdate({ FanSpeed: spd })}
                  className={`min-h-[42px] rounded-xl text-[11px] font-semibold transition-colors active:scale-95 ${
                    active
                      ? 'bg-[#0B6BCB] text-white'
                      : 'bg-[var(--bg-glass-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {spd}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              <ArrowUpDown className="w-3.5 h-3.5" />
              Swing V
            </span>
            <select
              value={acState.SwingV}
              onChange={(e) => onUpdate({ SwingV: e.target.value as ACSwingV })}
              className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[#0B6BCB]"
            >
              {SWING_V_OPTIONS.map((opt) => (
                <option key={opt} value={opt} className="bg-[var(--bg-surface-solid)] text-[var(--text-primary)]">
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Swing H
            </span>
            <select
              value={acState.SwingH}
              onChange={(e) => onUpdate({ SwingH: e.target.value as ACSwingH })}
              className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[#0B6BCB]"
            >
              {SWING_H_OPTIONS.map((opt) => (
                <option key={opt} value={opt} className="bg-[var(--bg-surface-solid)] text-[var(--text-primary)]">
                  {opt}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* Feature Toggles + Sleep */}
      <section className="glass-panel rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Options</h2>
          <button
            type="button"
            onClick={() => onUpdate({ Sleep: acState.Sleep > 0 ? -1 : 60 })}
            className={`min-h-[36px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
              acState.Sleep > 0
                ? 'bg-[#0B6BCB] text-white'
                : 'bg-[var(--bg-glass-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            {acState.Sleep > 0 ? `Sleep ${acState.Sleep}m` : 'Sleep Off'}
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {toggles.map(({ key, label, Icon }) => {
            const active = acState[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => onUpdate({ [key]: !active })}
                className={`min-h-[54px] rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors active:scale-95 ${
                  active
                    ? 'bg-[#0B6BCB]/18 text-[#0B6BCB] border border-[#0B6BCB]/35'
                    : 'bg-[var(--bg-glass-subtle)] text-[var(--text-secondary)] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
