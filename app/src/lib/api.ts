import {
  ACState,
  ESPConfigGet,
  ESPConfigPost,
  ESPStatus,
  IRCodePayload,
  IR_KEY_REGEX,
  LAYOUT_MAX_BYTES,
  LastCapturedResponse,
  LayoutData,
  STORAGE_KEYS,
} from '../types';
import { compactLayoutForESP, loadCachedLayout, sanitizeLayout, saveCachedLayout } from './presets';

export class AuthRequiredError extends Error {
  constructor(message = 'Authentication required') {
    super(message);
    this.name = 'AuthRequiredError';
  }
}

export class LayoutLimitError extends Error {
  constructor(bytes: number) {
    super(`Layout exceeds ${LAYOUT_MAX_BYTES} bytes (${bytes} B)`);
    this.name = 'LayoutLimitError';
  }
}

export const DEMO_AC_VENDORS = [
  'DAIKIN',
  'LG',
  'SAMSUNG',
  'VOLTAS',
  'BLUE STAR',
  'MITSUBISHI',
  'PANASONIC',
  'HITACHI',
  'CARRIER',
  'GREE',
  'MIDEA',
  'HAIER',
  'TCL',
  'WHIRLPOOL',
  'LLOYD',
  'FUJITSU',
  'TOSHIBA',
  'SHARP',
];

const DEMO_SIGNALS: Array<{ desc: string; code: IRCodePayload }> = [
  {
    desc: 'NEC (32 bits) 0x20DF10EF',
    code: { Protocol: 'NEC', Bits: 32, Data: '0x20DF10EF' },
  },
  {
    desc: 'SAMSUNG (32 bits) 0xE0E040BF',
    code: { Protocol: 'SAMSUNG', Bits: 32, Data: '0xE0E040BF' },
  },
  {
    desc: 'SONY (12 bits) 0xA90',
    code: { Protocol: 'SONY', Bits: 12, Data: '0xA90' },
  },
  {
    desc: 'NEC (32 bits) 0x00FF02FD',
    code: { Protocol: 'NEC', Bits: 32, Data: '0x00FF02FD' },
  },
  {
    desc: 'RAW (38 kHz, 67 pulses)',
    code: {
      Protocol: 'RAW',
      Freq: 38,
      Raw: [9000, 4500, 560, 560, 560, 1690, 560, 560, 560, 1690, 560, 560, 560, 1690, 560, 560, 560, 560],
    },
  },
];

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed.replace(/\/+$/, '');
}

export function getInitialBaseUrl(): string {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.baseUrl);
    if (stored !== null) {
      return normalizeBaseUrl(stored);
    }
  } catch {
    // Ignore storage read errors
  }
  if (typeof window !== 'undefined' && window.location.hostname === '192.168.4.1') {
    return '';
  }
  return 'http://192.168.4.1';
}

export function saveBaseUrl(url: string): string {
  const normalized = normalizeBaseUrl(url);
  try {
    localStorage.setItem(STORAGE_KEYS.baseUrl, normalized);
  } catch {
    // Ignore storage write errors
  }
  return normalized;
}

export function getStoredAuthToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.authToken);
  } catch {
    return null;
  }
}

export function setAuthPassword(password: string | null): void {
  try {
    if (!password) {
      localStorage.removeItem(STORAGE_KEYS.authToken);
      return;
    }
    const token = btoa(`admin:${password}`);
    localStorage.setItem(STORAGE_KEYS.authToken, token);
  } catch {
    // Ignore encoding/storage error
  }
}

interface DemoState {
  startedAt: number;
  seq: number;
  lastCaptureTime: number;
  lastCode: IRCodePayload | null;
  lastDesc: string;
  deviceName: string;
  codes: Set<string>;
}

function loadDemoCodes(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.demoCodes);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((k): k is string => typeof k === 'string'));
    }
  } catch {
    // Ignore
  }
  return new Set();
}

function saveDemoCodes(codes: Set<string>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.demoCodes, JSON.stringify([...codes]));
  } catch {
    // Ignore
  }
}

