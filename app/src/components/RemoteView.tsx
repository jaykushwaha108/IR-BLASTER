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
  Grid3x3,
  Home,
  LogIn,
  Menu,
  Minus,
  Pencil,
  Plus,
  Power,
  Trash2,
  Undo2,
  VolumeX,
} from 'lucide-react';
import { RemoteButton, RemoteDevice } from '../types';

interface RemoteViewProps {
  remote: RemoteDevice;
  learnedKeys: Set<string>;
  irFlashKey: number;
  onBack: () => void;
  onPressKey: (btn: RemoteButton) => void;
  onLearnKey: (btn: RemoteButton) => void;
  onLongPressKey: (btn: RemoteButton) => void;
  onAddButton: (remote: RemoteDevice) => void;
  onEditButton: (remote: RemoteDevice, btn: RemoteButton) => void;
  onDeleteButton: (remote: RemoteDevice, btn: RemoteButton) => void;
  onMoveButton: (remote: RemoteDevice, index: number, direction: -1 | 1) => void;
  onOpenACAuto: () => void;
}

const COLOR_BAR_STYLES: Record<string, string> = {
  red: 'bg-red-500',
  green: 'bg-emerald-500',
  yellow: 'bg-amber-400',
  blue: 'bg-blue-500',
};

interface TactileKeyProps {
  btn: RemoteButton;
  learned: boolean;
  editMode: boolean;
  className?: string;
  hideDot?: boolean;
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

  const stateClass = learned
    ? 'glass-key text-[var(--text-primary)]'
    : 'glass-key-unassigned hover:border-[#FF6700]/50';

