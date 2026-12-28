import { useCallback, useEffect, useRef, useState } from 'react';
import { Moon, RefreshCw, Sun, Wifi, WifiOff, X } from 'lucide-react';
import {
  ACState,
  ApplianceType,
  DEFAULT_AC_STATE,
  ESPStatus,
  LayoutData,
  RemoteButton,
  RemoteDevice,
  STORAGE_KEYS,
  SceneItem,
  TabId,
  ThemeMode,
  ToastItem,
} from './types';
import {
  AuthRequiredError,
  DEMO_AC_VENDORS,
  LayoutLimitError,
  deleteButtonCode,
  getACVendors,
  getCodes,
  getInitialBaseUrl,
  getLast,
  getLayout,
  getStatus,
  pressButton,
  saveLastCode,
  saveLayout,
  sendACCommand,
  sendLastCode,
  setAuthPassword,
} from './lib/api';
import {
  compactLayoutForESP,
  createPresetRemote,
  loadCachedLayout,
  makeCustomButtonKey,
  saveCachedLayout,
} from './lib/presets';
import { BottomNav } from './components/BottomNav';
import { HomeView } from './components/HomeView';
import { RemoteView } from './components/RemoteView';
import { ACView } from './components/ACView';
import { ScenesView } from './components/ScenesView';
import { SettingsView } from './components/SettingsView';
import { LearnModal } from './components/LearnModal';
import {
  AuthPasswordModal,
  ButtonActionSheet,
  ButtonLabelModal,
  ConfirmModal,
  CustomRemoteModal,
  RenameRemoteModal,
  WifiConnectModal,
} from './components/Modals';
import { connectToEspWifi, openDeviceWifiSettings } from './lib/wifiPlugin';

function loadInitialTheme(): ThemeMode {
  try {
    const t = localStorage.getItem(STORAGE_KEYS.theme);
    if (t === 'light' || t === 'dark') return t;
  } catch {
    // Ignore
  }
  return 'dark';
}

function loadInitialDemoMode(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.demoMode) === '1';
  } catch {
    return false;
  }
}

function loadInitialACState(): ACState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.acState);
    if (raw) {
      return { ...DEFAULT_AC_STATE, ...(JSON.parse(raw) as Partial<ACState>) };
    }
  } catch {
    // Ignore
  }
  return { ...DEFAULT_AC_STATE };
}

