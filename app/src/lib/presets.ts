import {
  ApplianceType,
  DEFAULT_LAYOUT,
  DEFAULT_ROOMS,
  IR_KEY_REGEX,
  LAYOUT_MAX_BYTES,
  LayoutData,
  RemoteButton,
  RemoteDevice,
} from '../types';

export interface ApplianceMeta {
  type: ApplianceType;
  label: string;
  shortLabel: string;
  defaultName: string;
}

export const APPLIANCE_CATALOG: ApplianceMeta[] = [
  { type: 'tv', label: 'Television', shortLabel: 'TV', defaultName: 'TV' },
  { type: 'stb', label: 'Set-Top Box', shortLabel: 'STB', defaultName: 'Set-Top Box' },
  { type: 'ac', label: 'Air Conditioner', shortLabel: 'AC', defaultName: 'Air Conditioner' },
  { type: 'fan', label: 'Fan', shortLabel: 'Fan', defaultName: 'Ceiling Fan' },
  { type: 'cooler', label: 'Air Cooler', shortLabel: 'Cooler', defaultName: 'Air Cooler' },
  { type: 'light', label: 'Smart Light', shortLabel: 'Light', defaultName: 'LED Light' },
  { type: 'projector', label: 'Projector', shortLabel: 'Projector', defaultName: 'Projector' },
  { type: 'soundbar', label: 'Soundbar', shortLabel: 'Soundbar', defaultName: 'Soundbar' },
  { type: 'custom', label: 'Custom Remote', shortLabel: 'Custom', defaultName: 'Custom Remote' },
];

export function compactLayoutForESP(layout: LayoutData): LayoutData {
  return {
    v: 1,
    rooms: layout.rooms.map((rm) => rm.trim()).filter(Boolean),
    remotes: layout.remotes.map((r) => ({
      id: r.id,
      n: r.n.trim(),
      t: r.t,
      rm: r.rm,
      ...(r.dp ? { dp: true } : {}),
      ...(r.rk ? { rk: true } : {}),
      ...(r.np ? { np: true } : {}),
      ...(r.rgb ? { rgb: true } : {}),
      ...(r.free ? { free: true } : {}),
      b: r.b.map((btn) => ({
        k: btn.k,
        l: btn.l.trim(),
        ...(btn.r ? { r: btn.r } : {}),
        ...(btn.c ? { c: btn.c } : {}),
        ...(btn.sh ? { sh: btn.sh } : {}),
        ...(btn.ic ? { ic: btn.ic } : {}),
        ...(typeof btn.x === 'number' && Number.isFinite(btn.x) ? { x: Math.round(btn.x) } : {}),
        ...(typeof btn.y === 'number' && Number.isFinite(btn.y) ? { y: Math.round(btn.y) } : {}),
        ...(typeof btn.w === 'number' && Number.isFinite(btn.w) ? { w: Math.round(btn.w) } : {}),
      })),
    })),
    scenes: layout.scenes.map((sc) => ({
      id: sc.id,
      n: sc.n.trim(),
      s: sc.s.map((st) => ({
        k: st.k,
        l: st.l.trim(),
        ...(st.rid ? { rid: st.rid } : {}),
        d: Math.min(10000, Math.max(0, Math.round(st.d))),
      })),
    })),
  };
}

export function getLayoutByteSize(layout: LayoutData): number {
  return JSON.stringify(compactLayoutForESP(layout)).length;
}

export function isValidKey(key: string): boolean {
  return IR_KEY_REGEX.test(key);
}

export function collectAllUsedKeys(layout: LayoutData): Set<string> {
  const used = new Set<string>();
  for (const r of layout.remotes) {
    for (const b of r.b) {
      used.add(b.k);
    }
  }
  return used;
}

export function generateRemoteId(type: ApplianceType, existing: RemoteDevice[]): string {
  const prefix = type === 'custom' ? 'c' : 'r';
  const ids = new Set(existing.map((r) => r.id));
  let idx = 1;
  while (ids.has(`${prefix}${idx}`)) {
    idx++;
  }
  return `${prefix}${idx}`;
}