const demo: DemoState = {
  startedAt: Date.now(),
  seq: 0,
  lastCaptureTime: 0,
  lastCode: null,
  lastDesc: 'Waiting for IR signal',
  deviceName: 'Mi IR Blaster (Demo)',
  codes: loadDemoCodes(),
};

let demoLearnArmedAt = 0;

export function armDemoLearnSignal(): void {
  demoLearnArmedAt = Date.now();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(
  baseUrl: string,
  path: string,
  init: RequestInit = {},
  timeoutMs = 3000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = new Headers(init.headers);
  const auth = getStoredAuthToken();
  if (auth) {
    headers.set('Authorization', `Basic ${auth}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const url = `${normalizeBaseUrl(baseUrl)}${path}`;
    const res = await fetch(url, {
      ...init,
      headers,
      signal: controller.signal,
    });
    if (res.status === 401) {
      throw new AuthRequiredError();
    }
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(text || `HTTP ${res.status}`);
    }
    return res;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Request timed out');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export interface APIClientOptions {
  baseUrl: string;
  demoMode: boolean;
}

export async function getStatus(opts: APIClientOptions): Promise<ESPStatus> {
  if (opts.demoMode) {
    await sleep(160);
    return {
      version: '2.4.0-demo',
      name: demo.deviceName,
      ip: '192.168.4.1',
      clients: 1,
      heap: 28416,
      uptime: Math.floor((Date.now() - demo.startedAt) / 1000) + 128,
    };
  }
  const res = await fetchWithTimeout(opts.baseUrl, '/api/status', { method: 'GET' }, 2500);
  return res.json() as Promise<ESPStatus>;
}

export async function getCodes(opts: APIClientOptions): Promise<string[]> {
  if (opts.demoMode) {
    await sleep(80);
    return [...demo.codes];
  }
  const res = await fetchWithTimeout(opts.baseUrl, '/api/codes', { method: 'GET' }, 3000);
  const data = await res.json();
  return Array.isArray(data) ? data.filter((x): x is string => typeof x === 'string') : [];
}

export async function getLast(opts: APIClientOptions): Promise<LastCapturedResponse> {
  if (opts.demoMode) {
    await sleep(80);
    const now = Date.now();
    // Simulate a realistic IR capture ~1.8s after opening Learn Modal
    if (demoLearnArmedAt > 0 && now - demoLearnArmedAt > 1800) {
      demoLearnArmedAt = 0;
      const sample = DEMO_SIGNALS[demo.seq % DEMO_SIGNALS.length];
      demo.seq += 1;
      demo.lastCaptureTime = now;
      demo.lastDesc = sample.desc;
      demo.lastCode = sample.code;
    }
    return {
      seq: demo.seq,
      desc: demo.lastDesc,
      code: demo.lastCode,
    };
  }
  const res = await fetchWithTimeout(opts.baseUrl, '/api/last', { method: 'GET' }, 2200);
  return res.json() as Promise<LastCapturedResponse>;
}

export async function getLayout(opts: APIClientOptions): Promise<LayoutData | null> {
  if (opts.demoMode) {
    await sleep(100);
    return loadCachedLayout();
  }
  const res = await fetchWithTimeout(opts.baseUrl, '/api/layout', { method: 'GET' }, 3500);
  const text = await res.text();
  if (!text.trim() || text.trim() === '{}') {
    return null;
  }
  const parsed = sanitizeLayout(JSON.parse(text));
  if (parsed) {
    return parsed;
  }
  return null;
}

export async function saveLayout(opts: APIClientOptions, layout: LayoutData): Promise<void> {
  const compact = compactLayoutForESP(layout);
  const json = JSON.stringify(compact);
  if (json.length > LAYOUT_MAX_BYTES) {
    throw new LayoutLimitError(json.length);
  }
  saveCachedLayout(compact);

  if (opts.demoMode) {
    await sleep(120);
    return;
  }
  await fetchWithTimeout(
    opts.baseUrl,
    '/api/layout',
    {
      method: 'POST',
      body: json,
    },
    4500
  );
}

export async function saveLastCode(
  opts: APIClientOptions,
  key: string,
  raw: boolean
): Promise<void> {
  if (!IR_KEY_REGEX.test(key)) {
    throw new Error(`Invalid key "${key}" (max 24 chars: A-Z, 0-9, _, -)`);
  }
  if (opts.demoMode) {
    await sleep(140);
    demo.codes.add(key);
    saveDemoCodes(demo.codes);
    return;
  }
  const params = new URLSearchParams({ name: key, raw: raw ? '1' : '0' });
  await fetchWithTimeout(opts.baseUrl, `/api/save?${params.toString()}`, { method: 'POST' }, 3500);
}

export async function sendLastCode(opts: APIClientOptions, raw: boolean): Promise<void> {
  if (opts.demoMode) {
    await sleep(120);
    return;
  }
  const params = new URLSearchParams({ raw: raw ? '1' : '0' });
  await fetchWithTimeout(opts.baseUrl, `/api/sendlast?${params.toString()}`, { method: 'POST' }, 3000);
}

export async function pressButton(opts: APIClientOptions, key: string): Promise<void> {
  if (!IR_KEY_REGEX.test(key)) {
    throw new Error(`Invalid key "${key}"`);
  }
  if (opts.demoMode) {
    await sleep(90);
    return;
  }
  const params = new URLSearchParams({ name: key });
  await fetchWithTimeout(opts.baseUrl, `/api/press?${params.toString()}`, { method: 'POST' }, 2500);
}

export async function deleteButtonCode(opts: APIClientOptions, key: string): Promise<void> {
  if (!IR_KEY_REGEX.test(key)) {
    throw new Error(`Invalid key "${key}"`);
  }
  if (opts.demoMode) {
    await sleep(100);
    demo.codes.delete(key);
    saveDemoCodes(demo.codes);
    return;
  }
  const params = new URLSearchParams({ name: key });
  await fetchWithTimeout(opts.baseUrl, `/api/delete?${params.toString()}`, { method: 'POST' }, 3000);
}

export async function sendRawCode(opts: APIClientOptions, payload: IRCodePayload): Promise<void> {
  if (opts.demoMode) {
    await sleep(100);
    return;
  }
  await fetchWithTimeout(
    opts.baseUrl,
    '/api/send',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    3500
  );
}

export async function getACVendors(opts: APIClientOptions): Promise<string[]> {
  if (opts.demoMode) {
    await sleep(120);
    return DEMO_AC_VENDORS;
  }
  const res = await fetchWithTimeout(opts.baseUrl, '/api/acvendors', { method: 'GET' }, 3500);
  const data = await res.json();
  return Array.isArray(data) && data.length > 0
    ? data.filter((v): v is string => typeof v === 'string')
    : DEMO_AC_VENDORS;
}

export async function sendACCommand(opts: APIClientOptions, state: ACState): Promise<void> {
  if (opts.demoMode) {
    await sleep(110);
    return;
  }
  await fetchWithTimeout(
    opts.baseUrl,
    '/api/ac',
    {
      method: 'POST',
      body: JSON.stringify(state),
    },
    3500
  );
}

export async function getDeviceConfig(opts: APIClientOptions): Promise<ESPConfigGet> {
  if (opts.demoMode) {
    await sleep(100);
    return { name: demo.deviceName };
  }
  const res = await fetchWithTimeout(opts.baseUrl, '/api/config', { method: 'GET' }, 3000);
  return res.json() as Promise<ESPConfigGet>;
}

export async function updateDeviceConfig(
  opts: APIClientOptions,
  payload: ESPConfigPost
): Promise<void> {
  if (payload.name !== undefined && (payload.name.length < 1 || payload.name.length > 32)) {
    throw new Error('Device name must be 1 to 32 characters');
  }
  if (
    payload.apPass !== undefined &&
    payload.apPass.length > 0 &&
    (payload.apPass.length < 8 || payload.apPass.length > 63)
  ) {
    throw new Error('Hotspot password must be 8 to 63 characters');
  }
  if (opts.demoMode) {
    await sleep(220);
    if (payload.name) demo.deviceName = payload.name;
    return;
  }
  await fetchWithTimeout(
    opts.baseUrl,
    '/api/config',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    4500
  );
}
