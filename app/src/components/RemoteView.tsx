import React, { useCallback, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Home,
  List,
  LogIn,
  Menu,
  Minus,
  Move,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Snowflake,
  Trash2,
  Undo2,
  VolumeX,
} from 'lucide-react';
import { ACState, RemoteButton, RemoteDevice } from '../types';
import {
  getCustomButtonStyle,
  getShapeClass,
  renderButtonIcon,
  resolveButtonHex,
} from '../lib/buttonStyle';
import { ensureFreeLayoutCoords } from '../lib/layoutCoords';
import { FreeRemoteCanvas } from './FreeRemoteCanvas';

interface RemoteViewProps {
  remote: RemoteDevice;
  learnedKeys: Set<string>;
  irFlashKey: number;
  acState?: ACState;
  onBack: () => void;
  onPressKey: (btn: RemoteButton) => void;
  onLearnKey: (btn: RemoteButton) => void;
  onLongPressKey: (btn: RemoteButton) => void;
  onAddButton: (remote: RemoteDevice) => void;
  onEditButton: (remote: RemoteDevice, btn: RemoteButton) => void;
  onDeleteButton: (remote: RemoteDevice, btn: RemoteButton) => void;
  onMoveButton: (remote: RemoteDevice, index: number, direction: -1 | 1) => void;
  onSaveFreeLayout: (remote: RemoteDevice, buttons: RemoteButton[], free: boolean) => void;
  onOpenACAuto: () => void;
}

const COLOR_BAR_STYLES: Record<string, string> = {
  red: 'bg-[#E53935] shadow-[0_2px_6px_rgba(229,57,53,0.4)]',
  green: 'bg-[#2E7D32] shadow-[0_2px_6px_rgba(46,125,50,0.4)]',
  yellow: 'bg-[#FBC02D] shadow-[0_2px_6px_rgba(251,192,45,0.4)]',
  blue: 'bg-[#1E88E5] shadow-[0_2px_6px_rgba(30,136,229,0.4)]',
};

interface TactileKeyProps {
  btn: RemoteButton;
  learned: boolean;
  editMode: boolean;
  className?: string;
  hideDot?: boolean;
  iconOnly?: boolean;
  variant?: 'default' | 'power' | 'ghost';
  onTap: (btn: RemoteButton) => void;
  onLongPress: (btn: RemoteButton) => void;
  children?: React.ReactNode;
}

