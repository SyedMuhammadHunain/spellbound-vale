// The mountains: their peaks, how high they are at each place, and how they are painted.
import { chance, noise, smooth } from './noise.js';

const INSIDE = 495; // metres from the middle of the world; the mountains at the edge begin here
const FEET = 34; // height of the green land they stand on
// Rows of peaks around the world, each one higher than the one before it. out: metres from the middle.
const ROWS = [
  { count: 15, out: 640, low: 88, high: 122 },
  { count: 17, out: 800, low: 118, high: 160 },
  { count: 15, out: 985, low: 150, high: 192 },
];

export const PEAKS = ROWS.flatMap(({ count, out, low, high }, row) => Array.from({ length: count }, (_, i) => {
  const luck = (n) => chance(i, row, 200 + n);
  const angle = ((i + row * 0.5 + (luck(0) - 0.5) * 0.55) / count) * Math.PI * 2;
  const away = out + (luck(1) - 0.5) * 60;
  const height = low + (high - low) * luck(2);
  return { x: Math.cos(angle) * away, z: Math.sin(angle) * away, height, r: Math.min(height * (1.2 + luck(3) * 0.35), 210), turn: luck(4) * 6.28 };
}));

// Ridges run down from the top. 1 on a ridge, 0 in the fold between two.
function ridgeAt(angle, turn, share) {
  const bend = angle + turn + share * 0.8;
  return 0.65 * Math.abs(Math.sin(bend * 2.5)) + 0.35 * Math.abs(Math.sin(bend * 4.5 + 1.3));
}

const found = { height: 0, fold: 0 };

// The land at the edge. fold: how deep in a fold between two ridges a place lies, from 0 to 1.
export function edgeAt(x, z) {
  found.height = found.fold = 0;
  const far = Math.hypot(x, z) - INSIDE;
  if (far <= 0) return found;
  const feet = smooth(far / 110) * FEET * (1 + noise(x / 60, z / 60, 3) * 0.5);
  let best = 0;
  let second = 0;
  for (const peak of PEAKS) {
    const [dx, dz] = [x - peak.x, z - peak.z];
    if (Math.abs(dx) > peak.r || Math.abs(dz) > peak.r) continue;
    const share = Math.hypot(dx, dz) / peak.r;
    if (share >= 1) continue;
    const ridge = ridgeAt(Math.atan2(dz, dx), peak.turn, share);
    const height = (peak.height - FEET) * Math.max(0, 1 - share * (1.5 - 0.5 * ridge)) ** 1.55;
    if (height > best) {
      second = best;
      best = height;
      found.fold = 1 - ridge;
    } else second = Math.max(second, height);
  }
  const rough = noise(x / 22, z / 22, 8) * 5 * smooth(best / 30);
  found.height = (feet + best + second * 0.12 + rough) * smooth(far / 60);
  return found;
}
