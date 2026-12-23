// Crowns: full heaps of leaves without holes, and simpler ones for far away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { farCrown, heapsOf, KINDS } from '../src/tree-kinds.js';

const LEAFY = Object.keys(KINDS).filter((name) => !['pine', 'palm'].includes(name));
const leavesOf = (parts) => parts.filter((p) => p.shape === 'leaves');
const SOLID = 0.55; // of a bunch's size: so far from its middle its picture has no gaps

// Looks at a crown from one side and paints every bunch as a disc on a grid of 10 cm.
function outline(leaves, angle) {
  const seen = new Set();
  const key = (i, j) => i * 1000 + j;
  for (const { position: p, scale } of leaves) {
    const x = p.x * Math.cos(angle) + p.z * Math.sin(angle);
    const r = scale.x * SOLID;
    for (let i = Math.ceil((x - r) * 10); i <= (x + r) * 10; i++) {
      for (let j = Math.ceil((p.y - r) * 10); j <= (p.y + r) * 10; j++) if (Math.hypot(i / 10 - x, j / 10 - p.y) < r) seen.add(key(i, j));
    }
  }
  // Holes: empty places with leaves left, right, above and below
  let holes = 0;
  for (let i = -80; i <= 80; i++) {
    for (let j = 0; j <= 160; j++) {
      if (seen.has(key(i, j))) continue;
      const meets = (di, dj) => { for (let k = 1; k < 60; k++) if (seen.has(key(i + di * k, j + dj * k))) return true; return false; };
      if (meets(1, 0) && meets(-1, 0) && meets(0, 1) && meets(0, -1)) holes++;
    }
  }
  return { area: seen.size / 100, holes: holes / seen.size };
}

test('no sky shows through a crown, from any side', () => {
  for (const name of LEAFY) {
    for (const angle of [0, 0.8, 1.6, 2.4]) {
      const { holes } = outline(leavesOf(KINDS[name].parts), angle);
      assert.ok(holes < 0.02, `${name} from ${angle}: ${(holes * 100).toFixed(1)} % holes`);
    }
  }
});

test('a crown has several heaps, and each is light above and dark below', () => {
  for (const name of LEAFY) {
    const heaps = heapsOf(KINDS[name].parts);
    assert.ok(heaps.length >= 3, `${name} ${heaps.length}`);
    for (const heap of heaps) {
      const byHeight = [...heap].sort((a, b) => a.position.y - b.position.y);
      const light = ({ color }) => color.r + color.g + color.b;
      assert.ok(light(byHeight.at(-1)) > light(byHeight[0]) * 1.1, name);
    }
  }
});

test('far away a crown has half as many bunches and fills the same place', () => {
  for (const [name, { parts }] of Object.entries(KINDS)) {
    const near = parts.filter((p) => p.leaf);
    const far = farCrown(near);
    assert.ok(far.length <= near.length * 0.55, `${name}: ${far.length} of ${near.length}`);
    if (!LEAFY.includes(name)) continue;
    for (const angle of [0, 1.2]) {
      const [a, b] = [outline(near, angle), outline(far, angle)];
      assert.ok(b.area > a.area * 0.9 && b.area < a.area * 1.2, `${name}: ${a.area} near, ${b.area} far`);
      assert.ok(b.holes < 0.03, `${name} far: ${b.holes}`);
    }
  }
});
