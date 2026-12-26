import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCampFloor, createFeast } from '../src/beast-feast.js';
import { ARENAS } from '../src/beast-places.js';
import { shove } from '../src/beast-rules.js';
import { ODRAN } from '../src/lion.js';
import region from '../src/region-beast-people.js';

test('a howl or a roar pushes her its metres away, and then no more', () => {
  const data = {};
  const feet = new THREE.Vector3(0, 0, 3);
  const player = { feet, carry: (way) => feet.add(way) };
  shove.begin(data, new THREE.Vector3(), feet, 5);
  for (let i = 0; i < 60; i++) shove.update(data, player, 1 / 30);
  assert.ok(Math.abs(feet.z - 8) < 0.05 && feet.x === 0, `${feet.z}`);
  assert.equal(data.shove, null);
});

test('the feast and the camp floor are a few drawings, and the fires flicker', () => {
  for (const made of [createFeast(), createCampFloor(ARENAS.camp)]) {
    let drawings = 0;
    made.look.traverse((part) => {
      if (!part.isMesh) return;
      drawings++;
      assert.ok([...part.geometry.attributes.position.array].every(Number.isFinite));
    });
    assert.ok(drawings >= 1 && drawings <= 5, `${drawings}`);
    made.update(0.1, 1);
  }
  const box = new THREE.Box3().setFromObject(createFeast().look);
  assert.ok(box.max.y - box.min.y > 4, 'the banners stand high');
});

test("the Pride's Call is the king's gift: a friend who helps once she is nearly beaten", async () => {
  const offered = region.gifts.find((one) => one.id === ODRAN.reward.id);
  const { default: gift } = await offered.always();
  const helpers = [];
  const said = [];
  const own = gift({ bosses: { addHelper: (one) => helpers.push(one) }, say: (text) => said.push(text) }, () => null);
  assert.ok(helpers[0].below > 0 && helpers[0].below < 0.5 && helpers[0].hits > 0);
  helpers[0].come(new THREE.Vector3(), { at: new THREE.Vector3(0, 0, -5) });
  assert.equal(said.length, 1);
  own.update(0.1); // without his figure he is only heard
});

test('however often he roars, she is never pushed out of the fight', () => {
  const arena = { middle: new THREE.Vector3(), radius: 11 };
  const feet = new THREE.Vector3(0, 0, -7);
  const player = { feet, carry: (way) => feet.add(way) };
  const data = {};
  for (let i = 0; i < 6; i++) {
    shove.begin(data, new THREE.Vector3(), feet, 6, arena);
    for (let t = 0; t < 30; t++) shove.update(data, player, 1 / 30);
  }
  assert.ok(Math.abs(feet.z + 10) < 0.05, `${feet.z}`);
});
