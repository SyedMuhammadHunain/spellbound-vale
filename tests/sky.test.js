import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { groundColor } from '../src/land.js';
import { hazeAt, paintCloud, paintStroke } from '../src/sky.js';
import { PONDS, regionAt, WALK_RADIUS } from '../src/ground.js';

const seenAt = (haze, metres) => Math.exp(-((haze * metres) ** 2));

test('from the hills one sees 500 m far, and the forest is mistier', () => {
  const found = { hills: [], forest: [] };
  for (let x = -WALK_RADIUS; x < WALK_RADIUS; x += 20) {
    for (let z = -WALK_RADIUS; z < WALK_RADIUS; z += 20) {
      const haze = hazeAt(x, z);
      assert.ok(seenAt(haze, 100) > 0.85, `100 m at ${x}, ${z}`);
      for (const name of ['hills', 'forest']) if (regionAt(x, z)[name] > 0.95) found[name].push(haze);
    }
  }
  assert.ok(found.hills.length > 0 && Math.max(...found.hills) < Math.min(...found.forest));
  assert.ok(seenAt(Math.max(...found.hills), 500) > 0.5);
  const lake = PONDS.find((p) => p.wobble);
  assert.ok(hazeAt(lake.x, lake.z) > hazeAt(0, 20));
});

test('clouds are white above, bluish below, with empty air around them, and all differ', () => {
  const [wide, high] = [96, 48];
  const pictures = [0, 1, 2, 3].map((kind) => paintCloud(kind, wide, high));
  for (const data of pictures) {
    const rows = [{ light: 0, n: 0 }, { light: 0, n: 0 }]; // lower and upper half of the cloud
    for (let j = 0; j < high; j++) {
      for (let i = 0; i < wide; i++) {
        const n = (j * wide + i) * 4;
        const isEdge = i === 0 || j === 0 || i === wide - 1 || j === high - 1;
        if (isEdge) assert.ok(data[n + 3] < 30, `cut off at ${i}, ${j}`);
        if (data[n + 3] < 200) continue;
        assert.ok(data[n + 2] >= data[n] - 8);
        const row = rows[j > high * 0.3 ? 1 : 0];
        row.light += data[n];
        row.n++;
      }
    }
    assert.ok(rows[0].n > 50 && rows[1].n > 50);
    assert.ok(rows[1].light / rows[1].n > rows[0].light / rows[0].n + 15);
  }
  assert.notDeepEqual(pictures[0], pictures[1]);
});

test('high clouds are long, thin strokes of a brush', () => {
  const [wide, high] = [128, 64];
  for (const kind of [0, 1]) {
    const data = paintStroke(kind, wide, high);
    let [left, right, covered] = [wide, 0, 0];
    for (let n = 0; n < wide * high; n++) {
      const [i, j, alpha] = [n % wide, Math.floor(n / wide), data[n * 4 + 3]];
      if (i === 0 || j === 0 || i === wide - 1 || j === high - 1) assert.ok(alpha < 10, `cut off at ${i}, ${j}`);
      if (alpha < 45) continue;
      covered++;
      [left, right] = [Math.min(left, i), Math.max(right, i)];
    }
    assert.ok(right - left > wide * 0.6, `${right - left} long`);
    assert.ok(covered / (right - left) < high * 0.35 && covered > 100, `${covered / (right - left)} thick`);
  }
});

test('the great clouds are brightest at the edge towards the sun', () => {
  const [wide, high] = [192, 96];
  const data = paintCloud(0, wide, high);
  const [edge, inside] = [[], []];
  for (let i = 40; i < 150; i++) {
    let j = high - 1;
    while (j > 0 && data[(j * wide + i) * 4 + 3] < 230) j--; // from above to the cloud
    if (j < 30) continue;
    edge.push(data[(j * wide + i) * 4]);
    inside.push(data[((j - 14) * wide + i) * 4]);
  }
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  assert.ok(edge.length > 20 && mean(edge) > 243 && mean(edge) > mean(inside) + 8, `${mean(edge)} ${mean(inside)}`);
});

test('mountains have green feet, bluish rock and light tops', () => {
  const at = (height) => {
    const sum = new THREE.Color(0, 0, 0);
    for (let a = 0; a < 200; a++) sum.add(groundColor(Math.cos(a) * 610, Math.sin(a) * 610, height).multiplyScalar(1 / 200));
    return sum;
  };
  const [foot, rock, top] = [at(14), at(85), at(175)];
  assert.ok(foot.g > foot.b * 1.5 && foot.g > foot.r);
  assert.ok(rock.b > rock.r * 1.3 && rock.b > rock.g, `${rock.toArray()}`);
  assert.ok(top.r > rock.r * 1.7 && top.b > 0.5, `${top.toArray()}`);
});