const TactileKey: React.FC<TactileKeyProps> = React.memo(({
  btn,
  learned,
  editMode,
  className = '',
  hideDot = false,
  iconOnly = false,
  variant = 'default',
  onTap,
  onLongPress,
  children,
}) => {
  const timerRef = useRef<number | null>(null);
  const longFiredRef = useRef(false);

  const startHold = useCallback(() => {
    if (editMode) return;
    longFiredRef.current = false;
    timerRef.current = window.setTimeout(() => {
      longFiredRef.current = true;
      onLongPress(btn);
    }, 500);
  }, [btn, editMode, onLongPress]);

  const cancelHold = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const handleClick = useCallback(() => {
    if (longFiredRef.current) {
      longFiredRef.current = false;
      return;
    }
    onTap(btn);
  }, [btn, onTap]);

  const customStyle = getCustomButtonStyle(
    btn.c && btn.c.startsWith('#') ? btn.c : undefined,
    learned
  );
  const shapeOverride = getShapeClass(btn.sh);
  const hasCustomColor = Boolean(customStyle);

  const stateClass =
    hasCustomColor
      ? 'border transition-transform active:scale-95 active:translate-y-[1.5px]'
      : variant === 'ghost'
      ? ''
      : variant === 'power'
      ? learned
        ? 'hw-key-power-on'
        : 'hw-key-power-dim'
      : learned
      ? 'hw-key'
      : 'hw-key-dim';

  // Override border radius cleanly if user picked a custom shape
  const finalClass = shapeOverride
    ? `${className.replace(/\brounded-(?:full|3xl|2xl|xl|lg|md|sm|none)\b/g, '').replace(/\baspect-square\b/g, '')} ${shapeOverride}`
    : className;

  const isCircleShape = btn.sh === 'circle';
  const showIconOnly = iconOnly || isCircleShape;
  const renderedIcon = btn.ic
    ? renderButtonIcon(btn.ic, showIconOnly ? 'w-5 h-5' : 'w-4 h-4')
    : null;

  return (
    <button
      type="button"
      style={customStyle}
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onContextMenu={(e) => {
        if (!editMode) e.preventDefault();
      }}
      onClick={handleClick}
      aria-label={`${btn.l}${learned ? '' : ' (tap to learn)'}`}
      className={`relative select-none touch-manipulation flex items-center justify-center ${stateClass} ${finalClass}`}
    >
      {learned && !hideDot && variant === 'default' && (
        <span
          aria-hidden="true"
          className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${
            hasCustomColor
              ? 'bg-current opacity-75'
              : btn.c === 'ac'
              ? 'bg-[#0B6BCB]'
              : 'bg-[#FF6700]'
          }`}
        />
      )}
      {renderedIcon ? (
        <span className={`flex items-center justify-center ${showIconOnly ? '' : 'gap-1.5 px-1'}`}>
          {renderedIcon}
          {!showIconOnly && (
            <span className="text-[11px] font-semibold leading-tight truncate max-w-[82px]">
              {btn.l}
            </span>
          )}
        </span>
      ) : (
        children ?? (
          <span className="text-[12px] font-semibold leading-tight px-1.5 truncate">
            {btn.l}
          </span>
        )
      )}
    </button>
  );
});

export const RemoteView: React.FC<RemoteViewProps> = ({
  remote,
  learnedKeys,
  irFlashKey,
  acState,
  onBack,
  onPressKey,
  onLearnKey,
  onLongPressKey,
  onAddButton,
  onEditButton,
  onDeleteButton,
  onMoveButton,
  onSaveFreeLayout,
  onOpenACAuto,
}) => {
  const [editMode, setEditMode] = useState(false);
  const [editTab, setEditTab] = useState<'drag' | 'list'>('drag');

  const handleCommitPosition = useCallback(
    (key: string, x: number, y: number, w: number) => {
      const base = remote.free ? remote.b : ensureFreeLayoutCoords(remote);
      const nextButtons = base.map((b) => (b.k === key ? { ...b, x, y, w } : b));
      onSaveFreeLayout(remote, nextButtons, true);
    },
    [onSaveFreeLayout, remote]
  );

  const handleResetLayout = useCallback(() => {
    const cleared = remote.b.map((b) => {
      const copy: RemoteButton = { ...b };
      delete copy.x;
      delete copy.y;
      delete copy.w;
      return copy;
    });
    onSaveFreeLayout(remote, cleared, false);
  }, [onSaveFreeLayout, remote]);

  const dragButtons = remote.free ? remote.b : ensureFreeLayoutCoords(remote);

  const handleTap = useCallback(
    (btn: RemoteButton) => {
      if (editMode) {
        onEditButton(remote, btn);
        return;
      }
      if (learnedKeys.has(btn.k)) {
        onPressKey(btn);
      } else {
        onLearnKey(btn);
      }
    },
    [editMode, learnedKeys, onEditButton, onLearnKey, onPressKey, remote]
  );

  const findRole = (role: RemoteButton['r']) => remote.b.find((b) => b.r === role);

  const pwr = findRole('pwr');
  const mute = findRole('mute');
  const input = findRole('input');
  const up = findRole('up');
  const down = findRole('down');
  const left = findRole('left');
  const right = findRole('right');
  const ok = findRole('ok');
  const back = findRole('back');
  const home = findRole('home');
  const menu = findRole('menu');
  const vup = findRole('vup');
  const vdn = findRole('vdn');
  const cup = findRole('cup');
  const cdn = findRole('cdn');
  const nums = remote.b.filter((b) => b.r === 'num');
  const rgby = remote.b.filter(
    (b) => b.r === 'red' || b.r === 'green' || b.r === 'yellow' || b.r === 'blue'
  );

  const hasDpad = Boolean(remote.dp && up && down && left && right && ok);
  const hasRockers = Boolean(remote.rk && vup && vdn && cup && cdn);

  const structuredKeys = new Set<string>();
  if (!editMode) {
    if (pwr) structuredKeys.add(pwr.k);
    if (mute) structuredKeys.add(mute.k);
    if (input) structuredKeys.add(input.k);
    if (hasDpad) {
      structuredKeys.add(up!.k);
      structuredKeys.add(down!.k);
      structuredKeys.add(left!.k);
      structuredKeys.add(right!.k);
      structuredKeys.add(ok!.k);
    }
    if (back) structuredKeys.add(back.k);
    if (home) structuredKeys.add(home.k);
    if (menu) structuredKeys.add(menu.k);
    if (hasRockers) {
      structuredKeys.add(vup!.k);
      structuredKeys.add(vdn!.k);
      structuredKeys.add(cup!.k);
      structuredKeys.add(cdn!.k);
    }
    nums.forEach((b) => structuredKeys.add(b.k));
    rgby.forEach((b) => structuredKeys.add(b.k));
  }

  const extraButtons = remote.b.filter((b) => !structuredKeys.has(b.k));
  const learnedCount = remote.b.filter((b) => learnedKeys.has(b.k)).length;
  const zeroBtn = nums.find((b) => b.l === '0');
  const oneToNine = nums.filter((b) => b.l !== '0');
  const isFanOrCooler = remote.t === 'fan' || remote.t === 'cooler';
  const isAC = remote.t === 'ac';
  const isLight = remote.t === 'light';

  return (
    <div className="px-3.5 pt-2 pb-24">
      {/* Compact Remote Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] min-w-[40px] -ml-1 rounded-xl flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-glass-subtle)] active:scale-95"
          aria-label="Back to remotes"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="text-center min-w-0 flex-1">
          <h1 className="text-[15px] font-semibold text-[var(--text-primary)] truncate">
            {remote.n}
          </h1>
          <p className="text-[11px] text-[var(--text-muted)] truncate tabular-nums">
            {remote.rm} · {learnedCount}/{remote.b.length} mapped
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditMode((e) => !e)}
          className={`min-h-[36px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold transition-colors active:scale-95 shrink-0 ${
            editMode
              ? 'bg-[#FF6700] text-white'
              : 'glass-panel text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          {editMode ? <Check className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
          {editMode ? 'Done' : 'Edit'}
        </button>
      </div>

      {/* Authentic Slim Physical Handheld Remote Chassis */}
      <div className="remote-body max-w-[336px] mx-auto rounded-[42px] px-5 pt-4 pb-6 space-y-4">
        {/* Top IR Emitter Window Notch */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="w-16 h-2.5 rounded-full bg-black/75 border border-white/10 flex items-center justify-center shadow-inner">
            <span
              key={irFlashKey}
              aria-label="IR Emitter LED"
              className={`w-2 h-2 rounded-full bg-[#FF2D55] ${
                irFlashKey > 0 ? 'animate-ir-flash' : 'opacity-25'
              }`}
            />
          </div>
          <span className="text-[10px] font-semibold tracking-[0.18em] uppercase text-[var(--text-muted)] opacity-80">
            {remote.t === 'tv'
              ? 'SMART TV'
              : remote.t === 'stb'
              ? 'SET-TOP BOX'
              : remote.t === 'ac'
              ? 'AIR CONDITIONER'
              : remote.t === 'fan'
              ? 'FAN REMOTE'
              : remote.t === 'cooler'
              ? 'AIR COOLER'
              : remote.t === 'light'
              ? 'LED CONTROLLER'
              : remote.t === 'projector'
              ? 'PROJECTOR'
              : remote.t === 'soundbar'
              ? 'AUDIO BAR'
              : 'REMOTE'}
          </span>
        </div>

        {/* EDIT MODE */}
        {editMode ? (
          <div className="space-y-3">
            {/* Drag vs List segmented toggle + Reset */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex p-0.5 rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)]">
                <button
                  type="button"
                  onClick={() => setEditTab('drag')}
                  className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition ${
                    editTab === 'drag'
                      ? 'bg-[#FF6700] text-white'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Move className="w-3.5 h-3.5" />
                  Drag
                </button>
                <button
                  type="button"
                  onClick={() => setEditTab('list')}
                  className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition ${
                    editTab === 'list'
                      ? 'bg-[#FF6700] text-white'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  List
                </button>
              </div>

              {remote.free && (
                <button
                  type="button"
                  onClick={handleResetLayout}
                  className="min-h-[32px] px-2.5 rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] text-[11px] font-semibold text-[var(--text-secondary)] inline-flex items-center gap-1 active:scale-95"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>

            {editTab === 'drag' ? (
              <div className="space-y-2.5">
                <p className="text-[11px] text-center text-[var(--text-muted)]">
                  Drag any key anywhere · Tap a key to edit color/shape
                </p>
                <FreeRemoteCanvas
                  buttons={dragButtons}
                  learnedKeys={learnedKeys}
                  editing
                  onTapKey={handleTap}
                  onLongPressKey={onLongPressKey}
                  onEditKey={(btn) => onEditButton(remote, btn)}
                  onCommitPosition={handleCommitPosition}
                />
                <button
                  type="button"
                  onClick={() => onAddButton(remote)}
                  className="w-full min-h-[42px] rounded-2xl border border-dashed border-[#FF6700]/60 text-[#FF6700] bg-[#FF6700]/10 text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4" />
                  Add Button
                </button>
              </div>
            ) : (
            <div className="space-y-2">
            {remote.b.map((btn, idx) => {
              const isLearned = learnedKeys.has(btn.k);
              return (
                <div
                  key={btn.k}
                  className="flex items-center gap-2 p-2 rounded-2xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)]"
                >
                  <div className="flex flex-col">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveButton(remote, idx, -1)}
                      aria-label={`Move ${btn.l} up`}
                      className="p-1 text-[var(--text-muted)] disabled:opacity-25"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === remote.b.length - 1}
                      onClick={() => onMoveButton(remote, idx, 1)}
                      aria-label={`Move ${btn.l} down`}
                      className="p-1 text-[var(--text-muted)] disabled:opacity-25"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEditButton(remote, btn)}
                    className="flex-1 flex items-center gap-2.5 text-left min-w-0 py-1"
                  >
                    <span
                      style={getCustomButtonStyle(resolveButtonHex(btn.c) ?? undefined, true)}
                      className={`w-9 h-9 shrink-0 flex items-center justify-center border ${
                        resolveButtonHex(btn.c)
                          ? ''
                          : 'bg-[var(--bg-surface)] border-[var(--border-glass)] text-[var(--text-primary)]'
                      } ${getShapeClass(btn.sh) || 'rounded-xl'}`}
                    >
                      {btn.ic ? (
                        renderButtonIcon(btn.ic, 'w-4 h-4')
                      ) : (
                        <span className="text-[10px] font-bold uppercase">
                          {btn.l.slice(0, 2)}
                        </span>
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {btn.l}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                        {btn.k} · {isLearned ? 'learned' : 'empty'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditButton(remote, btn)}
                    aria-label={`Edit ${btn.l}`}
                    className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[var(--text-secondary)]"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteButton(remote, btn)}
                    aria-label={`Delete ${btn.l}`}
                    className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => onAddButton(remote)}
              className="w-full min-h-[44px] rounded-2xl border border-dashed border-[#FF6700]/60 text-[#FF6700] bg-[#FF6700]/10 text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              Add Button
            </button>
            </div>
            )}
          </div>
        ) : remote.free ? (
          <div className="space-y-3">
            <FreeRemoteCanvas
              buttons={remote.b}
              learnedKeys={learnedKeys}
              editing={false}
              onTapKey={handleTap}
              onLongPressKey={onLongPressKey}
              onEditKey={(btn) => onEditButton(remote, btn)}
              onCommitPosition={handleCommitPosition}
            />
            <div className="pt-1 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => onAddButton(remote)}
                className="w-full min-h-[40px] rounded-full bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] text-[var(--text-muted)] hover:text-[#FF6700] text-[11px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Custom Key
              </button>
              <span className="text-[10px] text-[var(--text-muted)] opacity-60">
                Tap Edit to drag keys · Hold any key to edit style
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Authentic Backlit LCD Screen for AC Remote */}
            {isAC && (
              <div className="hw-lcd rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase opacity-80">
                  <span className="inline-flex items-center gap-1">
                    <Snowflake className="w-3 h-3" />
                    {acState?.Mode || 'COOL'}
                  </span>
                  <span>FAN: {acState?.FanSpeed || 'AUTO'}</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <div className="text-[42px] font-semibold leading-none tracking-tight tabular-nums">
                    {acState?.Temp ?? 24}
                    <span className="text-xl font-normal align-top ml-0.5">°C</span>
                  </div>
                  <div className="text-right space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider opacity-85">
                      {acState?.Power ? 'ON' : 'STANDBY'}
                    </div>
                    <button
                      type="button"
                      onClick={onOpenACAuto}
                      className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/15 border border-current/25 active:scale-95"
                    >
                      Auto Panel →
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Top Power / Input / Mute Row */}
            {(pwr || mute || input) && (
              isFanOrCooler || isLight ? (
                <div className="flex items-center justify-center gap-5 pt-1">
                  {pwr && (
                    <TactileKey
                      btn={pwr}
                      learned={learnedKeys.has(pwr.k)}
                      editMode={editMode}
                      variant="power"
                      hideDot
                      iconOnly
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="w-16 h-16 rounded-full"
                    >
                      <Power className="w-7 h-7" />
                    </TactileKey>
                  )}
                  {input && (
                    <TactileKey
                      btn={input}
                      learned={learnedKeys.has(input.k)}
                      editMode={editMode}
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="w-14 h-12 rounded-full flex-col gap-0.5"
                    >
                      <LogIn className="w-4 h-4" />
                      <span className="text-[9px] font-semibold uppercase">{input.l}</span>
                    </TactileKey>
                  )}
                  {mute && (
                    <TactileKey
                      btn={mute}
                      learned={learnedKeys.has(mute.k)}
                      editMode={editMode}
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="w-14 h-12 rounded-full flex-col gap-0.5"
                    >
                      <VolumeX className="w-4 h-4" />
                      <span className="text-[9px] font-semibold">MUTE</span>
                    </TactileKey>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between px-1">
                  {pwr ? (
                    <TactileKey
                      btn={pwr}
                      learned={learnedKeys.has(pwr.k)}
                      editMode={editMode}
                      variant="power"
                      hideDot
                      iconOnly
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="w-12 h-12 rounded-full"
                    >
                      <Power className="w-5 h-5" />
                    </TactileKey>
                  ) : (
                    <div className="w-12" />
                  )}

                  {input ? (
                    <TactileKey
                      btn={input}
                      learned={learnedKeys.has(input.k)}
                      editMode={editMode}
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="h-10 px-4 rounded-full gap-1.5"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span className="text-[10px] font-bold tracking-wider uppercase">
                        {input.l}
                      </span>
                    </TactileKey>
                  ) : (
                    <div />
                  )}

                  {mute ? (
                    <TactileKey
                      btn={mute}
                      learned={learnedKeys.has(mute.k)}
                      editMode={editMode}
                      iconOnly
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="w-12 h-12 rounded-full"
                    >
                      <VolumeX className="w-[18px] h-[18px]" />
                    </TactileKey>
                  ) : (
                    <div className="w-12" />
                  )}
                </div>
              )
            )}

            {/* 0-9 Number Pad (Real Physical Keypad Well — Directly Visible) */}
            {nums.length > 0 && (
              <div className="hw-well rounded-3xl p-2.5">
                <div className="grid grid-cols-3 gap-2">
                  {oneToNine.map((btn) => (
                    <TactileKey
                      key={btn.k}
                      btn={btn}
                      learned={learnedKeys.has(btn.k)}
                      editMode={editMode}
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="h-10 rounded-xl text-[15px] font-bold tabular-nums"
                    >
                      <span>{btn.l}</span>
                    </TactileKey>
                  ))}
                  {zeroBtn && (
                    <TactileKey
                      btn={zeroBtn}
                      learned={learnedKeys.has(zeroBtn.k)}
                      editMode={editMode}
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="col-start-2 h-10 rounded-xl text-[15px] font-bold tabular-nums"
                    >
                      <span>0</span>
                    </TactileKey>
                  )}
                </div>
              </div>
            )}

            {/* STB Real RGBY Hardware Color Pills */}
            {rgby.length > 0 && (
              <div className="grid grid-cols-4 gap-2 px-1">
                {rgby.map((btn) => (
                  <TactileKey
                    key={btn.k}
                    btn={btn}
                    learned={learnedKeys.has(btn.k)}
                    editMode={editMode}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    hideDot
                    className="h-8 rounded-full"
                  >
                    <span
                      className={`w-6 h-2 rounded-full ${
                        COLOR_BAR_STYLES[btn.c || ''] || 'bg-slate-400'
                      } ${learnedKeys.has(btn.k) ? 'opacity-100' : 'opacity-50'}`}
                    />
                  </TactileKey>
                ))}
              </div>
            )}

            {/* Sculpted Physical Circular D-Pad Wheel */}
            {hasDpad && (
              <div className="flex justify-center py-1">
                <div className="hw-dpad-ring relative w-[204px] h-[204px] p-2 rounded-full">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-4 rounded-full border border-white/5"
                  />
                  <div className="relative z-10 w-full h-full grid grid-cols-[1fr_72px_1fr] grid-rows-[1fr_72px_1fr] place-items-center">
                    <div className="col-start-2 row-start-1 w-full h-full flex items-center justify-center">
                      <TactileKey
                        btn={up!}
                        learned={learnedKeys.has(up!.k)}
                        editMode={editMode}
                        variant="ghost"
                        onTap={handleTap}
                        onLongPress={onLongPressKey}
                        hideDot
                        iconOnly
                        className="w-full h-full rounded-2xl active:scale-90"
                      >
                        <ChevronUp
                          className={`w-7 h-7 ${
                            learnedKeys.has(up!.k) ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                          }`}
                        />
                      </TactileKey>
                    </div>

                    <div className="col-start-1 row-start-2 w-full h-full flex items-center justify-center">
                      <TactileKey
                        btn={left!}
                        learned={learnedKeys.has(left!.k)}
                        editMode={editMode}
                        variant="ghost"
                        onTap={handleTap}
                        onLongPress={onLongPressKey}
                        hideDot
                        iconOnly
                        className="w-full h-full rounded-2xl active:scale-90"
                      >
                        <ChevronLeft
                          className={`w-7 h-7 ${
                            learnedKeys.has(left!.k) ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                          }`}
                        />
                      </TactileKey>
                    </div>

                    <div className="col-start-2 row-start-2 w-full h-full flex items-center justify-center">
                      <TactileKey
                        btn={ok!}
                        learned={learnedKeys.has(ok!.k)}
                        editMode={editMode}
                        onTap={handleTap}
                        onLongPress={onLongPressKey}
                        hideDot
                        className={`w-[72px] h-[72px] aspect-square shrink-0 rounded-full text-sm font-bold tracking-wider ${
                          learnedKeys.has(ok!.k) ? 'border-[#FF6700]/65' : ''
                        }`}
                      >
                        <span>OK</span>
                      </TactileKey>
                    </div>

                    <div className="col-start-3 row-start-2 w-full h-full flex items-center justify-center">
                      <TactileKey
                        btn={right!}
                        learned={learnedKeys.has(right!.k)}
                        editMode={editMode}
                        variant="ghost"
                        onTap={handleTap}
                        onLongPress={onLongPressKey}
                        hideDot
                        iconOnly
                        className="w-full h-full rounded-2xl active:scale-90"
                      >
                        <ChevronRight
                          className={`w-7 h-7 ${
                            learnedKeys.has(right!.k) ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                          }`}
                        />
                      </TactileKey>
                    </div>

                    <div className="col-start-2 row-start-3 w-full h-full flex items-center justify-center">
                      <TactileKey
                        btn={down!}
                        learned={learnedKeys.has(down!.k)}
                        editMode={editMode}
                        variant="ghost"
                        onTap={handleTap}
                        onLongPress={onLongPressKey}
                        hideDot
                        iconOnly
                        className="w-full h-full rounded-2xl active:scale-90"
                      >
                        <ChevronDown
                          className={`w-7 h-7 ${
                            learnedKeys.has(down!.k) ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                          }`}
                        />
                      </TactileKey>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Twin Vertical Pill Rockers Flanking Home / Menu / Back */}
            {hasRockers ? (
              <div className="grid grid-cols-[72px_1fr_72px] gap-3 items-stretch px-1">
                {/* Left VOL Capsule */}
                <div className="hw-well rounded-full p-1 flex flex-col items-center justify-between min-h-[138px]">
                  <TactileKey
                    btn={vup!}
                    learned={learnedKeys.has(vup!.k)}
                    editMode={editMode}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    hideDot
                    iconOnly
                    className="w-full h-12 rounded-full"
                  >
                    <Plus className="w-5 h-5" />
                  </TactileKey>
                  <span className="text-[10px] font-bold tracking-[0.14em] text-[var(--text-muted)]">
                    VOL
                  </span>
                  <TactileKey
                    btn={vdn!}
                    learned={learnedKeys.has(vdn!.k)}
                    editMode={editMode}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    hideDot
                    iconOnly
                    className="w-full h-12 rounded-full"
                  >
                    <Minus className="w-5 h-5" />
                  </TactileKey>
                </div>

                {/* Center Nav Column */}
                <div className="flex flex-col justify-between gap-2 py-0.5">
                  {home ? (
                    <TactileKey
                      btn={home}
                      learned={learnedKeys.has(home.k)}
                      editMode={editMode}
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="flex-1 min-h-[40px] rounded-full gap-1.5"
                    >
                      <Home className="w-3.5 h-3.5" />
                      <span className="text-[10px] font-semibold">HOME</span>
                    </TactileKey>
                  ) : (
                    <div className="flex-1" />
                  )}

                  {menu ? (
                    <TactileKey
                      btn={menu}
                      learned={learnedKeys.has(menu.k)}
                      editMode={editMode}
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="flex-1 min-h-[40px] rounded-full gap-1.5"
                    >
                      <Menu className="w-3.5 h-3.5" />
                      <span className="text-[10px] font-semibold">MENU</span>
                    </TactileKey>
                  ) : (
                    <div className="flex-1" />
                  )}

                  {back ? (
                    <TactileKey
                      btn={back}
                      learned={learnedKeys.has(back.k)}
                      editMode={editMode}
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="flex-1 min-h-[40px] rounded-full gap-1.5"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      <span className="text-[10px] font-semibold">BACK</span>
                    </TactileKey>
                  ) : (
                    <div className="flex-1" />
                  )}
                </div>

                {/* Right CH / FOC Capsule */}
                <div className="hw-well rounded-full p-1 flex flex-col items-center justify-between min-h-[138px]">
                  <TactileKey
                    btn={cup!}
                    learned={learnedKeys.has(cup!.k)}
                    editMode={editMode}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    hideDot
                    iconOnly
                    className="w-full h-12 rounded-full"
                  >
                    <ChevronUp className="w-5 h-5" />
                  </TactileKey>
                  <span className="text-[10px] font-bold tracking-[0.14em] text-[var(--text-muted)]">
                    {remote.t === 'projector' ? 'FOC' : 'CH'}
                  </span>
                  <TactileKey
                    btn={cdn!}
                    learned={learnedKeys.has(cdn!.k)}
                    editMode={editMode}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    hideDot
                    iconOnly
                    className="w-full h-12 rounded-full"
                  >
                    <ChevronDown className="w-5 h-5" />
                  </TactileKey>
                </div>
              </div>
            ) : (
              (back || home || menu) && (
                <div className="grid grid-cols-3 gap-2">
                  {back && (
                    <TactileKey
                      btn={back}
                      learned={learnedKeys.has(back.k)}
                      editMode={editMode}
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="h-11 rounded-full gap-1"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      <span className="text-[9px] font-semibold">BACK</span>
                    </TactileKey>
                  )}
                  {home && (
                    <TactileKey
                      btn={home}
                      learned={learnedKeys.has(home.k)}
                      editMode={editMode}
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="h-11 rounded-full gap-1"
                    >
                      <Home className="w-3.5 h-3.5" />
                      <span className="text-[9px] font-semibold">HOME</span>
                    </TactileKey>
                  )}
                  {menu && (
                    <TactileKey
                      btn={menu}
                      learned={learnedKeys.has(menu.k)}
                      editMode={editMode}
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="h-11 rounded-full gap-1"
                    >
                      <Menu className="w-3.5 h-3.5" />
                      <span className="text-[9px] font-semibold">MENU</span>
                    </TactileKey>
                  )}
                </div>
              )
            )}

            {/* Extra / Appliance-Specific Tactile Hardware Keys */}
            {extraButtons.length > 0 && (
              <div className={`grid gap-2.5 pt-1 ${isFanOrCooler ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {extraButtons.map((btn) => (
                  <TactileKey
                    key={btn.k}
                    btn={btn}
                    learned={learnedKeys.has(btn.k)}
                    editMode={editMode}
                    variant={btn.c === 'pwr' ? 'power' : 'default'}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    className={`min-h-[48px] px-2 ${
                      isFanOrCooler ? 'rounded-full' : 'rounded-2xl'
                    } ${
                      btn.c === 'ac' && learnedKeys.has(btn.k)
                        ? 'border-[#0B6BCB]/50 text-[#0B6BCB]'
                        : ''
                    }`}
                  />
                ))}
              </div>
            )}

            {/* Subtle Brand Stamp + Add Button */}
            <div className="pt-2 flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={() => onAddButton(remote)}
                className="w-full min-h-[40px] rounded-full bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] text-[var(--text-muted)] hover:text-[#FF6700] text-[11px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Custom Key
              </button>
                <span className="text-[10px] text-[var(--text-muted)] opacity-60">
                Tap key to learn · Hold any key to edit style
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