export function generateSceneId(existingIds: string[]): string {
  const ids = new Set(existingIds);
  let idx = 1;
  while (ids.has(`s${idx}`)) {
    idx++;
  }
  return `s${idx}`;
}

export function makeShortKey(remoteId: string, suffix: string, usedKeys: Set<string>): string {
  const cleanPrefix = remoteId.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 6) || 'r1';
  const cleanSuffix = suffix
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 10) || 'k';

  let candidate = `${cleanPrefix}_${cleanSuffix}`.slice(0, 24);
  if (!usedKeys.has(candidate) && isValidKey(candidate)) {
    usedKeys.add(candidate);
    return candidate;
  }

  let n = 1;
  while (n < 9999) {
    const tail = `${n}`;
    const base = `${cleanPrefix}_${cleanSuffix}`.slice(0, 24 - tail.length);
    candidate = `${base}${tail}`;
    if (!usedKeys.has(candidate) && isValidKey(candidate)) {
      usedKeys.add(candidate);
      return candidate;
    }
    n++;
  }
  const fallback = `${cleanPrefix}_${Math.floor(Math.random() * 9999)}`.slice(0, 24);
  usedKeys.add(fallback);
  return fallback;
}

export function makeCustomButtonKey(remoteId: string, existingButtons: RemoteButton[]): string {
  const used = new Set(existingButtons.map((b) => b.k));
  let idx = 1;
  while (idx < 999) {
    const candidate = `${remoteId}_k${idx}`.slice(0, 24);
    if (!used.has(candidate) && isValidKey(candidate)) {
      return candidate;
    }
    idx++;
  }
  return `${remoteId}_k${Math.floor(Math.random() * 999)}`.slice(0, 24);
}

function buildTvButtons(id: string, used: Set<string>, isStb: boolean): RemoteButton[] {
  const b: RemoteButton[] = [
    { k: makeShortKey(id, 'pwr', used), l: 'Power', r: 'pwr', c: 'pwr' },
    { k: makeShortKey(id, 'mute', used), l: 'Mute', r: 'mute' },
    { k: makeShortKey(id, 'in', used), l: isStb ? 'Guide' : 'Input', r: 'input' },
    { k: makeShortKey(id, 'up', used), l: 'Up', r: 'up' },
    { k: makeShortKey(id, 'dn', used), l: 'Down', r: 'down' },
    { k: makeShortKey(id, 'lt', used), l: 'Left', r: 'left' },
    { k: makeShortKey(id, 'rt', used), l: 'Right', r: 'right' },
    { k: makeShortKey(id, 'ok', used), l: 'OK', r: 'ok' },
    { k: makeShortKey(id, 'bk', used), l: 'Back', r: 'back' },
    { k: makeShortKey(id, 'hm', used), l: 'Home', r: 'home' },
    { k: makeShortKey(id, 'mn', used), l: 'Menu', r: 'menu' },
    { k: makeShortKey(id, 'vup', used), l: 'Vol +', r: 'vup' },
    { k: makeShortKey(id, 'vdn', used), l: 'Vol -', r: 'vdn' },
    { k: makeShortKey(id, 'cup', used), l: 'Ch +', r: 'cup' },
    { k: makeShortKey(id, 'cdn', used), l: 'Ch -', r: 'cdn' },
  ];

  for (const d of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']) {
    b.push({ k: makeShortKey(id, `n${d}`, used), l: d, r: 'num' });
  }

  if (isStb) {
    b.push(
      { k: makeShortKey(id, 'red', used), l: 'Red', r: 'red', c: 'red' },
      { k: makeShortKey(id, 'grn', used), l: 'Green', r: 'green', c: 'green' },
      { k: makeShortKey(id, 'yel', used), l: 'Yellow', r: 'yellow', c: 'yellow' },
      { k: makeShortKey(id, 'blu', used), l: 'Blue', r: 'blue', c: 'blue' }
    );
  }

  return b;
}

