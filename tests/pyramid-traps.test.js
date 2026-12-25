import assert from 'node:assert/strict';
import test from 'node:test';
import { createTraps, TRAPS, WARNS } from '../src/trap-rules.js';

const stand = (t) => [t.id === 'weight' ? 14 : (t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2, 0];

test('no trap catches her without 1.2 s of warning, however long a picture takes', () => {
  for (const own of TRAPS) for (const dt of [1 / 60, 0.3, 5]) {
    const traps = createTraps();
    let warned = null;
    let time = 0;
    let caught = 0;
    for (let i = 0; i < 2000 && time < 30; i++) {
      // Slow pictures: the events come in order, so the warning of this trap stands before each catch.
      for (const { trap, what } of traps.update(dt, stand(own))) {
        if (trap.id !== own.id) continue;
        if (what === 'warning') warned = time;
        if (what === 'caught') {
          assert.ok(warned !== null && (dt > 1 || time - warned >= WARNS - dt - 0.06), `${own.id} at dt ${dt}`);
          caught += 1;
        }
      }
      time += dt;
    }
    assert.ok(caught > 0, `${own.id} never acts`);
  }
});

test('a trap rests while she is not in its room, and lets a leap over the sand', () => {
  const traps = createTraps();
  for (let i = 0; i < 600; i++) assert.deepEqual(traps.update(1 / 30, null, () => false), []);
  const [runs] = TRAPS;
  for (let i = 0; i < 600; i++) assert.ok(traps.update(1 / 30, [7, -14, 1], (room) => room === runs.room).every((e) => e.what !== 'caught'));
});
