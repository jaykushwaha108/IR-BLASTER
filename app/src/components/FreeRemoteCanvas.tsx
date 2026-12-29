import React, { useCallback, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Home,
  LogIn,
  Menu,
  Minus,
  Plus,
  Power,
  Undo2,
  VolumeX,
} from 'lucide-react';
import { RemoteButton } from '../types';
import {
  CANVAS_WIDTH,
  clampCoord,
  getCanvasHeight,
  getDefaultButtonHeight,
  getDefaultButtonWidth,
} from '../lib/layoutCoords';
import {
  getCustomButtonStyle,
  getShapeClass,
  renderButtonIcon,
} from '../lib/buttonStyle';

interface FreeRemoteCanvasProps {
  buttons: RemoteButton[];
  learnedKeys: Set<string>;
  editing: boolean;
  onTapKey: (btn: RemoteButton) => void;
  onLongPressKey: (btn: RemoteButton) => void;
  onEditKey: (btn: RemoteButton) => void;
  onCommitPosition: (key: string, x: number, y: number, w: number) => void;
}

const COLOR_BAR_STYLES: Record<string, string> = {
  red: 'bg-[#E53935]',
  green: 'bg-[#2E7D32]',
  yellow: 'bg-[#FBC02D]',
  blue: 'bg-[#1E88E5]',
};

function renderDefaultRoleContent(btn: RemoteButton, learned: boolean): React.ReactNode {
  if (btn.ic) {
    const iconOnly =
      btn.sh === 'circle' ||
      btn.r === 'pwr' ||
      btn.r === 'mute' ||
      btn.r === 'up' ||
      btn.r === 'down' ||
      btn.r === 'left' ||
      btn.r === 'right' ||
      btn.r === 'vup' ||
      btn.r === 'vdn' ||
      btn.r === 'cup' ||
      btn.r === 'cdn';
    return (
      <span className={`flex items-center justify-center ${iconOnly ? '' : 'gap-1.5 px-1'}`}>
        {renderButtonIcon(btn.ic, iconOnly ? 'w-5 h-5' : 'w-4 h-4')}
        {!iconOnly && <span className="text-[11px] font-semibold truncate">{btn.l}</span>}
      </span>
    );
  }

  switch (btn.r) {
    case 'pwr':
      return <Power className="w-5 h-5" />;
    case 'mute':
      return <VolumeX className="w-[18px] h-[18px]" />;
    case 'input':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider">
          <LogIn className="w-3.5 h-3.5" />
          <span className="truncate max-w-[66px]">{btn.l}</span>
        </span>
      );
    case 'up':
    case 'cup':
      return <ChevronUp className="w-5 h-5" />;
    case 'down':
    case 'cdn':
      return <ChevronDown className="w-5 h-5" />;
    case 'left':
      return <ChevronLeft className="w-5 h-5" />;
    case 'right':
      return <ChevronRight className="w-5 h-5" />;
    case 'vup':
      return <Plus className="w-5 h-5" />;
    case 'vdn':
      return <Minus className="w-5 h-5" />;
    case 'home':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold">
          <Home className="w-3.5 h-3.5" />
          {btn.l}
        </span>
      );
    case 'menu':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold">
          <Menu className="w-3.5 h-3.5" />
          {btn.l}
        </span>
      );
    case 'back':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold">
          <Undo2 className="w-3.5 h-3.5" />
          {btn.l}
        </span>
      );
    case 'red':
    case 'green':
    case 'yellow':
    case 'blue':
      return (
        <span
          className={`w-6 h-2 rounded-full ${COLOR_BAR_STYLES[btn.r] || 'bg-slate-400'} ${
            learned ? 'opacity-100' : 'opacity-55'
          }`}
        />
      );
    case 'num':
      return <span className="text-[15px] font-bold tabular-nums">{btn.l}</span>;
    case 'ok':
      return <span className="text-xs font-bold tracking-wider">{btn.l}</span>;
    default:
      return <span className="text-[12px] font-semibold truncate px-1.5">{btn.l}</span>;
  }
}

function getDefaultShapeClass(btn: RemoteButton): string {
  const custom = getShapeClass(btn.sh);
  if (custom) return custom;
  if (btn.r === 'pwr' || btn.r === 'mute' || btn.r === 'ok') return 'rounded-full';
  if (btn.r === 'num') return 'rounded-xl';
  if (
    btn.r === 'input' ||
    btn.r === 'home' ||
    btn.r === 'menu' ||
    btn.r === 'back' ||
    btn.r === 'vup' ||
    btn.r === 'vdn' ||
    btn.r === 'cup' ||
    btn.r === 'cdn' ||
    btn.r === 'red' ||
    btn.r === 'green' ||
    btn.r === 'yellow' ||
    btn.r === 'blue'
  ) {
    return 'rounded-full';
  }
  return 'rounded-2xl';
}