export function createPresetRemote(
  type: ApplianceType,
  layout: LayoutData,
  room: string,
  customName?: string,
  customOptions?: { dp?: boolean; rk?: boolean; np?: boolean; rgb?: boolean }
): RemoteDevice {
  const id = generateRemoteId(type, layout.remotes);
  const used = collectAllUsedKeys(layout);
  const meta = APPLIANCE_CATALOG.find((a) => a.type === type);
  const name = customName?.trim() || meta?.defaultName || 'Remote';
  const safeRoom = room || DEFAULT_ROOMS[0];

  if (type === 'tv' || type === 'stb') {
    return {
      id,
      n: name,
      t: type,
      rm: safeRoom,
      dp: true,
      rk: true,
      np: true,
      rgb: type === 'stb',
      b: buildTvButtons(id, used, type === 'stb'),
    };
  }

  if (type === 'ac') {
    return {
      id,
      n: name,
      t: type,
      rm: safeRoom,
      b: [
        { k: makeShortKey(id, 'on', used), l: 'Power On', c: 'pwr' },
        { k: makeShortKey(id, 'off', used), l: 'Power Off' },
        { k: makeShortKey(id, 'tup', used), l: 'Temp +', c: 'ac' },
        { k: makeShortKey(id, 'tdn', used), l: 'Temp -', c: 'ac' },
        { k: makeShortKey(id, 'mode', used), l: 'Mode' },
        { k: makeShortKey(id, 'fan', used), l: 'Fan Speed' },
        { k: makeShortKey(id, 'swg', used), l: 'Swing' },
        { k: makeShortKey(id, 'trb', used), l: 'Turbo' },
        { k: makeShortKey(id, 'slp', used), l: 'Sleep' },
      ],
    };
  }

  if (type === 'fan') {
    return {
      id,
      n: name,
      t: type,
      rm: safeRoom,
      b: [
        { k: makeShortKey(id, 'pwr', used), l: 'Power', r: 'pwr', c: 'pwr' },
        { k: makeShortKey(id, 'sup', used), l: 'Speed +' },
        { k: makeShortKey(id, 'sdn', used), l: 'Speed -' },
        { k: makeShortKey(id, 'swg', used), l: 'Oscillate' },
        { k: makeShortKey(id, 'tmr', used), l: 'Timer' },
        { k: makeShortKey(id, 'mode', used), l: 'Mode' },
        { k: makeShortKey(id, 'bst', used), l: 'Boost' },
        { k: makeShortKey(id, 'lgt', used), l: 'Light' },
      ],
    };
  }

  if (type === 'cooler') {
    return {
      id,
      n: name,
      t: type,
      rm: safeRoom,
      b: [
        { k: makeShortKey(id, 'pwr', used), l: 'Power', r: 'pwr', c: 'pwr' },
        { k: makeShortKey(id, 'cool', used), l: 'Pump / Cool', c: 'ac' },
        { k: makeShortKey(id, 'spd', used), l: 'Speed' },
        { k: makeShortKey(id, 'swg', used), l: 'Swing' },
        { k: makeShortKey(id, 'tmr', used), l: 'Timer' },
        { k: makeShortKey(id, 'slp', used), l: 'Sleep' },
      ],
    };
  }

  if (type === 'light') {
    return {
      id,
      n: name,
      t: type,
      rm: safeRoom,
      b: [
        { k: makeShortKey(id, 'pwr', used), l: 'Power', r: 'pwr', c: 'pwr' },
        { k: makeShortKey(id, 'bup', used), l: 'Bright +' },
        { k: makeShortKey(id, 'bdn', used), l: 'Bright -' },
        { k: makeShortKey(id, 'wrm', used), l: 'Warm' },
        { k: makeShortKey(id, 'day', used), l: 'Daylight' },
        { k: makeShortKey(id, 'ngt', used), l: 'Night' },
      ],
    };
  }

  if (type === 'projector') {
    return {
      id,
      n: name,
      t: type,
      rm: safeRoom,
      dp: true,
      rk: true,
      b: [
        { k: makeShortKey(id, 'pwr', used), l: 'Power', r: 'pwr', c: 'pwr' },
        { k: makeShortKey(id, 'mute', used), l: 'Mute', r: 'mute' },
        { k: makeShortKey(id, 'src', used), l: 'Source', r: 'input' },
        { k: makeShortKey(id, 'up', used), l: 'Up', r: 'up' },
        { k: makeShortKey(id, 'dn', used), l: 'Down', r: 'down' },
        { k: makeShortKey(id, 'lt', used), l: 'Left', r: 'left' },
        { k: makeShortKey(id, 'rt', used), l: 'Right', r: 'right' },
        { k: makeShortKey(id, 'ok', used), l: 'OK', r: 'ok' },
        { k: makeShortKey(id, 'bk', used), l: 'Back', r: 'back' },
        { k: makeShortKey(id, 'hm', used), l: 'Home', r: 'home' },
        { k: makeShortKey(id, 'mn', used), l: 'Menu', r: 'menu' },
        { k: makeShortKey(id, 'vup', used), l: 'Vol +', r: 'vup' },
        { k: makeShortKey(id, 'vdn', used), l: 'Vol -', r: 'vdn' },
        { k: makeShortKey(id, 'fup', used), l: 'Focus +', r: 'cup' },
        { k: makeShortKey(id, 'fdn', used), l: 'Focus -', r: 'cdn' },
      ],
    };
  }

  if (type === 'soundbar') {
    return {
      id,
      n: name,
      t: type,
      rm: safeRoom,
      b: [
        { k: makeShortKey(id, 'pwr', used), l: 'Power', r: 'pwr', c: 'pwr' },
        { k: makeShortKey(id, 'mute', used), l: 'Mute', r: 'mute' },
        { k: makeShortKey(id, 'in', used), l: 'Input', r: 'input' },
        { k: makeShortKey(id, 'vup', used), l: 'Vol +' },
        { k: makeShortKey(id, 'vdn', used), l: 'Vol -' },
        { k: makeShortKey(id, 'bt', used), l: 'Bluetooth' },
        { k: makeShortKey(id, 'bup', used), l: 'Bass +' },
        { k: makeShortKey(id, 'bdn', used), l: 'Bass -' },
        { k: makeShortKey(id, 'eq', used), l: 'EQ Mode' },
      ],
    };
  }

  // Custom remote
  const buttons: RemoteButton[] = [
    { k: makeShortKey(id, 'pwr', used), l: 'Power', r: 'pwr', c: 'pwr' },
  ];
  if (customOptions?.dp) {
    buttons.push(
      { k: makeShortKey(id, 'up', used), l: 'Up', r: 'up' },
      { k: makeShortKey(id, 'dn', used), l: 'Down', r: 'down' },
      { k: makeShortKey(id, 'lt', used), l: 'Left', r: 'left' },
      { k: makeShortKey(id, 'rt', used), l: 'Right', r: 'right' },
      { k: makeShortKey(id, 'ok', used), l: 'OK', r: 'ok' }
    );
  }
  if (customOptions?.rk) {
    buttons.push(
      { k: makeShortKey(id, 'vup', used), l: 'Vol +', r: 'vup' },
      { k: makeShortKey(id, 'vdn', used), l: 'Vol -', r: 'vdn' },
      { k: makeShortKey(id, 'cup', used), l: 'Ch +', r: 'cup' },
      { k: makeShortKey(id, 'cdn', used), l: 'Ch -', r: 'cdn' }
    );
  }
  buttons.push(
    { k: makeShortKey(id, 'k1', used), l: 'Button 1', r: 'custom' },
    { k: makeShortKey(id, 'k2', used), l: 'Button 2', r: 'custom' },
    { k: makeShortKey(id, 'k3', used), l: 'Button 3', r: 'custom' }
  );

  return {
    id,
    n: name,
    t: 'custom',
    rm: safeRoom,
    dp: Boolean(customOptions?.dp),
    rk: Boolean(customOptions?.rk),
    np: Boolean(customOptions?.np),
    rgb: Boolean(customOptions?.rgb),
    b: buttons,
  };
}

