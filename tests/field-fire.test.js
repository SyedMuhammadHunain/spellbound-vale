import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFieldFire } from '../src/field-fire.js';
import { cropAt, FIELDS } from '../src/fields.js';
import { groundHeight } from '../src/ground.js';
import { createMeadow } from '../src/meadow.js';
import { createCutPlane } from '../src/slash.js';

const DT = 1 / 30;
const wheat = FIELDS.find((f) => f.crops[0] === 'wheat');
const cabbage = FIELDS.find((f) => f.crops[0] === 'cabbage');
const setup = () => {
  const meadow = createMeadow();
  const fire = createFieldFire(meadow);
  const run = (seconds, weather = { rain: 0, wet: 0 }) => { for (let t = 0; t < seconds; t += DT) { fire.update(DT, weather); meadow.grow(DT); } };
  return { meadow, fire, run };
};
// Every place with a plant in a field, one for each metre
const cellsOf = (f) => {
  const cells = [];
  for (let x = f.x - f.wide / 2 + 0.5; x < f.x + f.wide / 2; x++) for (let z = f.z - f.long / 2 + 0.5; z < f.z + f.long / 2; z++) if (cropAt(x, z)) cells.push([x, z]);
  return cells;
};
const share = (cells, is) => cells.filter(([x, z]) => is(x, z)).length / cells.length;

test('fire runs through dry wheat and leaves black stubble, but stops at the track', () => {
  const { meadow, fire, run } = setup();
  const dry = cellsOf(wheat).filter(([x, z]) => cropAt(x, z).isDry);
  assert.ok(dry.length > 200);
  fire.ignite({ x: dry[5][0], z: dry[5][1] }, 2);
  assert.ok(fire.count > 0 && fire.count < 25);
  run(5);
  const early = share(dry, meadow.isBurnt);
  assert.ok(early > 0.02 && early < 0.6, `${early} after 5 s: it runs, but can be watched`);
  run(60);
  assert.ok(share(dry, meadow.isBurnt) > 0.85, `${share(dry, meadow.isBurnt)}`);
  assert.equal(fire.count, 0);
  assert.ok(meadow.heightAt(...dry[5]) < 0.4);
  for (const f of FIELDS) if (f !== wheat) assert.equal(share(cellsOf(f), meadow.isBurnt), 0, `it jumped to ${f.crops}`);
});

test('green leaves get black, but stand and do not pass the fire on', () => {
  const { meadow, fire, run } = setup();
  const [x, z] = [cabbage.x - 4, cabbage.z];
  meadow.burn({ x, z }, 3);
  fire.ignite({ x, z }, 3);
  assert.equal(fire.count, 0);
  run(5);
  assert.ok(meadow.isBurnt(x, z) && meadow.heightAt(x, z) > 0.6);
  assert.ok(share(cellsOf(cabbage), meadow.isBurnt) < 0.2);
});

test('rain puts the fire out, and wet wheat does not catch it', () => {
  const { meadow, fire, run } = setup();
  const dry = cellsOf(wheat).filter(([x, z]) => cropAt(x, z).isDry);
  const start = { x: dry[5][0], z: dry[5][1] };
  fire.ignite(start, 2);
  run(3);
  run(4, { rain: 1, wet: 0.5 });
  assert.equal(fire.count, 0);
  assert.ok(share(dry, meadow.isBurnt) < 0.4);
  fire.ignite({ x: wheat.x, z: wheat.z }, 2);
  run(1, { rain: 0, wet: 1 });
  run(6, { rain: 0, wet: 1 });
  assert.ok(share(dry, meadow.isBurnt) < 0.5);
});

test('healing puts out what burns there and lets all plants grow again from small to full', () => {
  const { meadow, fire, run } = setup();
  const cells = cellsOf(wheat);
  fire.ignite({ x: wheat.x, z: wheat.z - 5 }, 2);
  run(40);
  assert.ok(share(cells, meadow.isBurnt) > 0.3);
  for (let x = -10; x <= 10; x += 5) for (let z = -12; z <= 12; z += 5) {
    meadow.regrow({ x: wheat.x + x, z: wheat.z + z }, 9);
    fire.putOut({ x: wheat.x + x, z: wheat.z + z }, 9);
  }
  assert.equal(share(cells, meadow.isBurnt), 0);
  const [x, z] = cells[80];
  assert.ok(meadow.grownAt(wheat.x, wheat.z - 5) < 0.2);
  run(1);
  assert.ok(meadow.grownAt(wheat.x, wheat.z - 5) > 0.2 && meadow.grownAt(wheat.x, wheat.z - 5) < 1);
  run(5);
  assert.equal(share(cells, (cx, cz) => meadow.grownAt(cx, cz) === 1 && meadow.heightAt(cx, cz) === 1), 1);
  assert.ok(cropAt(x, z));
});

test('a slash mows a clean line, through high corn too', () => {
  const corn = FIELDS.find((f) => f.crops[0] === 'corn');
  for (const f of [wheat, corn]) {
    const { meadow } = setup();
    const eyes = new THREE.Vector3(f.x, groundHeight(f.x, f.z - f.long / 2 - 2) + 1.75, f.z - f.long / 2 - 2);
    const at = (x) => new THREE.Vector3(f.x + x, groundHeight(f.x + x, f.z) + cropAt(f.x, f.z).tall * 0.4, f.z);
    const mown = meadow.cut(createCutPlane(eyes, at(-9), at(9), 0));
    const isMown = (x, z) => meadow.heightAt(x, z) < 0.5;
    const cells = cellsOf(f);
    assert.ok(share(cells, isMown) > 0.12 && share(cells, isMown) < 0.95, `${f.crops}: ${share(cells, isMown)}`);
    assert.ok(mown.length > 20 && mown.filter((p) => p.kind === f.crops[0]).length > 15);
    const row = cells.filter(([, z]) => Math.abs(z - f.z) < 0.6 && Math.abs(z - f.z) >= 0);
    assert.ok(share(row, isMown) > 0.95, 'no plant in the line is left');
  }
});
