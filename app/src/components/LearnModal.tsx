import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Radio, RotateCcw, Send, Trash2, X } from 'lucide-react';
import { LastCapturedResponse, RemoteButton } from '../types';
import { armDemoLearnSignal } from '../lib/api';

interface LearnModalProps {
  button: RemoteButton;
  alreadyLearned: boolean;
  demoMode: boolean;
  onPollLast: () => Promise<LastCapturedResponse>;
  onTestLast: (raw: boolean) => Promise<void>;
  onSaveCode: (key: string, raw: boolean) => Promise<boolean>;
  onDeleteCode: (key: string) => Promise<boolean>;
  onClose: () => void;
}

const TIMEOUT_SECONDS = 30;

export const LearnModal: React.FC<LearnModalProps> = ({
  button,
  alreadyLearned,
  demoMode,
  onPollLast,
  onTestLast,
  onSaveCode,
  onDeleteCode,
  onClose,
}) => {
  const [phase, setPhase] = useState<'listening' | 'captured' | 'timeout'>('listening');
  const [secondsLeft, setSecondsLeft] = useState(TIMEOUT_SECONDS);
  const [captured, setCaptured] = useState<LastCapturedResponse | null>(null);
  const [saveRaw, setSaveRaw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);

  const baselineSeqRef = useRef<number | null>(null);
  const activeRef = useRef(true);
  const attemptRef = useRef(0);
  const cleanupTimerRef = useRef<(() => void) | null>(null);

  const startListening = useCallback(() => {
    if (cleanupTimerRef.current) {
      cleanupTimerRef.current();
      cleanupTimerRef.current = null;
    }
    attemptRef.current += 1;
    const myAttempt = attemptRef.current;
    baselineSeqRef.current = null;
    setCaptured(null);
    setSecondsLeft(TIMEOUT_SECONDS);
    setPhase('listening');

    if (demoMode) {
      armDemoLearnSignal();
    }

    const countdown = window.setInterval(() => {
      if (!activeRef.current || attemptRef.current !== myAttempt) return;
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(countdown);
          setPhase('timeout');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    let pollTimer = 0;
    const poll = async () => {
      if (!activeRef.current || attemptRef.current !== myAttempt) return;
      try {
        const res = await onPollLast();
        if (!activeRef.current || attemptRef.current !== myAttempt) return;

        if (baselineSeqRef.current === null) {
          baselineSeqRef.current = res.seq;
        } else if (res.seq !== baselineSeqRef.current && res.code) {
          window.clearInterval(countdown);
          setCaptured(res);
          setSaveRaw(res.code.Protocol === 'RAW');
          setPhase('captured');
          return;
        }
      } catch {
        // Keep polling gracefully on transient timeout
      }
      if (activeRef.current && attemptRef.current === myAttempt) {
        pollTimer = window.setTimeout(() => {
          void poll();
        }, 800);
      }
    };

    pollTimer = window.setTimeout(() => {
      void poll();
    }, 150);

    const stop = () => {
      window.clearInterval(countdown);
      window.clearTimeout(pollTimer);
    };
    cleanupTimerRef.current = stop;
    return stop;
  }, [demoMode, onPollLast]);

  useEffect(() => {
    activeRef.current = true;
    startListening();
    return () => {
      activeRef.current = false;
      if (cleanupTimerRef.current) {
        cleanupTimerRef.current();
        cleanupTimerRef.current = null;
      }
    };
  }, [startListening]);

  const handleTest = async () => {
    setTesting(true);
    try {
      await onTestLast(saveRaw);
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setBusy(true);
    const ok = await onSaveCode(button.k, saveRaw);
    setBusy(false);
    if (ok) onClose();
  };

  const handleDelete = async () => {
    setBusy(true);
    const ok = await onDeleteCode(button.k);
    setBusy(false);
    if (ok) onClose();
  };

  const code = captured?.code;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-3">
      <div className="glass-panel w-full max-w-[420px] rounded-3xl p-5 bg-[var(--bg-surface-solid)] space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-[var(--text-primary)] truncate">
              Learn &ldquo;{button.l}&rdquo;
            </h3>
            <p className="text-xs font-mono text-[var(--text-muted)] mt-0.5">
              Key: {button.k}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close learn modal"
            className="min-h-[40px] min-w-[40px] -mr-1.5 -mt-1 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Listening State */}
        {phase === 'listening' && (
          <div className="flex flex-col items-center py-5">
            <div className="relative w-32 h-32 flex items-center justify-center mb-4">
              <span className="radar-ring absolute inset-0 rounded-full border-2 border-[#FF6700]/60" />
              <span className="radar-ring-delay-1 absolute inset-0 rounded-full border-2 border-[#FF6700]/45" />
              <span className="radar-ring-delay-2 absolute inset-0 rounded-full border-2 border-[#FF6700]/30" />
              <div className="relative z-10 w-16 h-16 rounded-full bg-[#FF6700]/16 text-[#FF6700] flex items-center justify-center">
                <Radio className="w-8 h-8" />
              </div>
            </div>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Point remote at ESP8266 and press button
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1 tabular-nums">
              {demoMode ? 'Simulating IR capture...' : 'Polling /api/last'} · {secondsLeft}s left
            </p>
          </div>
        )}

        {/* Timeout State */}
        {phase === 'timeout' && (
          <div className="text-center py-5 space-y-3">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              No IR signal detected
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Hold your physical remote closer to the receiver and try again.
            </p>
            <button
              type="button"
              onClick={startListening}
              className="min-h-[44px] px-5 rounded-xl bg-[#FF6700] text-white text-sm font-semibold inline-flex items-center gap-2 active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              Try Again
            </button>
          </div>
        )}

        {/* Captured Signal Details */}
        {phase === 'captured' && code && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#FF6700]">
                <Check className="w-4 h-4" />
                Signal Captured
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="block text-[var(--text-muted)]">Protocol</span>
                  <span className="font-mono font-semibold text-[var(--text-primary)]">
                    {code.Protocol}
                  </span>
                </div>
                {'Raw' in code ? (
                  <div>
                    <span className="block text-[var(--text-muted)]">Frequency</span>
                    <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                      {code.Freq} kHz ({code.Raw.length} timings)
                    </span>
                  </div>
                ) : (
                  <div>
                    <span className="block text-[var(--text-muted)]">Bits</span>
                    <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                      {code.Bits}
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[var(--border-glass)]">
                <span className="block text-[11px] text-[var(--text-muted)] mb-0.5">
                  {'Raw' in code ? 'Raw Timings Preview' : 'Data'}
                </span>
                <div className="font-mono text-xs text-[var(--text-primary)] break-all">
                  {'Raw' in code
                    ? `[${code.Raw.slice(0, 12).join(', ')}${code.Raw.length > 12 ? ', ...' : ''}]`
                    : code.Data}
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveRaw}
                onChange={(e) => setSaveRaw(e.target.checked)}
                className="w-4 h-4 accent-[#FF6700]"
              />
              Save as Raw Timings (raw=1)
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  void handleTest();
                }}
                disabled={testing || busy}
                className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5 text-[#FF6700]" />
                {testing ? 'Sending...' : 'Test Signal'}
              </button>

              <button
                type="button"
                onClick={startListening}
                disabled={busy}
                className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] text-xs font-semibold text-[var(--text-secondary)] inline-flex items-center justify-center gap-1.5 active:scale-95"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Try Again
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                void handleSave();
              }}
              disabled={busy}
              className="w-full min-h-[48px] rounded-xl bg-[#FF6700] text-white text-sm font-semibold active:scale-[0.98] disabled:opacity-50"
            >
              {busy ? 'Saving...' : 'Save Code'}
            </button>
          </div>
        )}

        {/* Footer Actions: Clear / Delete if already mapped */}
        <div className="flex items-center gap-2.5 pt-1 border-t border-[var(--border-glass)]">
          {alreadyLearned && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                void handleDelete();
              }}
              className="min-h-[44px] flex-1 rounded-xl bg-red-500/12 text-red-500 text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear / Delete Code
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className={`min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] text-xs font-semibold text-[var(--text-secondary)] px-4 ${
              alreadyLearned ? '' : 'w-full'
            }`}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