export function sanitizeLayout(raw: unknown): LayoutData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<LayoutData>;

  const rooms = Array.isArray(obj.rooms)
    ? obj.rooms.filter((r): r is string => typeof r === 'string' && r.trim().length > 0).slice(0, 12)
    : [...DEFAULT_ROOMS];

  const remotes: RemoteDevice[] = Array.isArray(obj.remotes)
    ? obj.remotes
        .filter((r): r is RemoteDevice => Boolean(r && typeof r === 'object' && typeof r.id === 'string' && typeof r.n === 'string'))
        .map((r) => ({
          id: r.id.slice(0, 10),
          n: r.n.slice(0, 32),
          t: r.t || 'custom',
          rm: typeof r.rm === 'string' && r.rm.trim() ? r.rm : rooms[0] || DEFAULT_ROOMS[0],
          dp: Boolean(r.dp),
          rk: Boolean(r.rk),
          np: Boolean(r.np),
          rgb: Boolean(r.rgb),
          ...(r.free ? { free: true } : {}),
          b: Array.isArray(r.b)
            ? r.b
                .filter((bt): bt is RemoteButton => Boolean(bt && typeof bt.k === 'string' && isValidKey(bt.k) && typeof bt.l === 'string'))
                .map((bt) => ({
                  k: bt.k,
                  l: bt.l.slice(0, 24),
                  ...(bt.r ? { r: bt.r } : {}),
                  ...(typeof bt.c === 'string' && bt.c.length <= 10 ? { c: bt.c } : {}),
                  ...(bt.sh && ['rounded', 'pill', 'circle', 'square'].includes(bt.sh)
                    ? { sh: bt.sh }
                    : {}),
                  ...(typeof bt.ic === 'string' && bt.ic.length > 0 && bt.ic.length <= 10
                    ? { ic: bt.ic }
                    : {}),
                  ...(typeof bt.x === 'number' && Number.isFinite(bt.x)
                    ? { x: Math.max(0, Math.min(280, Math.round(bt.x))) }
                    : {}),
                  ...(typeof bt.y === 'number' && Number.isFinite(bt.y)
                    ? { y: Math.max(0, Math.min(1200, Math.round(bt.y))) }
                    : {}),
                  ...(typeof bt.w === 'number' && Number.isFinite(bt.w)
                    ? { w: Math.max(36, Math.min(296, Math.round(bt.w))) }
                    : {}),
                }))
            : [],
        }))
    : [];

  const scenes = Array.isArray(obj.scenes)
    ? obj.scenes
        .filter((s) => Boolean(s && typeof s === 'object' && typeof s.id === 'string' && typeof s.n === 'string'))
        .map((s) => ({
          id: s.id.slice(0, 10),
          n: s.n.slice(0, 32),
          s: Array.isArray(s.s)
            ? s.s
                .filter((st) => Boolean(st && typeof st.k === 'string' && isValidKey(st.k)))
                .map((st) => ({
                  k: st.k,
                  l: typeof st.l === 'string' ? st.l.slice(0, 24) : st.k,
                  ...(typeof st.rid === 'string' ? { rid: st.rid } : {}),
                  d: typeof st.d === 'number' && Number.isFinite(st.d) ? Math.min(10000, Math.max(0, Math.round(st.d))) : 400,
                }))
            : [],
        }))
    : [];

  const result: LayoutData = {
    v: 1,
    rooms: rooms.length > 0 ? rooms : [...DEFAULT_ROOMS],
    remotes,
    scenes,
  };

  if (getLayoutByteSize(result) > LAYOUT_MAX_BYTES) {
    return null;
  }

  return result;
}

export function loadCachedLayout(): LayoutData {
  try {
    const raw = localStorage.getItem('mi_ir_layout_cache');
    if (!raw) return DEFAULT_LAYOUT;
    const parsed = JSON.parse(raw);
    return sanitizeLayout(parsed) ?? DEFAULT_LAYOUT;
  } catch {
    return DEFAULT_LAYOUT;
  }
}

export function saveCachedLayout(layout: LayoutData): void {
  try {
    localStorage.setItem('mi_ir_layout_cache', JSON.stringify(layout));
  } catch {
    // Ignore storage quota issues
  }
}

export function getButtonLabelByKey(layout: LayoutData, key: string): { label: string; remoteName?: string } {
  for (const r of layout.remotes) {
    const found = r.b.find((b) => b.k === key);
    if (found) {
      return { label: found.l, remoteName: r.n };
    }
  }
  return { label: key };
}
