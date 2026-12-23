import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BUSH_NAMES, bushesAt, bushKindAt, createMeadow, fernsAt, FLOWER_NAMES, flowersAt, grassAt, reedsAt } from '../src/meadow.js';
import { groundHeight, HOUSES, pondAt, PONDS, regionAt, riverAt, TOWERS, WALK_RADIUS, waterHeight } from '../src/ground.js';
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
  assert.ok(sent > 0 && sent < 600, `${sent} numbers`); // the burnt place, and the snow round it
});

test('flowers stand in large patches of one kind, and all nine kinds are found', () => {
  const kinds = new Map();
  let [seen, flowery] = [0, 0];
  for (let x = -WALK_RADIUS; x < WALK_RADIUS; x += 3) {
    for (let z = -WALK_RADIUS; z < WALK_RADIUS; z += 3) {
      if (Math.hypot(x, z) > WALK_RADIUS) continue;
      const { share, kind } = flowersAt(x, z);
      seen++;
      if (pondAt(x, z)) assert.equal(share, 0);
      if (share < 0.5) continue;
      flowery++;
      kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    }
  }
  assert.equal(kinds.size, FLOWER_NAMES.length);
  assert.ok([...kinds.values()].every((n) => n > 60), `${[...kinds.values()]}`);
  assert.ok(flowery / seen > 0.04 && flowery / seen < 0.3, `${flowery / seen} of the land`);
});

test('ferns grow in the forest, bushes in the wood, and neither in water', () => {
  const sum = { ferns: { forest: 0, other: 0 }, bushes: { wood: 0, stones: 0 } };
  for (let x = -WALK_RADIUS; x < WALK_RADIUS; x += 5) {
    for (let z = -WALK_RADIUS; z < WALK_RADIUS; z += 5) {
      if (pondAt(x, z)) { assert.equal(fernsAt(x, z) + bushesAt(x, z), 0); continue; }
      const region = regionAt(x, z);
      sum.ferns[region.forest + region.slopes > 0.5 ? 'forest' : 'other'] += fernsAt(x, z);
      if (region.wood > 0.9) sum.bushes.wood += bushesAt(x, z);
      if (region.stones > 0.9) sum.bushes.stones += bushesAt(x, z);
    }
  }
  assert.ok(sum.ferns.forest > sum.ferns.other * 2, JSON.stringify(sum));
  assert.ok(sum.bushes.wood > sum.bushes.stones * 3, JSON.stringify(sum));
});

test('reeds stand in the shallow edge of the lakes, not in the middle and not in the garden', () => {
  for (const lake of PONDS.filter((p) => p.wobble)) {
    let reeds = 0;
    for (let x = lake.x - 90; x < lake.x + 90; x += 2) {
      for (let z = lake.z - 90; z < lake.z + 90; z += 2) {
        const share = reedsAt(x, z);
        if (!share || riverAt(x, z)) continue;
        reeds++;
        const depth = waterHeight(lake) - groundHeight(x, z);
        assert.ok(depth > -0.6 && depth < 1.4, `${depth} m deep at ${x}, ${z}`);
      }
    }
    assert.ok(reeds > 30, `${reeds} places with reeds`);
  }
  for (let x = -30; x < 30; x += 1) for (let z = -30; z < 30; z += 1) assert.equal(reedsAt(x, z), 0);
});

test('fire melts the snow in its place, and new snow covers it again within 30 s', () => {
  let changed = 0;
  const meadow = createMeadow(() => changed++);
  const at = [40, 60];
  assert.equal(meadow.snowAt(...at), 1);
  meadow.burn({ x: 40, z: 60 }, 3);
  assert.equal(meadow.snowAt(...at), 0);
  assert.equal(meadow.snowAt(43.5, 60), 0, 'a little further than what burns');
  assert.equal(meadow.snowAt(50, 60), 1);
  meadow.melt({ x: 80, z: 60 }, 2);
  assert.ok(meadow.snowAt(80, 60) === 0 && !meadow.isBurnt(80, 60), 'melting alone burns nothing');
  for (let t = 0; t < 10; t += 0.1) meadow.settle(0.1, 0);
  assert.equal(meadow.snowAt(...at), 0, 'it stays bare while nothing falls');
  for (let t = 0; t < 15; t += 0.1) meadow.settle(0.1, 1);
  assert.ok(meadow.snowAt(...at) > 0.3 && meadow.snowAt(...at) < 0.7);
  for (let t = 0; t < 17; t += 0.1) meadow.settle(0.1, 1);
  assert.deepEqual([meadow.snowAt(...at), meadow.snowAt(80, 60)], [1, 1]);
  assert.ok(meadow.isBurnt(...at), 'the grass under it is still burnt');
  changed = 0;
  for (let t = 0; t < 5; t += 0.1) meadow.settle(0.1, 1);
  assert.equal(changed, 0, 'nothing left to do');
});

test('all four kinds of bush are found, and bushes of one kind stand together', () => {
  const found = new Map();
  let [same, seen] = [0, 0];
  for (let x = -WALK_RADIUS; x < WALK_RADIUS; x += 5) {
    for (let z = -WALK_RADIUS; z < WALK_RADIUS; z += 5) {
      if (Math.hypot(x, z) > WALK_RADIUS || bushesAt(x, z) < 0.2) continue;
      const kind = bushKindAt(x, z);
      found.set(kind, (found.get(kind) ?? 0) + 1);
      seen++;
      if (bushKindAt(x + 3, z) === kind) same++;
    }
  }
  assert.equal(found.size, BUSH_NAMES.length);
  assert.ok([...found.values()].every((n) => n > 40), `${[...found.values()]}`);
  assert.ok(same / seen > 0.75, `${same / seen}`);
});