  return (
    <button
      type="button"
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onContextMenu={(e) => {
        if (!editMode) e.preventDefault();
      }}
      onClick={handleClick}
      aria-label={`${btn.l}${learned ? '' : ' (tap to learn)'}`}
      className={`relative select-none touch-manipulation flex items-center justify-center ${stateClass} ${className}`}
    >
      {learned && !hideDot && btn.c !== 'pwr' && (
        <span
          aria-hidden="true"
          className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${
            btn.c === 'ac' ? 'bg-[#0B6BCB]' : 'bg-[#FF6700]'
          }`}
        />
      )}
      {children ?? (
        <span className="text-[13px] font-medium leading-tight px-1.5 truncate">
          {btn.l}
        </span>
      )}
    </button>
  );
});

export const RemoteView: React.FC<RemoteViewProps> = ({
  remote,
  learnedKeys,
  irFlashKey,
  onBack,
  onPressKey,
  onLearnKey,
  onLongPressKey,
  onAddButton,
  onEditButton,
  onDeleteButton,
  onMoveButton,
  onOpenACAuto,
}) => {
  const [editMode, setEditMode] = useState(false);
  const [showNumpad, setShowNumpad] = useState(false);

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

  return (
    <div className="px-3.5 pt-2 pb-24">
      {/* Remote Header */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] min-w-[44px] -ml-1 rounded-xl flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-glass-subtle)] active:scale-95"
          aria-label="Back to remotes"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="text-center min-w-0 flex-1">
          <h1 className="text-base font-semibold text-[var(--text-primary)] truncate">
            {remote.n}
          </h1>
          <p className="text-[11px] text-[var(--text-muted)] truncate tabular-nums">
            {remote.rm} · {learnedCount}/{remote.b.length} learned
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditMode((e) => !e)}
          className={`min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold transition-colors active:scale-95 shrink-0 ${
            editMode
              ? 'bg-[#FF6700] text-white'
              : 'glass-panel text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          {editMode ? <Check className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
          {editMode ? 'Done' : 'Edit'}
        </button>
      </div>

      {/* Sleek Flagship HyperOS Glass Remote Body */}
      <div className="glass-panel rounded-[34px] px-4 py-5 space-y-4">
        {/* Top IR Blaster Diode Strip & Learned Progress */}
        <div className="space-y-2 px-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                key={irFlashKey}
                aria-label="IR Emitter LED"
                className={`w-2.5 h-2.5 rounded-full bg-[#FF6700] ${
                  irFlashKey > 0 ? 'animate-ir-flash' : 'opacity-40'
                }`}
              />
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                {editMode ? 'Edit Mode' : 'IR Ready'}
              </span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">
              {editMode ? 'Tap key to rename or delete' : 'Tap grey key to learn · Hold to edit'}
            </span>
          </div>
          <div className="h-1 w-full rounded-full bg-[var(--bg-glass-subtle)] overflow-hidden">
            <div
              className={`h-full rounded-full ${
                remote.t === 'ac' ? 'bg-[#0B6BCB]' : 'bg-[#FF6700]'
              }`}
              style={{
                width: `${remote.b.length > 0 ? Math.round((learnedCount / remote.b.length) * 100) : 0}%`,
              }}
            />
          </div>
        </div>

        {/* AC Quick Jump for AC remotes */}
        {remote.t === 'ac' && !editMode && (
          <button
            type="button"
            onClick={onOpenACAuto}
            className="w-full min-h-[44px] rounded-2xl bg-[#0B6BCB]/15 text-[#0B6BCB] border border-[#0B6BCB]/25 text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            Open Stateful AC Auto Controller
          </button>
        )}

        {/* EDIT MODE */}
        {editMode ? (
          <div className="space-y-2.5">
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
                    className="flex-1 text-left min-w-0 py-1"
                  >
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {btn.l}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                      {btn.k} · {isLearned ? 'learned' : 'unassigned'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditButton(remote, btn)}
                    aria-label={`Edit ${btn.l}`}
                    className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteButton(remote, btn)}
                    aria-label={`Delete ${btn.l}`}
                    className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-red-500 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => onAddButton(remote)}
              className="w-full min-h-[48px] rounded-2xl border border-dashed border-[#FF6700]/60 text-[#FF6700] bg-[#FF6700]/8 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              Add Button
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Row 1: Power / Source / Mute */}
            {(pwr || mute || input) && (
              <div className="grid grid-cols-3 gap-3 items-center">
                {pwr ? (
                  <TactileKey
                    btn={pwr}
                    learned={learnedKeys.has(pwr.k)}
                    editMode={editMode}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    hideDot
                    className={`h-[54px] rounded-2xl flex-col gap-0.5 ${
                      learnedKeys.has(pwr.k)
                        ? '!bg-[#FF6700] !border-[#FF6700] !text-white shadow-[0_6px_18px_rgba(255,103,0,0.32)]'
                        : 'text-[#FF6700]'
                    }`}
                  >
                    <Power className="w-5 h-5" />
                    <span className="text-[10px] font-semibold tracking-wide">POWER</span>
                  </TactileKey>
                ) : (
                  <div />
                )}

                {input ? (
                  <TactileKey
                    btn={input}
                    learned={learnedKeys.has(input.k)}
                    editMode={editMode}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    className="h-[54px] rounded-2xl flex-col gap-0.5"
                  >
                    <LogIn className="w-[18px] h-[18px]" />
                    <span className="text-[10px] font-semibold tracking-wide uppercase">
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
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    className="h-[54px] rounded-2xl flex-col gap-0.5"
                  >
                    <VolumeX className="w-[18px] h-[18px]" />
                    <span className="text-[10px] font-semibold tracking-wide">MUTE</span>
                  </TactileKey>
                ) : (
                  <div />
                )}
              </div>
            )}

            {/* STB RGBY Color Keys */}
            {rgby.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {rgby.map((btn) => (
                  <TactileKey
                    key={btn.k}
                    btn={btn}
                    learned={learnedKeys.has(btn.k)}
                    editMode={editMode}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    hideDot
                    className="h-10 rounded-xl"
                  >
                    <span
                      className={`w-7 h-2 rounded-full ${
                        COLOR_BAR_STYLES[btn.c || ''] || 'bg-slate-400'
                      }`}
                    />
                  </TactileKey>
                ))}
              </div>
            )}

            {/* Flagship Circular D-Pad Wheel */}
            {hasDpad && (
              <div className="flex justify-center py-1">
                <div className="relative w-[216px] h-[216px] p-2 rounded-full bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)]">
                  {/* Subtle concentric inner ring */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-3 rounded-full border border-[var(--border-glass)] opacity-60"
                  />

                  <div className="relative z-10 w-full h-full grid grid-cols-[1fr_76px_1fr] grid-rows-[1fr_76px_1fr] place-items-center">
                    {/* UP */}
                    <div className="col-start-2 row-start-1 w-full h-full p-0.5 flex items-center justify-center">
                      <TactileKey
                        btn={up!}
                        learned={learnedKeys.has(up!.k)}
                        editMode={editMode}
                        onTap={handleTap}
                        onLongPress={onLongPressKey}
                        hideDot
                        className="w-full h-full rounded-2xl !border-transparent !bg-transparent hover:!bg-[var(--bg-glass-subtle)]"
                      >
                        <ChevronUp
                          className={`w-7 h-7 ${
                            learnedKeys.has(up!.k) ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                          }`}
                        />
                      </TactileKey>
                    </div>

                    {/* LEFT */}
                    <div className="col-start-1 row-start-2 w-full h-full p-0.5 flex items-center justify-center">
                      <TactileKey
                        btn={left!}
                        learned={learnedKeys.has(left!.k)}
                        editMode={editMode}
                        onTap={handleTap}
                        onLongPress={onLongPressKey}
                        hideDot
                        className="w-full h-full rounded-2xl !border-transparent !bg-transparent hover:!bg-[var(--bg-glass-subtle)]"
                      >
                        <ChevronLeft
                          className={`w-7 h-7 ${
                            learnedKeys.has(left!.k) ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                          }`}
                        />
                      </TactileKey>
                    </div>

                    {/* CENTER OK */}
                    <div className="col-start-2 row-start-2 w-full h-full flex items-center justify-center">
                      <TactileKey
                        btn={ok!}
                        learned={learnedKeys.has(ok!.k)}
                        editMode={editMode}
                        onTap={handleTap}
                        onLongPress={onLongPressKey}
                        hideDot
                        className={`w-[76px] h-[76px] aspect-square shrink-0 rounded-full text-sm font-bold tracking-wider ${
                          learnedKeys.has(ok!.k)
                            ? 'border-[#FF6700]/55 text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        <span>OK</span>
                      </TactileKey>
                    </div>

                    {/* RIGHT */}
                    <div className="col-start-3 row-start-2 w-full h-full p-0.5 flex items-center justify-center">
                      <TactileKey
                        btn={right!}
                        learned={learnedKeys.has(right!.k)}
                        editMode={editMode}
                        onTap={handleTap}
                        onLongPress={onLongPressKey}
                        hideDot
                        className="w-full h-full rounded-2xl !border-transparent !bg-transparent hover:!bg-[var(--bg-glass-subtle)]"
                      >
                        <ChevronRight
                          className={`w-7 h-7 ${
                            learnedKeys.has(right!.k) ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                          }`}
                        />
                      </TactileKey>
                    </div>

                    {/* DOWN */}
                    <div className="col-start-2 row-start-3 w-full h-full p-0.5 flex items-center justify-center">
                      <TactileKey
                        btn={down!}
                        learned={learnedKeys.has(down!.k)}
                        editMode={editMode}
                        onTap={handleTap}
                        onLongPress={onLongPressKey}
                        hideDot
                        className="w-full h-full rounded-2xl !border-transparent !bg-transparent hover:!bg-[var(--bg-glass-subtle)]"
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

            {/* Twin Vertical Rockers Flanking Home / Menu / Back */}
            {hasRockers ? (
              <div className="grid grid-cols-[1fr_0.82fr_1fr] gap-2.5 items-stretch">
                {/* Left VOL Rocker */}
                <div className="rounded-[26px] bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] p-1.5 flex flex-col items-center justify-between">
                  <TactileKey
                    btn={vup!}
                    learned={learnedKeys.has(vup!.k)}
                    editMode={editMode}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    className="w-full h-14 rounded-[20px]"
                  >
                    <Plus className="w-5 h-5" />
                  </TactileKey>
                  <span className="py-2 text-[11px] font-bold tracking-widest text-[var(--text-muted)]">
                    VOL
                  </span>
                  <TactileKey
                    btn={vdn!}
                    learned={learnedKeys.has(vdn!.k)}
                    editMode={editMode}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    className="w-full h-14 rounded-[20px]"
                  >
                    <Minus className="w-5 h-5" />
                  </TactileKey>
                </div>

                {/* Center Nav Column: Home / Menu / Back */}
                <div className="flex flex-col justify-between gap-2 py-0.5">
                  {home ? (
                    <TactileKey
                      btn={home}
                      learned={learnedKeys.has(home.k)}
                      editMode={editMode}
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="flex-1 min-h-[46px] rounded-2xl flex-col gap-0.5"
                    >
                      <Home className="w-[17px] h-[17px]" />
                      <span className="text-[9px] font-semibold tracking-wide">HOME</span>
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
                      className="flex-1 min-h-[46px] rounded-2xl flex-col gap-0.5"
                    >
                      <Menu className="w-[17px] h-[17px]" />
                      <span className="text-[9px] font-semibold tracking-wide">MENU</span>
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
                      className="flex-1 min-h-[46px] rounded-2xl flex-col gap-0.5"
                    >
                      <Undo2 className="w-[17px] h-[17px]" />
                      <span className="text-[9px] font-semibold tracking-wide">BACK</span>
                    </TactileKey>
                  ) : (
                    <div className="flex-1" />
                  )}
                </div>

                {/* Right CH / FOCUS Rocker */}
                <div className="rounded-[26px] bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] p-1.5 flex flex-col items-center justify-between">
                  <TactileKey
                    btn={cup!}
                    learned={learnedKeys.has(cup!.k)}
                    editMode={editMode}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    className="w-full h-14 rounded-[20px]"
                  >
                    <ChevronUp className="w-5 h-5" />
                  </TactileKey>
                  <span className="py-2 text-[11px] font-bold tracking-widest text-[var(--text-muted)]">
                    {remote.t === 'projector' ? 'FOC' : 'CH'}
                  </span>
                  <TactileKey
                    btn={cdn!}
                    learned={learnedKeys.has(cdn!.k)}
                    editMode={editMode}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    className="w-full h-14 rounded-[20px]"
                  >
                    <ChevronDown className="w-5 h-5" />
                  </TactileKey>
                </div>
              </div>
            ) : (
              (back || home || menu) && (
                <div className="grid grid-cols-3 gap-2.5">
                  {back && (
                    <TactileKey
                      btn={back}
                      learned={learnedKeys.has(back.k)}
                      editMode={editMode}
                      onTap={handleTap}
                      onLongPress={onLongPressKey}
                      className="h-12 rounded-2xl flex-col gap-0.5"
                    >
                      <Undo2 className="w-4 h-4" />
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
                      className="h-12 rounded-2xl flex-col gap-0.5"
                    >
                      <Home className="w-4 h-4" />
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
                      className="h-12 rounded-2xl flex-col gap-0.5"
                    >
                      <Menu className="w-4 h-4" />
                      <span className="text-[9px] font-semibold">MENU</span>
                    </TactileKey>
                  )}
                </div>
              )
            )}

            {/* Collapsible 0-9 Number Pad (Keeps D-Pad & Rockers visible without scrolling) */}
            {nums.length > 0 && (
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowNumpad((v) => !v)}
                  className={`w-full min-h-[44px] rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.98] ${
                    showNumpad
                      ? 'bg-[#FF6700]/12 border-[#FF6700]/35 text-[#FF6700]'
                      : 'bg-[var(--bg-glass-subtle)] border-[var(--border-glass)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Grid3x3 className="w-4 h-4" />
                  {showNumpad ? 'Hide Number Pad' : 'Show Number Pad (0–9)'}
                </button>
                {showNumpad && (
                  <div className="rounded-3xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] p-2.5">
                    <div className="grid grid-cols-3 gap-2">
                      {oneToNine.map((btn) => (
                        <TactileKey
                          key={btn.k}
                          btn={btn}
                          learned={learnedKeys.has(btn.k)}
                          editMode={editMode}
                          onTap={handleTap}
                          onLongPress={onLongPressKey}
                          className="h-[46px] rounded-xl text-[17px] font-semibold tabular-nums"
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
                          className="col-start-2 h-[46px] rounded-xl text-[17px] font-semibold tabular-nums"
                        >
                          <span>0</span>
                        </TactileKey>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Extra Preset / Custom Buttons Grid */}
            {extraButtons.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                {extraButtons.map((btn) => (
                  <TactileKey
                    key={btn.k}
                    btn={btn}
                    learned={learnedKeys.has(btn.k)}
                    editMode={editMode}
                    onTap={handleTap}
                    onLongPress={onLongPressKey}
                    className={`h-[56px] rounded-2xl px-2 ${
                      btn.c === 'pwr' && learnedKeys.has(btn.k)
                        ? '!bg-[#FF6700] !border-[#FF6700] !text-white'
                        : btn.c === 'ac' && learnedKeys.has(btn.k)
                        ? 'border-[#0B6BCB]/40 text-[#0B6BCB]'
                        : ''
                    }`}
                  />
                ))}
              </div>
            )}

            {/* Add Button Trigger */}
            <button
              type="button"
              onClick={() => onAddButton(remote)}
              className="w-full min-h-[44px] rounded-2xl border border-dashed border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[#FF6700] hover:border-[#FF6700]/60 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Custom Button
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
