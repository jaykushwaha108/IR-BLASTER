import React from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleDot,
  Fan,
  FastForward,
  Home,
  LogIn,
  Menu,
  Minus,
  Pause,
  Play,
  Plus,
  Power,
  Rewind,
  SlidersHorizontal,
  Square,
  Star,
  Sun,
  Thermometer,
  Timer,
  Undo2,
  Volume1,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { ButtonIconName, ButtonShape } from '../types';

export interface ColorPreset {
  id: string;
  label: string;
  hex: string | null; // null = default hardware key style
}

export const BUTTON_COLOR_PRESETS: ColorPreset[] = [
  { id: 'default', label: 'Default', hex: null },
  { id: 'orange', label: 'Orange', hex: '#FF6700' },
  { id: 'red', label: 'Red', hex: '#E53935' },
  { id: 'blue', label: 'Blue', hex: '#1E88E5' },
  { id: 'green', label: 'Green', hex: '#2E7D32' },
  { id: 'amber', label: 'Yellow', hex: '#FBC02D' },
  { id: 'purple', label: 'Purple', hex: '#8E24AA' },
  { id: 'cyan', label: 'Cyan', hex: '#00ACC1' },
  { id: 'slate', label: 'Slate', hex: '#475569' },
  { id: 'light', label: 'Silver', hex: '#E2E8F0' },
];

export const BUTTON_SHAPE_PRESETS: { id: ButtonShape; label: string; radiusClass: string }[] = [
  { id: 'rounded', label: 'Rounded', radiusClass: 'rounded-2xl' },
  { id: 'pill', label: 'Pill', radiusClass: 'rounded-full' },
  { id: 'circle', label: 'Circle', radiusClass: 'rounded-full aspect-square' },
  { id: 'square', label: 'Square', radiusClass: 'rounded-lg' },
];

export const BUTTON_ICON_PRESETS: { id: ButtonIconName | ''; label: string }[] = [
  { id: '', label: 'Auto' },
  { id: 'power', label: 'Power' },
  { id: 'up', label: 'Up' },
  { id: 'down', label: 'Down' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
  { id: 'ok', label: 'OK' },
  { id: 'vup', label: 'Vol +' },
  { id: 'vdn', label: 'Vol -' },
  { id: 'cup', label: 'Ch +' },
  { id: 'cdn', label: 'Ch -' },
  { id: 'mute', label: 'Mute' },
  { id: 'home', label: 'Home' },
  { id: 'back', label: 'Back' },
  { id: 'menu', label: 'Menu' },
  { id: 'input', label: 'Input' },
  { id: 'plus', label: 'Plus' },
  { id: 'minus', label: 'Minus' },
  { id: 'play', label: 'Play' },
  { id: 'pause', label: 'Pause' },
  { id: 'stop', label: 'Stop' },
  { id: 'rew', label: 'Rew' },
  { id: 'fwd', label: 'Fwd' },
  { id: 'fan', label: 'Fan' },
  { id: 'light', label: 'Light' },
  { id: 'temp', label: 'Temp' },
  { id: 'swing', label: 'Swing' },
  { id: 'timer', label: 'Timer' },
  { id: 'mode', label: 'Mode' },
  { id: 'star', label: 'Star' },
];

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const NAMED_COLOR_TO_HEX: Record<string, string> = {
  pwr: '#E53935',
  red: '#E53935',
  green: '#2E7D32',
  yellow: '#FBC02D',
  blue: '#1E88E5',
  ac: '#0B6BCB',
};

export function isCustomHexColor(c?: string): c is string {
  return Boolean(c && HEX_COLOR_RE.test(c));
}

export function resolveButtonHex(c?: string): string | null {
  if (!c) return null;
  if (HEX_COLOR_RE.test(c)) return c.toUpperCase();
  return NAMED_COLOR_TO_HEX[c] ?? null;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function shiftHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  const r = clampByte(parseInt(clean.slice(0, 2), 16) + delta);
  const g = clampByte(parseInt(clean.slice(2, 4), 16) + delta);
  const b = clampByte(parseInt(clean.slice(4, 6), 16) + delta);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getContrastTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 158 ? '#0F172A' : '#FFFFFF';
}

export function getCustomButtonStyle(
  hex: string | undefined,
  learned: boolean
): React.CSSProperties | undefined {
  if (!hex || !HEX_COLOR_RE.test(hex)) return undefined;
  const upper = hex.toUpperCase();
  if (learned) {
    const top = shiftHex(upper, 24);
    const bot = shiftHex(upper, -26);
    const border = shiftHex(upper, 42);
    return {
      background: `linear-gradient(180deg, ${top} 0%, ${bot} 100%)`,
      borderColor: hexToRgba(border, 0.85),
      color: getContrastTextColor(upper),
      boxShadow: `0 4px 12px ${hexToRgba(upper, 0.36)}, inset 0 1px 0 rgba(255,255,255,0.28)`,
    };
  }
  return {
    background: hexToRgba(upper, 0.16),
    borderColor: hexToRgba(upper, 0.45),
    color: upper,
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04), 0 2px 4px rgba(0,0,0,0.16)',
  };
}

export function getShapeClass(shape?: ButtonShape): string {
  switch (shape) {
    case 'pill':
      return 'rounded-full';
    case 'circle':
      return 'rounded-full aspect-square';
    case 'square':
      return 'rounded-lg';
    case 'rounded':
      return 'rounded-2xl';
    default:
      return '';
  }
}

export function renderButtonIcon(
  icon: ButtonIconName | undefined,
  className = 'w-4 h-4'
): React.ReactNode {
  switch (icon) {
    case 'power':
      return <Power className={className} />;
    case 'up':
    case 'cup':
      return <ChevronUp className={className} />;
    case 'down':
    case 'cdn':
      return <ChevronDown className={className} />;
    case 'left':
      return <ChevronLeft className={className} />;
    case 'right':
      return <ChevronRight className={className} />;
    case 'ok':
      return <CircleDot className={className} />;
    case 'vup':
      return <Volume2 className={className} />;
    case 'vdn':
      return <Volume1 className={className} />;
    case 'mute':
      return <VolumeX className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'back':
      return <Undo2 className={className} />;
    case 'menu':
      return <Menu className={className} />;
    case 'input':
      return <LogIn className={className} />;
    case 'play':
      return <Play className={className} />;
    case 'pause':
      return <Pause className={className} />;
    case 'stop':
      return <Square className={className} />;
    case 'rew':
      return <Rewind className={className} />;
    case 'fwd':
      return <FastForward className={className} />;
    case 'plus':
      return <Plus className={className} />;
    case 'minus':
      return <Minus className={className} />;
    case 'fan':
      return <Fan className={className} />;
    case 'light':
      return <Sun className={className} />;
    case 'temp':
      return <Thermometer className={className} />;
    case 'swing':
      return <Wind className={className} />;
    case 'timer':
      return <Timer className={className} />;
    case 'mode':
      return <SlidersHorizontal className={className} />;
    case 'star':
      return <Star className={className} />;
    default:
      return null;
  }
}
