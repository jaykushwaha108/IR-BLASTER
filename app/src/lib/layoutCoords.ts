import { RemoteButton, RemoteDevice } from '../types';

export const CANVAS_WIDTH = 296;
export const SNAP_GRID = 8;

export function snap(value: number, grid = SNAP_GRID): number {
  return Math.round(value / grid) * grid;
}

export function clampCoord(x: number, y: number, w = 88, h = 48): { x: number; y: number } {
  return {
    x: Math.max(0, Math.min(CANVAS_WIDTH - w, snap(x))),
    y: Math.max(0, Math.min(960 - h, snap(y))),
  };
}

export function getDefaultButtonWidth(btn: RemoteButton): number {
  if (btn.sh === 'circle') return 56;
  if (btn.w && Number.isFinite(btn.w)) return btn.w;
  if (btn.r === 'pwr' || btn.r === 'mute' || btn.r === 'ok') return 56;
  if (btn.r === 'up' || btn.r === 'down' || btn.r === 'left' || btn.r === 'right') return 56;
  if (btn.r === 'vup' || btn.r === 'vdn' || btn.r === 'cup' || btn.r === 'cdn') return 64;
  if (btn.r === 'num') return 84;
  if (btn.r === 'red' || btn.r === 'green' || btn.r === 'yellow' || btn.r === 'blue') return 64;
  return 136;
}

export function getDefaultButtonHeight(btn: RemoteButton): number {
  if (btn.sh === 'circle') return 56;
  if (btn.r === 'pwr' || btn.r === 'mute' || btn.r === 'ok') return 56;
  if (btn.r === 'up' || btn.r === 'down' || btn.r === 'left' || btn.r === 'right') return 48;
  if (btn.r === 'num') return 44;
  if (btn.r === 'red' || btn.r === 'green' || btn.r === 'yellow' || btn.r === 'blue') return 36;
  return 48;
}

/**
 * Generates clean initial (x, y, w) coordinates matching the physical remote layout
 * so switching into Free Drag keeps every button nicely positioned right away.
 */
export function ensureFreeLayoutCoords(remote: RemoteDevice): RemoteButton[] {
  const placed = new Set<string>();
  const coords = new Map<string, { x: number; y: number; w: number }>();

  const findRole = (r: RemoteButton['r']) => remote.b.find((b) => b.r === r);
  const place = (btn: RemoteButton | undefined, x: number, y: number, w: number) => {
    if (!btn || placed.has(btn.k)) return;
    placed.add(btn.k);
    coords.set(btn.k, { x: snap(x), y: snap(y), w });
  };

  let curY = 8;
  const pwr = findRole('pwr');
  const input = findRole('input');
  const mute = findRole('mute');

  if (pwr || input || mute) {
    const isCentered = remote.t === 'fan' || remote.t === 'cooler' || remote.t === 'light';
    if (isCentered && !mute && !input) {
      place(pwr, (CANVAS_WIDTH - 64) / 2, curY, 64);
    } else {
      place(pwr, 8, curY, 56);
      place(input, (CANVAS_WIDTH - 104) / 2, curY + 4, 104);
      place(mute, CANVAS_WIDTH - 64, curY, 56);
    }
    curY += 72;
  }

  // Number pad (1-9, 0)
  const nums = remote.b.filter((b) => b.r === 'num');
  if (nums.length > 0) {
    const oneToNine = nums.filter((b) => b.l !== '0');
    const zero = nums.find((b) => b.l === '0');
    const gap = 12;
    const colW = 84;
    const startX = (CANVAS_WIDTH - (colW * 3 + gap * 2)) / 2;
    oneToNine.forEach((btn, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      place(btn, startX + col * (colW + gap), curY + row * 52, colW);
    });
    const rows = Math.ceil(oneToNine.length / 3);
    if (zero) {
      place(zero, startX + (colW + gap), curY + rows * 52, colW);
      curY += (rows + 1) * 52 + 8;
    } else {
      curY += rows * 52 + 8;
    }
  }

  // RGBY pills
  const rgby = remote.b.filter(
    (b) => b.r === 'red' || b.r === 'green' || b.r === 'yellow' || b.r === 'blue'
  );
  if (rgby.length > 0) {
    const w = 64;
    const gap = 8;
    const startX = (CANVAS_WIDTH - (rgby.length * w + (rgby.length - 1) * gap)) / 2;
    rgby.forEach((btn, idx) => {
      place(btn, startX + idx * (w + gap), curY, w);
    });
    curY += 48;
  }

  // D-Pad cross
  const up = findRole('up');
  const down = findRole('down');
  const left = findRole('left');
  const right = findRole('right');
  const ok = findRole('ok');
  if (up && down && left && right && ok) {
    const cx = Math.round(CANVAS_WIDTH / 2);
    place(up, cx - 28, curY, 56);
    place(left, cx - 96, curY + 56, 56);
    place(ok, cx - 28, curY + 52, 56);
    place(right, cx + 40, curY + 56, 56);
    place(down, cx - 28, curY + 112, 56);
    curY += 176;
  }

  // Twin rockers + center nav
  const vup = findRole('vup');
  const vdn = findRole('vdn');
  const cup = findRole('cup');
  const cdn = findRole('cdn');
  const home = findRole('home');
  const menu = findRole('menu');
  const back = findRole('back');
  if (vup && vdn && cup && cdn) {
    place(vup, 8, curY, 64);
    place(vdn, 8, curY + 96, 64);
    place(home, 92, curY, 112);
    place(menu, 92, curY + 52, 112);
    place(back, 92, curY + 104, 112);
    place(cup, CANVAS_WIDTH - 72, curY, 64);
    place(cdn, CANVAS_WIDTH - 72, curY + 96, 64);
    curY += 164;
  } else if (back || home || menu) {
    place(back, 8, curY, 88);
    place(home, 104, curY, 88);
    place(menu, 200, curY, 88);
    curY += 60;
  }

  // Remaining buttons in clean 2-column grid
  const extras = remote.b.filter((b) => !placed.has(b.k));
  const extraCols = remote.t === 'fan' || remote.t === 'cooler' ? 3 : 2;
  const extraGap = 10;
  const extraW = extraCols === 3 ? 88 : 136;
  const extraStartX = (CANVAS_WIDTH - (extraCols * extraW + (extraCols - 1) * extraGap)) / 2;
  extras.forEach((btn, idx) => {
    const col = idx % extraCols;
    const row = Math.floor(idx / extraCols);
    place(btn, extraStartX + col * (extraW + extraGap), curY + row * 58, extraW);
  });

  // Preserve existing valid coordinates if button already has (x, y)
  return remote.b.map((btn) => {
    if (typeof btn.x === 'number' && typeof btn.y === 'number') {
      return {
        ...btn,
        w: btn.w ?? getDefaultButtonWidth(btn),
      };
    }
    const pos = coords.get(btn.k);
    return {
      ...btn,
      x: pos?.x ?? 8,
      y: pos?.y ?? curY,
      w: pos?.w ?? getDefaultButtonWidth(btn),
    };
  });
}

export function getCanvasHeight(buttons: RemoteButton[]): number {
  let maxBottom = 280;
  for (const btn of buttons) {
    const y = typeof btn.y === 'number' ? btn.y : 0;
    const h = getDefaultButtonHeight(btn);
    if (y + h + 28 > maxBottom) maxBottom = y + h + 28;
  }
  return Math.max(320, Math.min(1000, snap(maxBottom)));
}
