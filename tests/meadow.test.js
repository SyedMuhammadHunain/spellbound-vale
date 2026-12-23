import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMeadow, grassAt } from '../src/meadow.js';
import { groundHeight, HOUSES, pondAt, regionAt, TOWERS, WALK_RADIUS } from '../src/ground.js';
import { createCutPlane } from '../src/slash.js';

test('grass is thick in the meadow, thin in the forest and between stones, and nowhere in water or buildings', () => {
  const found = { meadow: [], forest: [], stones: [] };
  for (let x = -WALK_RADIUS; x < WALK_RADIUS; x += 7) {
    for (let z = -WALK_RADIUS; z < WALK_RADIUS; z += 7) {
      if (Math.hypot(x, z) > WALK_RADIUS) continue;
      const grass = grassAt(x, z);
      if (pondAt(x, z)) { assert.equal(grass, 0); continue; }
      const region = regionAt(x, z);
      if (region.forest > 0.95) found.forest.push(grass);
      else if (region.stones > 0.95) found.stones.push(grass);
      else if (Object.values(region).every((v) => v === 0)) found.meadow.push(grass);
    }
  }
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  assert.ok(mean(found.meadow) > 0.75 && mean(found.forest) < 0.5 && mean(found.stones) < 0.3);
  for (const s of [...TOWERS, ...HOUSES]) assert.equal(grassAt(s.x, s.z), 0);
});

test('burnt grass stays burnt, wherever it is, until it is healed', () => {
  const meadow = createMeadow();
  meadow.burn({ x: 300, z: -200 }, 3);
  meadow.burn({ x: -5, z: 8 }, 3);
  assert.ok(meadow.isBurnt(300, -200) && meadow.isBurnt(301, -199));
  assert.ok(!meadow.isBurnt(306, -200));
  assert.ok(meadow.heightAt(300, -200) < 0.4);
  meadow.regrow({ x: 300, z: -200 }, 9);
  assert.ok(!meadow.isBurnt(300, -200) && meadow.heightAt(300, -200) === 1);
  assert.ok(meadow.isBurnt(-5, 8));
});

test('a slash cuts a strip of grass, not all of it', () => {
  const meadow = createMeadow();
  const [x, z] = [60, 120];
  const eyes = new THREE.Vector3(x, groundHeight(x, z) + 1.75, z);
  const point = (side) => new THREE.Vector3(x + side * 4, groundHeight(x, z) + 0.25, z - 8);
  meadow.cut(createCutPlane(eyes, point(-1), point(1)));
  assert.ok(meadow.heightAt(x, z - 8) < 0.4, 'on the line');
  assert.equal(meadow.heightAt(x, z + 8), 1, 'behind the player');
  assert.equal(meadow.heightAt(x + 20, z - 8), 1, 'beside the line');
});

test('only the changed part is sent to the graphics chip', () => {
  let sent = 0;
  const meadow = createMeadow((start, count) => { sent += count; });
  meadow.burn({ x: 0, z: 0 }, 3);
  assert.ok(sent > 0 && sent < 400, `${sent} numbers`);
});
