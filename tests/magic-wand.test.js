import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWand } from '../src/wand.js';
import { createHand } from '../src/hand-model.js';
import { SPELLS } from '../src/gestures.js';

const DT = 1 / 60;
const NO_HAND = { gesture: null, wrist: null, fingertips: null, joints: null };
const part = (wand, name) => wand.object.getObjectByName(name);
const points = ({ geometry: { attributes: { position } } }) => Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
const live = (wand, seconds, state) => { for (let t = 0; t < seconds; t += DT) wand.wake(DT, state); };
const light = (wand) => { const { r, g, b } = part(wand, 'crystal').material.color; return r + g + b; };

test('its wood is old and twisted: not round, and not straight', () => {
  const wood = points(part(createWand(), 'wood'));
  // How far from its own middle the wood goes, around one slice between grip and crystal
  const slices = Map.groupBy(wood.filter(({ y }) => y > 0.09 && y < 0.2), ({ y }) => y.toFixed(4));
  assert.ok(slices.size >= 4);
  const middles = [...slices.values()].map((ring) => {
    const middle = ring.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(ring.length);
    const far = ring.map((p) => p.distanceTo(middle));
    assert.ok(Math.max(...far) / Math.min(...far) > 1.2, 'a ridge runs around it');
    return middle;
  });
  assert.ok(Math.max(...middles.map(({ x }) => x)) - Math.min(...middles.map(({ x }) => x)) > 0.004, 'it is bent');
});

test('a golden vine goes around it more than twice, close to the wood', () => {
  const vine = points(part(createWand(), 'vine'));
  let turned = 0;
  let last = null;
  for (const { x, y, z } of vine.sort((a, b) => a.y - b.y)) {
    if (y > 0.24) break;
    const angle = Math.atan2(z, x);
    if (last !== null) turned += Math.abs(Math.atan2(Math.sin(angle - last), Math.cos(angle - last)));
    last = angle;
  }
  assert.ok(turned > Math.PI * 4, `${turned / Math.PI / 2} times`);
  assert.ok(vine.every(({ x, z }) => Math.hypot(x, z) < 0.024));
});

test('wooden claws hold the crystal, and spells leave it at its point', () => {
  const wand = createWand();
  const box = new THREE.Box3().setFromObject(part(wand, 'crystal'));
  const claws = points(part(wand, 'claws'));
  const ways = new Set(claws.filter(({ y }) => y > box.min.y + 0.004).map(({ x, z }) => Math.round(Math.atan2(z, x - box.getCenter(new THREE.Vector3()).x) / (Math.PI / 2) - 0.5)));
  assert.ok(ways.size >= 3, 'from all sides');
  assert.ok(Math.max(...claws.map(({ y }) => y)) < box.max.y - 0.008, 'its point looks out');
  assert.ok(Math.abs(wand.tip.position.y - box.max.y) < 0.012);
});

test('the crystal has the colour of the chosen spell and wakes up with it', () => {
  const hue = (color) => new THREE.Color(color).getHSL({}).h;
  for (const { color } of Object.values(SPELLS)) {
    const wand = createWand();
    wand.setColor(color);
    live(wand, 2, { left: 0 });
    const away = Math.abs(hue(part(wand, 'crystal').material.color) - hue(color));
    if (new THREE.Color(color).getHSL({}).s > 0.3) assert.ok(Math.min(away, 1 - away) < 0.04, color);
  }
  const wand = createWand();
  wand.setColor(SPELLS.fireball.color);
  live(wand, 2, { left: 0 });
  const calm = light(wand);
  live(wand, 0.5, { left: 1 });
  assert.ok(light(wand) < calm * 0.75, 'it sleeps while the spell is not ready');
  live(wand, 0.1, { left: 0 });
  live(wand, 2, { left: 0 });
  assert.ok(Math.abs(light(wand) - calm) < 0.1, 'and is awake again');
  wand.setColor(SPELLS.ice.color);
  live(wand, 0.1, { left: 0 });
  const flash = light(wand);
  live(wand, 2, { left: 0 });
  assert.ok(flash > light(wand) * 1.08, 'another spell makes it flash');
});

test('it dissolves as a whole: crystal first, and claws, vine and wood with one edge', () => {
  const wand = createWand();
  wand.share = 0.5;
  assert.ok(!part(wand, 'crystal').visible && wand.object.visible);
  const edge = wand.findEdge(new THREE.Vector3()).y;
  assert.ok(edge > 0.05 && edge < 0.15);
  for (const name of ['vine', 'claws']) assert.equal(part(wand, name).material, part(wand, 'wood').material);
  wand.share = 1;
  assert.ok(part(wand, 'crystal').visible);
});

test('the hand on the screen wakes it', () => {
  const camera = new THREE.PerspectiveCamera(70, 16 / 9);
  const hand = createHand(camera);
  const now = (seconds, left) => {
    hand.setMagic({ spell: 'heal', color: SPELLS.heal.color, left, charge: 0, night: 0 });
    for (let t = 0; t < seconds; t += DT) hand.update(DT, NO_HAND, false, t);
    return light(hand.wand);
  };
  const awake = now(2, 0);
  assert.ok(now(0.5, 1) < awake * 0.75);
});