export const FreeRemoteCanvas: React.FC<FreeRemoteCanvasProps> = ({
  buttons,
  learnedKeys,
  editing,
  onTapKey,
  onLongPressKey,
  onEditKey,
  onCommitPosition,
}) => {
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const dragRef = useRef<{
    key: string;
    el: HTMLButtonElement;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    curX: number;
    curY: number;
    w: number;
    h: number;
    moved: boolean;
  } | null>(null);

  const holdTimerRef = useRef<number | null>(null);
  const holdFiredRef = useRef(false);

  const cancelHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const handleEditPointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, btn: RemoteButton, x: number, y: number, w: number, h: number) => {
      if (!editing) return;
      e.preventDefault();
      e.stopPropagation();
      const el = e.currentTarget;
      el.setPointerCapture(e.pointerId);
      dragRef.current = {
        key: btn.k,
        el,
        startX: e.clientX,
        startY: e.clientY,
        origX: x,
        origY: y,
        curX: x,
        curY: y,
        w,
        h,
        moved: false,
      };
      setDraggingKey(btn.k);
    },
    [editing]
  );

  const handleEditPointerMove = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) >= 6) {
      d.moved = true;
    }
    const rawX = Math.max(0, Math.min(CANVAS_WIDTH - d.w, d.origX + dx));
    const rawY = Math.max(0, Math.min(960 - d.h, d.origY + dy));
    d.curX = rawX;
    d.curY = rawY;
    d.el.style.transform = `translate3d(${rawX}px, ${rawY}px, 0)`;
  }, []);

  const handleEditPointerUp = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, btn: RemoteButton) => {
      const d = dragRef.current;
      if (!d) return;
      try {
        d.el.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
      dragRef.current = null;
      setDraggingKey(null);

      if (d.moved) {
        const snapped = clampCoord(d.curX, d.curY, d.w, d.h);
        d.el.style.transform = `translate3d(${snapped.x}px, ${snapped.y}px, 0)`;
        onCommitPosition(btn.k, snapped.x, snapped.y, d.w);
      } else {
        onEditKey(btn);
      }
    },
    [onCommitPosition, onEditKey]
  );

  const canvasHeight = getCanvasHeight(buttons) + (editing ? 56 : 0);

  return (
    <div
      className={`relative mx-auto select-none transition-[height] duration-150 ${
        editing ? 'rounded-2xl border border-dashed border-[#FF6700]/35' : ''
      }`}
      style={{
        width: CANVAS_WIDTH,
        height: canvasHeight,
        backgroundImage: editing
          ? 'radial-gradient(rgba(255, 103, 0, 0.22) 1px, transparent 1px)'
          : undefined,
        backgroundSize: editing ? '16px 16px' : undefined,
      }}
    >
      {buttons.map((btn) => {
        const x = typeof btn.x === 'number' ? btn.x : 8;
        const y = typeof btn.y === 'number' ? btn.y : 8;
        const w = getDefaultButtonWidth(btn);
        const h = getDefaultButtonHeight(btn);
        const learned = learnedKeys.has(btn.k);
        const customStyle = getCustomButtonStyle(
          btn.c && btn.c.startsWith('#') ? btn.c : undefined,
          learned
        );
        const isPower = btn.r === 'pwr' || btn.c === 'pwr';
        const isDragging = draggingKey === btn.k;
        const baseStyleClass = customStyle
          ? 'border'
          : isPower
          ? learned
            ? 'hw-key-power-on'
            : 'hw-key-power-dim'
          : learned
          ? 'hw-key'
          : 'hw-key-dim';

        return (
          <button
            key={btn.k}
            type="button"
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: w,
              height: h,
              transform: `translate3d(${x}px, ${y}px, 0)`,
              touchAction: editing ? 'none' : 'manipulation',
              ...customStyle,
            }}
            onPointerDown={(e) => {
              if (editing) {
                handleEditPointerDown(e, btn, x, y, w, h);
                return;
              }
              holdFiredRef.current = false;
              holdTimerRef.current = window.setTimeout(() => {
                holdFiredRef.current = true;
                onLongPressKey(btn);
              }, 500);
            }}
            onPointerMove={(e) => {
              if (editing) handleEditPointerMove(e);
            }}
            onPointerUp={(e) => {
              if (editing) {
                handleEditPointerUp(e, btn);
                return;
              }
              cancelHold();
            }}
            onPointerCancel={(e) => {
              if (editing) {
                handleEditPointerUp(e, btn);
                return;
              }
              cancelHold();
            }}
            onPointerLeave={() => {
              if (!editing) cancelHold();
            }}
            onContextMenu={(e) => {
              e.preventDefault();
            }}
            onClick={() => {
              if (editing) return;
              if (holdFiredRef.current) {
                holdFiredRef.current = false;
                return;
              }
              onTapKey(btn);
            }}
            aria-label={`${btn.l}${editing ? ' (drag to move, tap to edit)' : learned ? '' : ' (tap to learn)'}`}
            className={`flex items-center justify-center select-none ${baseStyleClass} ${getDefaultShapeClass(btn)} ${
              editing ? 'cursor-grab active:cursor-grabbing' : ''
            } ${isDragging ? 'z-30 ring-2 ring-[#FF6700] shadow-xl scale-105' : 'z-10'}`}
          >
            {learned && !isPower && btn.r !== 'red' && btn.r !== 'green' && btn.r !== 'yellow' && btn.r !== 'blue' && (
              <span
                aria-hidden="true"
                className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${
                  customStyle
                    ? 'bg-current opacity-75'
                    : btn.c === 'ac'
                    ? 'bg-[#0B6BCB]'
                    : 'bg-[#FF6700]'
                }`}
              />
            )}
            {renderDefaultRoleContent(btn, learned)}
          </button>
        );
      })}
    </div>
  );
};
