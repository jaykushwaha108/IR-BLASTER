export type ApplianceType =
  | 'tv'
  | 'stb'
  | 'ac'
  | 'fan'
  | 'cooler'
  | 'light'
  | 'projector'
  | 'soundbar'
  | 'custom';

export type TabId = 'remotes' | 'ac' | 'settings';

export type ThemeMode = 'dark' | 'light';

export type ButtonRole =
  | 'pwr'
  | 'mute'
  | 'input'
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'ok'
  | 'back'
  | 'home'
  | 'menu'
  | 'vup'
  | 'vdn'
  | 'cup'
  | 'cdn'
  | 'num'
  | 'red'
  | 'green'
  | 'yellow'
  | 'blue'
  | 'custom';

export type ButtonShape = 'rounded' | 'pill' | 'circle' | 'square';

export type ButtonIconName =
  | 'power'
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'ok'
  | 'vup'
  | 'vdn'
  | 'cup'
  | 'cdn'
  | 'mute'
  | 'home'
  | 'back'
  | 'menu'
  | 'input'
  | 'play'
  | 'pause'
  | 'stop'
  | 'rew'
  | 'fwd'
  | 'plus'
  | 'minus'
  | 'fan'
  | 'light'
  | 'temp'
  | 'swing'
  | 'timer'
  | 'mode'
  | 'star';

export interface RemoteButton {
  /** Strictly matches ^[A-Za-z0-9_-]{1,24}$ */
  k: string;
  /** Display label */
  l: string;
  /** Structural slot role */
  r?: ButtonRole;
  /** Optional accent color token ('pwr'|'red'|'green'|'yellow'|'blue'|'ac') or hex ('#FF6700') */
  c?: string;
  /** Optional physical button shape override */
  sh?: ButtonShape;
  /** Optional preset icon/symbol override */
  ic?: ButtonIconName;
  /** Optional free-drag canvas X position (0..260 on 300px canvas) */
  x?: number;
  /** Optional free-drag canvas Y position */
  y?: number;
  /** Optional free-drag button width hint (px) */
  w?: number;
}

export interface RemoteDevice {
  /** Short unique ID like r1, r2, c1 */
  id: string;
  /** Friendly device name */
  n: string;
  /** Appliance category */
  t: ApplianceType;
  /** Room name */
  rm: string;
  /** Show circular D-Pad wheel */
  dp?: boolean;
  /** Show twin Volume & Channel rockers */
  rk?: boolean;
  /** Show collapsible 0-9 numpad */
  np?: boolean;
  /** Show RGBY color keys (STB) */
  rgb?: boolean;
  /** Render buttons at user-dragged free (x, y) coordinates */
  free?: boolean;
  /** Mapped buttons */
  b: RemoteButton[];
}

export interface SceneStep {
  /** Saved button key */
  k: string;
  /** Snapshot label for readability */
  l: string;
  /** Optional remote ID hint */
  rid?: string;
  /** Delay after sending this step (ms) */
  d: number;
}

export interface SceneItem {
  /** Short unique ID like s1, s2 */
  id: string;
  /** Scene display name */
  n: string;
  /** Steps executed in order */
  s: SceneStep[];
}

export interface LayoutData {
  v: number;
  rooms: string[];
  remotes: RemoteDevice[];
  scenes: SceneItem[];
}

export interface ESPStatus {
  version: string;
  name: string;
  ip: string;
  clients: number;
  heap: number;
  uptime: number;
}

export interface DecodedIRCode {
  Protocol: string;
  Bits: number;
  Data: string;
}

export interface RawIRCode {
  Protocol: 'RAW';
  Freq: number;
  Raw: number[];
}

export type IRCodePayload = DecodedIRCode | RawIRCode;

export interface LastCapturedResponse {
  seq: number;
  desc: string;
  code: IRCodePayload | null;
}

export type ACMode = 'Cool' | 'Heat' | 'Dry' | 'Fan' | 'Auto';
export type ACFanSpeed = 'Auto' | 'Min' | 'Low' | 'Med' | 'High' | 'Max';
export type ACSwingV = 'Off' | 'Auto' | 'Highest' | 'High' | 'Middle' | 'Low' | 'Lowest';
export type ACSwingH = 'Off' | 'Auto' | 'LeftMax' | 'Left' | 'Middle' | 'Right' | 'RightMax';

export interface ACState {
  Vendor: string;
  Model: number;
  Power: boolean;
  Mode: ACMode;
  Temp: number;
  Celsius: boolean;
  FanSpeed: ACFanSpeed;
  SwingV: ACSwingV;
  SwingH: ACSwingH;
  Turbo: boolean;
  Quiet: boolean;
  Econo: boolean;
  Light: boolean;
  Filter: boolean;
  Clean: boolean;
  Beep: boolean;
  Sleep: number;
}

export interface ESPConfigGet {
  name: string;
}

export interface ESPConfigPost {
  name?: string;
  apPass?: string;
  webPass?: string;
}

export interface ToastItem {
  id: number;
  message: string;
  kind: 'info' | 'success' | 'error';
}

export const LAYOUT_MAX_BYTES = 8000;
export const IR_KEY_REGEX = /^[A-Za-z0-9_-]{1,24}$/;
export const DEFAULT_ROOMS = ['Living Room', 'Bedroom', 'Office'];

export const STORAGE_KEYS = {
  baseUrl: 'mi_ir_base_url',
  demoMode: 'mi_ir_demo_mode',
  theme: 'mi_ir_theme',
  layoutCache: 'mi_ir_layout_cache',
  acState: 'mi_ir_ac_state',
  authToken: 'mi_ir_auth_token',
  demoCodes: 'mi_ir_demo_codes',
} as const;

export const DEFAULT_AC_STATE: ACState = {
  Vendor: 'DAIKIN',
  Model: -1,
  Power: false,
  Mode: 'Cool',
  Temp: 24,
  Celsius: true,
  FanSpeed: 'Auto',
  SwingV: 'Auto',
  SwingH: 'Off',
  Turbo: false,
  Quiet: false,
  Econo: false,
  Light: true,
  Filter: false,
  Clean: false,
  Beep: true,
  Sleep: -1,
};

export const DEFAULT_LAYOUT: LayoutData = {
  v: 1,
  rooms: [...DEFAULT_ROOMS],
  remotes: [],
  scenes: [],
};