function triggerHaptic(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(15);
    }
  } catch {
    // Safe no-op
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);
  const [activeTab, setActiveTab] = useState<TabId>('remotes');
  const [baseUrl] = useState<string>(getInitialBaseUrl);
  const [demoMode, setDemoMode] = useState<boolean>(loadInitialDemoMode);

  const [connected, setConnected] = useState(false);
  const [checking, setChecking] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [status, setStatus] = useState<ESPStatus | null>(null);

  const [layout, setLayout] = useState<LayoutData>(() => loadCachedLayout());
  const [learnedKeys, setLearnedKeys] = useState<Set<string>>(new Set());
  const [openRemoteId, setOpenRemoteId] = useState<string | null>(null);

  const [acState, setAcState] = useState<ACState>(loadInitialACState);
  const [vendors, setVendors] = useState<string[]>(DEMO_AC_VENDORS);
  const [loadingVendors, setLoadingVendors] = useState(false);

  // Scene runner state
  const [runningSceneId, setRunningSceneId] = useState<string | null>(null);
  const [runningStepIndex, setRunningStepIndex] = useState<number>(-1);
  const sceneAbortRef = useRef(false);

  // IR emitter LED flash counter
  const [irFlashKey, setIrFlashKey] = useState(0);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(1);
  const syncInFlightRef = useRef(false);
  const lastSyncAtRef = useRef(0);

  // Modal states
  const [learnTarget, setLearnTarget] = useState<RemoteButton | null>(null);
  const [customBuilderRoom, setCustomBuilderRoom] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<RemoteDevice | null>(null);
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<RemoteDevice | null>(null);
  const [actionSheetTarget, setActionSheetTarget] = useState<{
    remote: RemoteDevice;
    button: RemoteButton;
  } | null>(null);
  const [buttonEditTarget, setButtonEditTarget] = useState<{
    mode: 'add' | 'edit';
    remote: RemoteDevice;
    button?: RemoteButton;
    keyPreview: string;
  } | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [wifiModalOpen, setWifiModalOpen] = useState(false);
  const retryAfterAuthRef = useRef<(() => Promise<void>) | null>(null);

  const notify = useCallback((message: string, kind: ToastItem['kind'] = 'info') => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-2), { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  const flashIR = useCallback(() => {
    setIrFlashKey((k) => k + 1);
    triggerHaptic();
  }, []);

  // Apply dual-theme class & meta theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#0D1015' : '#F2F4F8');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  // Persist AC state locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.acState, JSON.stringify(acState));
    } catch {
      // Ignore
    }
  }, [acState]);

  const apiOpts = useCallback(() => ({ baseUrl, demoMode }), [baseUrl, demoMode]);

  const handleApiError = useCallback(
    (err: unknown, retryFn?: () => Promise<void>) => {
      if (err instanceof AuthRequiredError) {
        retryAfterAuthRef.current = retryFn ?? null;
        setAuthModalOpen(true);
        notify('Password required to access IR BLASTER', 'error');
        return;
      }
      if (err instanceof LayoutLimitError) {
        notify(err.message, 'error');
        return;
      }
      const msg = err instanceof Error ? err.message : 'Connection failed';
      notify(msg, 'error');
    },
    [notify]
  );

  // Sequential ESP8266-safe sync (avoids hammering low-RAM single-threaded HTTP server)
  const syncWithDevice = useCallback(
    async (
      optsOverride?: { baseUrl: string; demoMode: boolean },
      options?: { showToast?: boolean; forcePull?: boolean }
    ) => {
      const opts = optsOverride ?? apiOpts();
      const showToast = Boolean(options?.showToast);
      const forcePull = Boolean(options?.forcePull);

      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      lastSyncAtRef.current = Date.now();

      if (showToast) {
        setSyncing(true);
      } else {
        setChecking(true);
      }

      try {
        const st = await getStatus(opts);
        setStatus(st);
        setConnected(true);
        setBannerDismissed(false);

        // Fetch layout first, then codes sequentially to keep ESP8266 RAM spikes minimal
        let pulledLayout: LayoutData | null = null;
        let pulledCodes: string[] | null = null;

        try {
          pulledLayout = await getLayout(opts);
        } catch (err) {
          if (err instanceof AuthRequiredError) throw err;
        }

        try {
          pulledCodes = await getCodes(opts);
        } catch (err) {
          if (err instanceof AuthRequiredError) throw err;
        }

        if (pulledCodes) {
          setLearnedKeys(new Set(pulledCodes));
        }

        if (pulledLayout) {
          const hasEspData =
            pulledLayout.remotes.length > 0 || pulledLayout.scenes.length > 0;
          if (forcePull || hasEspData) {
            const compact = compactLayoutForESP(pulledLayout);
            saveCachedLayout(compact);
            setLayout(compact);
          }
        }

        if (showToast) {
          const rCount = pulledLayout?.remotes.length ?? 0;
          const kCount = pulledCodes?.length ?? 0;
          if (pulledLayout && (rCount > 0 || pulledLayout.scenes.length > 0)) {
            notify(`Synced ${rCount} remotes · ${kCount} codes`, 'success');
          } else if (kCount > 0) {
            notify(`Synced ${kCount} learned codes`, 'success');
          } else {
            notify('Connected — no saved setup on ESP yet', 'info');
          }
        }
      } catch (err) {
        if (err instanceof AuthRequiredError) {
          setConnected(false);
          retryAfterAuthRef.current = () => syncWithDevice(opts, options);
          setAuthModalOpen(true);
        } else {
          setConnected(false);
          setStatus(null);
          if (showToast) {
            notify('Connect to "IR BLASTER" WiFi to sync', 'error');
          }
        }
      } finally {
        syncInFlightRef.current = false;
        setChecking(false);
        setSyncing(false);
      }
    },
    [apiOpts, notify]
  );

  const handlePushSync = useCallback(async () => {
    setSyncing(true);
    try {
      const compact = compactLayoutForESP(layout);
      await saveLayout(apiOpts(), compact);
      setLayout(compact);
      notify(
        `Saved ${compact.remotes.length} remotes to ESP (${JSON.stringify(compact).length} B)`,
        'success'
      );
    } catch (err) {
      if (err instanceof LayoutLimitError) {
        notify(err.message, 'error');
      } else if (err instanceof AuthRequiredError) {
        handleApiError(err, handlePushSync);
      } else {
        notify('Connect to "IR BLASTER" WiFi to push', 'error');
      }
    } finally {
      setSyncing(false);
    }
  }, [apiOpts, handleApiError, layout, notify]);

  const loadVendors = useCallback(async () => {
    setLoadingVendors(true);
    try {
      const list = await getACVendors(apiOpts());
      setVendors(list);
      setAcState((prev) =>
        list.includes(prev.Vendor) ? prev : { ...prev, Vendor: list[0] || 'DAIKIN' }
      );
    } catch {
      // Keep fallback vendor list silently when offline
    } finally {
      setLoadingVendors(false);
    }
  }, [apiOpts]);

  useEffect(() => {
    void syncWithDevice({ baseUrl, demoMode });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseUrl, demoMode]);

  useEffect(() => {
    const onResume = () => {
      if (
        document.visibilityState === 'visible' &&
        !demoMode &&
        Date.now() - lastSyncAtRef.current > 4000
      ) {
        void syncWithDevice({ baseUrl, demoMode: false });
      }
    };
    document.addEventListener('visibilitychange', onResume);
    return () => document.removeEventListener('visibilitychange', onResume);
  }, [baseUrl, demoMode, syncWithDevice]);

  useEffect(() => {
    if (activeTab === 'ac' && (connected || demoMode)) {
      void loadVendors();
    }
  }, [activeTab, connected, demoMode, loadVendors]);

  const persistLayout = useCallback(
    async (next: LayoutData, successMsg?: string): Promise<boolean> => {
      const compact = compactLayoutForESP(next);
      try {
        await saveLayout(apiOpts(), compact);
        setLayout(compact);
        if (successMsg) notify(successMsg, 'success');
        return true;
      } catch (err) {
        if (err instanceof LayoutLimitError) {
          notify(err.message, 'error');
          return false;
        }
        if (err instanceof AuthRequiredError) {
          handleApiError(err, async () => {
            await persistLayout(compact, successMsg);
          });
          return false;
        }
        // Keep cached locally if offline
        saveCachedLayout(compact);
        setLayout(compact);
        notify('Saved on phone (Push to sync later)', 'info');
        return true;
      }
    },
    [apiOpts, handleApiError, notify]
  );

  const handleToggleDemoMode = useCallback(
    (enabled: boolean) => {
      setDemoMode(enabled);
      try {
        localStorage.setItem(STORAGE_KEYS.demoMode, enabled ? '1' : '0');
      } catch {
        // Ignore
      }
      setBannerDismissed(false);
      notify(enabled ? 'Demo Mode enabled' : 'Switched to Live IR BLASTER', 'info');
    },
    [notify]
  );

  const handlePressButton = useCallback(
    async (btn: RemoteButton) => {
      flashIR();
      try {
        await pressButton(apiOpts(), btn.k);
      } catch (err) {
        handleApiError(err, () => handlePressButton(btn));
      }
    },
    [apiOpts, flashIR, handleApiError]
  );

  const handleQuickAdd = useCallback(
    (type: ApplianceType, room: string) => {
      const remote = createPresetRemote(type, layout, room);
      const next: LayoutData = {
        ...layout,
        remotes: [...layout.remotes, remote],
      };
      void persistLayout(next, `Added ${remote.n}`);
    },
    [layout, persistLayout]
  );

  const handleCreateCustomRemote = useCallback(
    (name: string, room: string, options: { dp: boolean; rk: boolean }) => {
      const remote = createPresetRemote('custom', layout, room, name, options);
      const next: LayoutData = {
        ...layout,
        remotes: [...layout.remotes, remote],
      };
      void persistLayout(next, `Created ${remote.n}`).then((ok) => {
        if (ok) {
          setCustomBuilderRoom(null);
          setOpenRemoteId(remote.id);
        }
      });
    },
    [layout, persistLayout]
  );

  const handleQuickPower = useCallback(
    (remote: RemoteDevice) => {
      const powerBtn = remote.b.find((b) => b.r === 'pwr' || b.c === 'pwr');
      if (!powerBtn) {
        setOpenRemoteId(remote.id);
        return;
      }
      if (learnedKeys.has(powerBtn.k)) {
        void handlePressButton(powerBtn);
      } else {
        setLearnTarget(powerBtn);
      }
    },
    [handlePressButton, learnedKeys]
  );

  const handleRenameRemote = useCallback(
    (remoteId: string, name: string, room: string) => {
      const next: LayoutData = {
        ...layout,
        remotes: layout.remotes.map((r) => (r.id === remoteId ? { ...r, n: name, rm: room } : r)),
      };
      void persistLayout(next, 'Remote updated').then((ok) => {
        if (ok) setRenameTarget(null);
      });
    },
    [layout, persistLayout]
  );

  const handleConfirmDeleteRemote = useCallback(async () => {
    const target = deleteConfirmTarget;
    if (!target) return;
    setDeleteConfirmTarget(null);

    const keysToDelete = target.b.filter((b) => learnedKeys.has(b.k)).map((b) => b.k);
    for (const k of keysToDelete) {
      try {
        await deleteButtonCode(apiOpts(), k);
      } catch {
        // Continue deleting remaining codes
      }
    }

    setLearnedKeys((prev) => {
      const copy = new Set(prev);
      for (const k of keysToDelete) copy.delete(k);
      return copy;
    });

    const next: LayoutData = {
      ...layout,
      remotes: layout.remotes.filter((r) => r.id !== target.id),
      scenes: layout.scenes.map((sc) => ({
        ...sc,
        s: sc.s.filter((st) => !target.b.some((b) => b.k === st.k)),
      })),
    };

    if (openRemoteId === target.id) setOpenRemoteId(null);
    await persistLayout(next, `Deleted ${target.n}`);
  }, [apiOpts, deleteConfirmTarget, layout, learnedKeys, openRemoteId, persistLayout]);

  const handleSaveCode = useCallback(
    async (key: string, raw: boolean): Promise<boolean> => {
      try {
        await saveLastCode(apiOpts(), key, raw);
        setLearnedKeys((prev) => new Set(prev).add(key));
        notify(`Saved IR code (${key})`, 'success');
        return true;
      } catch (err) {
        handleApiError(err);
        return false;
      }
    },
    [apiOpts, handleApiError, notify]
  );

  const handleDeleteCode = useCallback(
    async (key: string): Promise<boolean> => {
      try {
        await deleteButtonCode(apiOpts(), key);
        setLearnedKeys((prev) => {
          const copy = new Set(prev);
          copy.delete(key);
          return copy;
        });
        notify(`Cleared code (${key})`, 'info');
        return true;
      } catch (err) {
        handleApiError(err);
        return false;
      }
    },
    [apiOpts, handleApiError, notify]
  );

  const handleTestLast = useCallback(
    async (raw: boolean) => {
      flashIR();
      try {
        await sendLastCode(apiOpts(), raw);
        notify('Signal sent', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [apiOpts, flashIR, handleApiError, notify]
  );

  const handleMoveButton = useCallback(
    (remote: RemoteDevice, index: number, direction: -1 | 1) => {
      const nextIdx = index + direction;
      if (nextIdx < 0 || nextIdx >= remote.b.length) return;
      const buttons = [...remote.b];
      [buttons[index], buttons[nextIdx]] = [buttons[nextIdx], buttons[index]];
      const next: LayoutData = {
        ...layout,
        remotes: layout.remotes.map((r) => (r.id === remote.id ? { ...r, b: buttons } : r)),
      };
      void persistLayout(next);
    },
    [layout, persistLayout]
  );

  const handleDeleteButton = useCallback(
    async (remote: RemoteDevice, btn: RemoteButton) => {
      if (learnedKeys.has(btn.k)) {
        try {
          await deleteButtonCode(apiOpts(), btn.k);
        } catch {
          // Best-effort
        }
        setLearnedKeys((prev) => {
          const copy = new Set(prev);
          copy.delete(btn.k);
          return copy;
        });
      }
      const next: LayoutData = {
        ...layout,
        remotes: layout.remotes.map((r) =>
          r.id === remote.id ? { ...r, b: r.b.filter((b) => b.k !== btn.k) } : r
        ),
      };
      await persistLayout(next, `Removed ${btn.l}`);
    },
    [apiOpts, layout, learnedKeys, persistLayout]
  );

  const handleSaveButtonLabel = useCallback(
    (label: string) => {
      if (!buttonEditTarget) return;
      const { mode, remote, button, keyPreview } = buttonEditTarget;

      let nextButtons: RemoteButton[];
      if (mode === 'add') {
        nextButtons = [...remote.b, { k: keyPreview, l: label, r: 'custom' }];
      } else if (button) {
        nextButtons = remote.b.map((b) => (b.k === button.k ? { ...b, l: label } : b));
      } else {
        setButtonEditTarget(null);
        return;
      }

      const next: LayoutData = {
        ...layout,
        remotes: layout.remotes.map((r) => (r.id === remote.id ? { ...r, b: nextButtons } : r)),
      };

      void persistLayout(next, mode === 'add' ? `Added ${label}` : 'Button renamed').then((ok) => {
        if (ok) setButtonEditTarget(null);
      });
    },
    [buttonEditTarget, layout, persistLayout]
  );

  const sendAC = useCallback(
    async (nextState: ACState) => {
      setAcState(nextState);
      flashIR();
      try {
        await sendACCommand(apiOpts(), nextState);
      } catch (err) {
        handleApiError(err, () => sendAC(nextState));
      }
    },
    [apiOpts, flashIR, handleApiError]
  );

  const handleACUpdate = useCallback(
    (patch: Partial<ACState>) => {
      const nextState = { ...acState, ...patch };
      void sendAC(nextState);
    },
    [acState, sendAC]
  );

  const handleACPower = useCallback(
    (power: boolean) => {
      const nextState = { ...acState, Power: power };
      void sendAC(nextState);
      notify(`AC ${power ? 'ON' : 'OFF'} · ${nextState.Vendor}`, 'info');
    },
    [acState, notify, sendAC]
  );

  const handleSaveScene = useCallback(
    async (scene: SceneItem): Promise<boolean> => {
      const exists = layout.scenes.some((s) => s.id === scene.id);
      const next: LayoutData = {
        ...layout,
        scenes: exists
          ? layout.scenes.map((s) => (s.id === scene.id ? scene : s))
          : [...layout.scenes, scene],
      };
      return persistLayout(next, exists ? 'Scene updated' : 'Scene created');
    },
    [layout, persistLayout]
  );

  const handleDeleteScene = useCallback(
    (sceneId: string) => {
      const next: LayoutData = {
        ...layout,
        scenes: layout.scenes.filter((s) => s.id !== sceneId),
      };
      void persistLayout(next, 'Scene deleted');
    },
    [layout, persistLayout]
  );

  const handleRunScene = useCallback(
    async (scene: SceneItem) => {
      if (scene.s.length === 0) return;
      sceneAbortRef.current = false;
      setRunningSceneId(scene.id);
      for (let i = 0; i < scene.s.length; i++) {
        if (sceneAbortRef.current) break;
        setRunningStepIndex(i);
        const step = scene.s[i];
        flashIR();
        try {
          await pressButton(apiOpts(), step.k);
        } catch (err) {
          handleApiError(err);
          break;
        }
        if (i < scene.s.length - 1 && step.d > 0 && !sceneAbortRef.current) {
          await new Promise<void>((resolve) => {
            const t = window.setTimeout(resolve, step.d);
            const checker = window.setInterval(() => {
              if (sceneAbortRef.current) {
                window.clearTimeout(t);
                window.clearInterval(checker);
                resolve();
              }
            }, 80);
            window.setTimeout(() => window.clearInterval(checker), step.d + 100);
          });
        }
      }
      setRunningSceneId(null);
      setRunningStepIndex(-1);
      if (!sceneAbortRef.current) {
        notify(`Finished "${scene.n}"`, 'success');
      }
    },
    [apiOpts, flashIR, handleApiError, notify]
  );

  const handleImportBackup = useCallback(
    async (importedLayout: LayoutData, importedAC?: ACState): Promise<boolean> => {
      const ok = await persistLayout(importedLayout, 'Backup imported');
      if (ok && importedAC) {
        setAcState({ ...DEFAULT_AC_STATE, ...importedAC });
      }
      return ok;
    },
    [persistLayout]
  );

  const handleConnectEspWifi = useCallback(
    async (ssid: string, password: string) => {
      try {
        const res = await connectToEspWifi(ssid, password);
        if (res.connected) {
          if (demoMode) {
            setDemoMode(false);
            try {
              localStorage.setItem(STORAGE_KEYS.demoMode, '0');
            } catch {
              // Ignore
            }
          }
          await syncWithDevice({ baseUrl, demoMode: false }, { showToast: true, forcePull: true });
          setWifiModalOpen(false);
          return;
        }
        if (res.cancelled) {
          notify('WiFi connection cancelled or timed out', 'error');
          return;
        }
        if (res.openedSettings) {
          notify('Select "IR Blaster" in WiFi Settings, then return to app', 'info');
          return;
        }
        if (res.webFallback) {
          await syncWithDevice({ baseUrl, demoMode: false }, { showToast: true });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not connect to ESP WiFi';
        notify(msg, 'error');
      }
    },
    [baseUrl, demoMode, notify, syncWithDevice]
  );

  const handleOpenPhoneWifi = useCallback(async () => {
    try {
      const opened = await openDeviceWifiSettings();
      if (!opened) {
        notify('Open WiFi Settings on your phone and join "IR Blaster"', 'info');
      }
    } catch {
      notify('Could not open WiFi Settings', 'error');
    }
  }, [notify]);

  const handleAuthSubmit = (password: string) => {
    setAuthPassword(password);
    setAuthModalOpen(false);
    const retry = retryAfterAuthRef.current;
    retryAfterAuthRef.current = null;
    if (retry) {
      void retry();
    } else {
      void syncWithDevice();
    }
  };

  const openRemote = openRemoteId
    ? layout.remotes.find((r) => r.id === openRemoteId) ?? null
    : null;

  const headerTitle =
    activeTab === 'remotes'
      ? openRemote
        ? 'Remote'
        : 'Mi IR Remote'
      : activeTab === 'ac'
      ? 'AC Auto'
      : activeTab === 'scenes'
      ? 'Scenes'
      : 'Settings';

  const showOfflineBanner = !demoMode && !connected && !checking && !bannerDismissed;

  return (
    <div className="app-backdrop min-h-screen w-full flex justify-center">
      {/* Max-width 480px centered phone shell on desktop, full-bleed on phones */}
      <div className="relative w-full max-w-[480px] min-h-screen flex flex-col bg-[var(--bg-canvas)] sm:border-x sm:border-[var(--border-glass)]">
        {/* Top App Bar with one-tap Sync button */}
        <header className="glass-panel sticky top-0 z-30 border-t-0 border-x-0 px-4 h-14 flex items-center justify-between gap-2 pt-safe">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              key={irFlashKey}
              title="IR Blaster LED"
              className={`w-2.5 h-2.5 rounded-full shrink-0 bg-[#FF6700] ${
                irFlashKey > 0
                  ? 'animate-ir-flash'
                  : demoMode
                  ? 'opacity-80'
                  : connected
                  ? 'opacity-95'
                  : 'opacity-25'
              }`}
            />
            <span className="text-base font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap truncate">
              {headerTitle}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setWifiModalOpen(true)}
              aria-label="ESP WiFi connection status"
              title="Tap to connect to ESP8266 WiFi"
              className={`min-h-[36px] px-2.5 rounded-xl border inline-flex items-center gap-1.5 text-[11px] font-semibold active:scale-95 transition whitespace-nowrap ${
                connected
                  ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-500'
                  : demoMode
                  ? 'bg-amber-500/12 border-amber-500/30 text-amber-500'
                  : 'bg-red-500/12 border-red-500/30 text-red-500'
              }`}
            >
              {connected || demoMode ? (
                <Wifi className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{connected ? 'Connected' : demoMode ? 'Demo' : 'Disconnected'}</span>
            </button>
            <button
              type="button"
              disabled={syncing || checking}
              onClick={() => void syncWithDevice(undefined, { showToast: true, forcePull: true })}
              aria-label="Sync setup from ESP8266"
              title="Sync saved remotes and learned codes from ESP8266"
              className="min-h-[36px] min-w-[36px] px-2.5 rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] inline-flex items-center justify-center gap-1 text-xs font-semibold text-[var(--text-primary)] active:scale-95 disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#FF6700] ${syncing || checking ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-95"
            >
              {theme === 'dark' ? (
                <Sun className="w-[18px] h-[18px]" />
              ) : (
                <Moon className="w-[18px] h-[18px]" />
              )}
            </button>
          </div>
        </header>

        {/* Unreachable ESP8266 Banner */}
        {showOfflineBanner && (
          <div className="mx-4 mt-3 p-3 rounded-2xl glass-panel flex items-center gap-3">
            <button
              type="button"
              onClick={() => setWifiModalOpen(true)}
              aria-label="Connect to ESP WiFi"
              className="w-9 h-9 rounded-xl bg-red-500/15 text-red-500 flex items-center justify-center shrink-0 active:scale-95"
            >
              <WifiOff className="w-4 h-4" />
            </button>
            <div className="flex-1 min-w-0" onClick={() => setWifiModalOpen(true)}>
              <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                ESP8266 Disconnected
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                Tap WiFi to connect &ldquo;IR Blaster&rdquo;
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWifiModalOpen(true)}
              className="min-h-[34px] px-3 rounded-xl bg-[#FF6700] text-white text-xs font-semibold whitespace-nowrap shrink-0 active:scale-95"
            >
              Connect
            </button>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss banner"
              className="min-h-[34px] min-w-[28px] flex items-center justify-center text-[var(--text-muted)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active Demo Mode subtle strip */}
        {demoMode && (
          <div className="mx-4 mt-2.5 px-3.5 py-2 rounded-xl bg-amber-500/12 border border-amber-500/25 flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-amber-600 dark:text-amber-400">
              Demo Mode active
            </span>
            <button
              type="button"
              onClick={() => handleToggleDemoMode(false)}
              className="font-semibold text-[var(--text-primary)] underline underline-offset-2 whitespace-nowrap"
            >
              Switch Live
            </button>
          </div>
        )}

        {/* Active View Content */}
        <main className="flex-1">
          {activeTab === 'remotes' && !openRemote && (
            <HomeView
              remotes={layout.remotes}
              rooms={layout.rooms}
              learnedKeys={learnedKeys}
              onQuickAdd={handleQuickAdd}
              onOpenCustomBuilder={(room) => setCustomBuilderRoom(room)}
              onOpenRemote={(r) => setOpenRemoteId(r.id)}
              onQuickPower={handleQuickPower}
              onRenameRemote={(r) => setRenameTarget(r)}
              onDeleteRemote={(r) => setDeleteConfirmTarget(r)}
              onOpenACAuto={() => setActiveTab('ac')}
            />
          )}

          {activeTab === 'remotes' && openRemote && (
            <RemoteView
              remote={openRemote}
              learnedKeys={learnedKeys}
              irFlashKey={irFlashKey}
              onBack={() => setOpenRemoteId(null)}
              onPressKey={(btn) => void handlePressButton(btn)}
              onLearnKey={(btn) => setLearnTarget(btn)}
              onLongPressKey={(btn) => {
                triggerHaptic();
                setActionSheetTarget({ remote: openRemote, button: btn });
              }}
              onAddButton={(remote) =>
                setButtonEditTarget({
                  mode: 'add',
                  remote,
                  keyPreview: makeCustomButtonKey(remote.id, remote.b),
                })
              }
              onEditButton={(remote, btn) =>
                setButtonEditTarget({
                  mode: 'edit',
                  remote,
                  button: btn,
                  keyPreview: btn.k,
                })
              }
              onDeleteButton={(remote, btn) => void handleDeleteButton(remote, btn)}
              onMoveButton={handleMoveButton}
              onOpenACAuto={() => {
                setOpenRemoteId(null);
                setActiveTab('ac');
              }}
            />
          )}

          {activeTab === 'ac' && (
            <ACView
              acState={acState}
              vendors={vendors}
              loadingVendors={loadingVendors}
              onUpdate={handleACUpdate}
              onSendPower={handleACPower}
              onReloadVendors={() => void loadVendors()}
            />
          )}

          {activeTab === 'scenes' && (
            <ScenesView
              scenes={layout.scenes}
              remotes={layout.remotes}
              learnedKeys={learnedKeys}
              runningSceneId={runningSceneId}
              runningStepIndex={runningStepIndex}
              onRunScene={(sc) => void handleRunScene(sc)}
              onStopScene={() => {
                sceneAbortRef.current = true;
              }}
              onSaveScene={handleSaveScene}
              onDeleteScene={handleDeleteScene}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              demoMode={demoMode}
              connected={connected}
              checking={checking}
              syncing={syncing}
              status={status}
              theme={theme}
              layout={layout}
              acState={acState}
              learnedCount={learnedKeys.size}
              onToggleDemoMode={handleToggleDemoMode}
              onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              onReconnect={() => void syncWithDevice()}
              onPullSync={() => void syncWithDevice(undefined, { showToast: true, forcePull: true })}
              onPushSync={() => void handlePushSync()}
              onImportBackup={handleImportBackup}
              onNotify={notify}
            />
          )}
        </main>

        {/* Bottom 4-Tab Navigation */}
        <BottomNav
          activeTab={activeTab}
          onChange={(tab) => {
            setActiveTab(tab);
            if (tab !== 'remotes') {
              setOpenRemoteId(null);
            }
          }}
        />

        {/* Toasts */}
        {toasts.length > 0 && (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-full max-w-[420px] px-4 space-y-2 pointer-events-none">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`px-4 py-2.5 rounded-2xl text-xs font-medium text-center shadow-lg ${
                  t.kind === 'error'
                    ? 'bg-red-600 text-white'
                    : t.kind === 'success'
                    ? 'bg-[#FF6700] text-white'
                    : 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                }`}
              >
                {t.message}
              </div>
            ))}
          </div>
        )}

        {/* Modals & Action Sheets */}
        {learnTarget && (
          <LearnModal
            button={learnTarget}
            alreadyLearned={learnedKeys.has(learnTarget.k)}
            demoMode={demoMode}
            onPollLast={() => getLast(apiOpts())}
            onTestLast={handleTestLast}
            onSaveCode={handleSaveCode}
            onDeleteCode={handleDeleteCode}
            onClose={() => setLearnTarget(null)}
          />
        )}

        {customBuilderRoom !== null && (
          <CustomRemoteModal
            rooms={layout.rooms}
            defaultRoom={customBuilderRoom}
            onCreate={handleCreateCustomRemote}
            onClose={() => setCustomBuilderRoom(null)}
          />
        )}

        {renameTarget && (
          <RenameRemoteModal
            remote={renameTarget}
            rooms={layout.rooms}
            onSave={handleRenameRemote}
            onClose={() => setRenameTarget(null)}
          />
        )}

        {deleteConfirmTarget && (
          <ConfirmModal
            title={`Delete "${deleteConfirmTarget.n}"?`}
            description="This removes the remote from the shared layout and deletes all of its saved IR button codes from the device flash."
            confirmLabel="Delete Remote"
            onConfirm={() => void handleConfirmDeleteRemote()}
            onClose={() => setDeleteConfirmTarget(null)}
          />
        )}

        {actionSheetTarget && (
          <ButtonActionSheet
            button={actionSheetTarget.button}
            learned={learnedKeys.has(actionSheetTarget.button.k)}
            onTest={() => {
              const btn = actionSheetTarget.button;
              setActionSheetTarget(null);
              void handlePressButton(btn);
            }}
            onRelearn={() => {
              const btn = actionSheetTarget.button;
              setActionSheetTarget(null);
              setLearnTarget(btn);
            }}
            onRename={() => {
              const { remote, button } = actionSheetTarget;
              setActionSheetTarget(null);
              setButtonEditTarget({
                mode: 'edit',
                remote,
                button,
                keyPreview: button.k,
              });
            }}
            onClearCode={() => {
              const btn = actionSheetTarget.button;
              setActionSheetTarget(null);
              void handleDeleteCode(btn.k);
            }}
            onClose={() => setActionSheetTarget(null)}
          />
        )}

        {buttonEditTarget && (
          <ButtonLabelModal
            title={buttonEditTarget.mode === 'add' ? 'Add Custom Button' : 'Rename Button'}
            initialLabel={buttonEditTarget.button?.l || ''}
            keyPreview={buttonEditTarget.keyPreview}
            onSave={handleSaveButtonLabel}
            onClose={() => setButtonEditTarget(null)}
          />
        )}

        {authModalOpen && (
          <AuthPasswordModal
            onSubmit={handleAuthSubmit}
            onClose={() => {
              setAuthModalOpen(false);
              retryAfterAuthRef.current = null;
            }}
          />
        )}

        {wifiModalOpen && (
          <WifiConnectModal
            connected={connected}
            demoMode={demoMode}
            checking={checking || syncing}
            deviceName={status?.name}
            onConnectEsp={handleConnectEspWifi}
            onOpenPhoneWifi={handleOpenPhoneWifi}
            onRecheck={() => syncWithDevice({ baseUrl, demoMode: false }, { showToast: true })}
            onClose={() => setWifiModalOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
