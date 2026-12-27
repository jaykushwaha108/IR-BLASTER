import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Pencil,
  Play,
  PlaySquare,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { RemoteDevice, SceneItem, SceneStep } from '../types';
import { generateSceneId } from '../lib/presets';

interface ScenesViewProps {
  scenes: SceneItem[];
  remotes: RemoteDevice[];
  learnedKeys: Set<string>;
  runningSceneId: string | null;
  runningStepIndex: number;
  onRunScene: (scene: SceneItem) => void;
  onStopScene: () => void;
  onSaveScene: (scene: SceneItem) => Promise<boolean>;
  onDeleteScene: (sceneId: string) => void;
}

interface KeyOption {
  key: string;
  label: string;
  remoteId: string;
  remoteName: string;
  learned: boolean;
}

export const ScenesView: React.FC<ScenesViewProps> = ({
  scenes,
  remotes,
  learnedKeys,
  runningSceneId,
  runningStepIndex,
  onRunScene,
  onStopScene,
  onSaveScene,
  onDeleteScene,
}) => {
  const [editing, setEditing] = useState<SceneItem | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [stepsInput, setStepsInput] = useState<SceneStep[]>([]);
  const [selectedOption, setSelectedOption] = useState('');
  const [delayInput, setDelayInput] = useState('500');
  const [saving, setSaving] = useState(false);

  const keyOptions = useMemo<KeyOption[]>(() => {
    const out: KeyOption[] = [];
    for (const r of remotes) {
      for (const b of r.b) {
        out.push({
          key: b.k,
          label: b.l,
          remoteId: r.id,
          remoteName: r.n,
          learned: learnedKeys.has(b.k),
        });
      }
    }
    return out;
  }, [learnedKeys, remotes]);

  const openCreate = () => {
    const newScene: SceneItem = {
      id: generateSceneId(scenes.map((s) => s.id)),
      n: '',
      s: [],
    };
    setEditing(newScene);
    setNameInput('');
    setStepsInput([]);
    setSelectedOption(keyOptions[0]?.key || '');
    setDelayInput('500');
  };

  const openEdit = (scene: SceneItem) => {
    setEditing(scene);
    setNameInput(scene.n);
    setStepsInput([...scene.s]);
    setSelectedOption(keyOptions[0]?.key || '');
    setDelayInput('500');
  };

  const addStep = () => {
    const opt = keyOptions.find((o) => o.key === selectedOption);
    if (!opt) return;
    const delay = Math.min(10000, Math.max(0, parseInt(delayInput, 10) || 0));
    setStepsInput((prev) => [
      ...prev,
      {
        k: opt.key,
        l: `${opt.remoteName} · ${opt.label}`.slice(0, 24),
        rid: opt.remoteId,
        d: delay,
      },
    ]);
  };

  const moveStep = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= stepsInput.length) return;
    const copy = [...stepsInput];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    setStepsInput(copy);
  };

  const handleSave = async () => {
    if (!editing || !nameInput.trim() || stepsInput.length === 0) return;
    setSaving(true);
    const ok = await onSaveScene({
      id: editing.id,
      n: nameInput.trim().slice(0, 32),
      s: stepsInput,
    });
    setSaving(false);
    if (ok) {
      setEditing(null);
    }
  };

  return (
    <div className="px-4 pt-3 pb-24 space-y-4">
      <div className="flex items-center justify-between px-0.5">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Scenes</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Chain saved IR keys into one-tap macros
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="min-h-[44px] px-4 rounded-xl bg-[#FF6700] text-white text-sm font-semibold inline-flex items-center gap-1.5 active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Scene
        </button>
      </div>

      {scenes.length === 0 ? (
        <div className="glass-panel rounded-3xl p-8 text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-[#FF6700]/12 text-[#FF6700] flex items-center justify-center mb-4">
            <PlaySquare className="w-7 h-7" />
          </div>
          <h3 className="text-base font-semibold text-[var(--text-primary)] mb-1.5">
            No scenes created
          </h3>
          <p className="text-sm text-[var(--text-secondary)] max-w-[260px] mb-5 leading-relaxed">
            Create macros like &ldquo;Movie Night&rdquo; to turn on your TV, dim the lights, and switch inputs with one tap.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[44px] px-5 rounded-xl bg-[#FF6700] text-white text-sm font-semibold active:scale-95"
          >
            Create First Scene
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {scenes.map((scene) => {
            const isRunning = runningSceneId === scene.id;
            const totalMs = scene.s.reduce((acc, st) => acc + st.d, 0);
            return (
              <div key={scene.id} className="glass-panel rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {scene.n}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] tabular-nums mt-0.5">
                      {scene.s.length} {scene.s.length === 1 ? 'step' : 'steps'} · {(totalMs / 1000).toFixed(1)}s delay
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(scene)}
                      aria-label={`Edit ${scene.n}`}
                      className="min-h-[42px] min-w-[42px] rounded-xl bg-[var(--bg-glass-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteScene(scene.id)}
                      aria-label={`Delete ${scene.n}`}
                      className="min-h-[42px] min-w-[42px] rounded-xl bg-[var(--bg-glass-subtle)] text-red-500 hover:bg-red-500/10 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {isRunning ? (
                      <button
                        type="button"
                        onClick={onStopScene}
                        className="min-h-[42px] px-4 rounded-xl bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 active:scale-95"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        Stop
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRunScene(scene)}
                        disabled={runningSceneId !== null}
                        className="min-h-[42px] px-4 rounded-xl bg-[#FF6700] text-white text-xs font-semibold inline-flex items-center gap-1.5 active:scale-95 disabled:opacity-40"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Run
                      </button>
                    )}
                  </div>
                </div>

                {/* Step Sequence */}
                <div className="space-y-1.5 pt-1 border-t border-[var(--border-glass)]">
                  {scene.s.map((st, idx) => {
                    const active = isRunning && runningStepIndex === idx;
                    const done = isRunning && runningStepIndex > idx;
                    return (
                      <div
                        key={`${scene.id}-${idx}-${st.k}`}
                        className={`flex items-center justify-between text-xs px-2.5 py-2 rounded-xl transition-colors ${
                          active
                            ? 'bg-[#FF6700]/18 text-[#FF6700] font-semibold'
                            : done
                            ? 'text-[var(--text-muted)] line-through'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        <span className="truncate">
                          {idx + 1}. {st.l}
                        </span>
                        <span className="tabular-nums text-[11px] text-[var(--text-muted)] ml-2 shrink-0">
                          {st.d} ms
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Scene Editor Sheet */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-3">
          <div className="glass-panel w-full max-w-[440px] max-h-[88vh] flex flex-col rounded-3xl overflow-hidden bg-[var(--bg-surface-solid)]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-glass)]">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                {scenes.some((s) => s.id === editing.id) ? 'Edit Scene' : 'New Scene'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close scene editor"
                className="min-h-[40px] min-w-[40px] -mr-2 rounded-xl flex items-center justify-center text-[var(--text-muted)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <label className="block">
                <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Scene Name
                </span>
                <input
                  type="text"
                  maxLength={32}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g., Movie Night"
                  className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#FF6700]"
                />
              </label>

              {/* Add Step Controls */}
              <div className="p-3.5 rounded-2xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] space-y-3">
                <div className="text-xs font-semibold text-[var(--text-primary)]">Add Step</div>
                {keyOptions.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    Add a remote first to pick buttons for this scene.
                  </p>
                ) : (
                  <>
                    <select
                      value={selectedOption}
                      onChange={(e) => setSelectedOption(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl bg-[var(--bg-surface-solid)] border border-[var(--border-glass)] px-3 text-xs font-medium text-[var(--text-primary)]"
                    >
                      {keyOptions.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.remoteName} — {opt.label} ({opt.learned ? 'learned' : 'unassigned'})
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-2">
                      <label className="flex-1 flex items-center gap-2 rounded-xl bg-[var(--bg-surface-solid)] border border-[var(--border-glass)] px-3 min-h-[44px]">
                        <span className="text-xs text-[var(--text-muted)] shrink-0">Delay</span>
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          step={50}
                          value={delayInput}
                          onChange={(e) => setDelayInput(e.target.value)}
                          className="w-full bg-transparent text-sm tabular-nums text-[var(--text-primary)] focus:outline-none"
                        />
                        <span className="text-xs text-[var(--text-muted)]">ms</span>
                      </label>

                      <button
                        type="button"
                        onClick={addStep}
                        className="min-h-[44px] px-4 rounded-xl bg-[#FF6700] text-white text-xs font-semibold shrink-0 active:scale-95"
                      >
                        Add Step
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Steps List */}
              {stepsInput.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[var(--text-secondary)]">
                    Sequence ({stepsInput.length})
                  </div>
                  {stepsInput.map((st, idx) => (
                    <div
                      key={`${idx}-${st.k}`}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)]"
                    >
                      <div className="flex flex-col">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveStep(idx, -1)}
                          aria-label="Move step up"
                          className="p-0.5 text-[var(--text-muted)] disabled:opacity-25"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === stepsInput.length - 1}
                          onClick={() => moveStep(idx, 1)}
                          aria-label="Move step down"
                          className="p-0.5 text-[var(--text-muted)] disabled:opacity-25"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {idx + 1}. {st.l}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                          {st.k} · {st.d} ms
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStepsInput((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove step"
                        className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-red-500 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-[var(--border-glass)] grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] text-sm font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || !nameInput.trim() || stepsInput.length === 0}
                onClick={() => {
                  void handleSave();
                }}
                className="min-h-[46px] rounded-xl bg-[#FF6700] text-sm font-semibold text-white disabled:opacity-40"
              >
                {saving ? 'Saving...' : 'Save Scene'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
