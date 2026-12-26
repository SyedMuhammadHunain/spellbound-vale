// What puts the bosses into the game.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createBossGame } from '../src/boss-game.js';
import { createRewards } from '../src/save.js';

function store() {
  const items = new Map();
  return { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, String(value)) };
}

// As much of a page as the two bars need
function element() {
  return { style: {}, children: [], animate() {}, setAttribute() {}, remove() {}, append() {}, classList: { toggle() {} }, querySelector: () => element(), querySelectorAll: () => [element()], set innerHTML(text) {} };
}

function game({ def = { arena: { middle: { x: 10, z: 20 }, radius: 10 } } } = {}) {
  const said = [];
  const events = new EventTarget();
  const player = { feet: new THREE.Vector3(), noFly: false, standAt(place) { this.feet.copy(place.clone()); }, lookTo() {}, takeOff() {} };
  const calls = [];
  const regions = { load: async (id) => calls.push(`load ${id}`), release: (id) => calls.push(`release ${id}`) };
  const kit = { combat: { fight: { isOn: false } }, player, quests: { boss: () => ({}), keepBoss() {} }, say: (text) => said.push(text) };
  const own = createBossGame({ kit, scene: new THREE.Scene(), rewards: createRewards(store()), regions: () => regions, document: { createElement: element, head: element(), body: element() }, target: events });
  Object.assign(own.bosses, {
    ready: async () => {}, def: () => def,
    start: (id, options) => (calls.push(`start ${id} ${options.again} ${player.feet.x} ${player.feet.z}`), true),
  });
  return { own, kit, said, events, player, calls };
}

test('the regions get the bosses, and "fight him again" loads the region, brings her there and begins', async () => {
  const { own, kit, calls } = game();
  assert.equal(kit.bosses, own.bosses);
  await own.again('dragons');
  assert.deepEqual(calls, ['load dragons', 'start dragons true 10 27', 'release dragons']);
});

test('a boss with its own way there is asked to bring her', async () => {
  const { own, calls } = game({ def: { arena: { middle: { x: 10, z: 20 }, radius: 10 }, bring: async () => calls.push('brought') } });
  await own.again('demon-rani');
  assert.deepEqual(calls.slice(0, 3), ['load demon-rani', 'brought', 'start demon-rani true 0 0']);
});

test('where one cannot fly, the F key says why', () => {
  const { said, events, player } = game();
  const press = () => events.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyF', repeat: false }));
  press();
  assert.deepEqual(said, []);
  player.noFly = true;
  press();
  player.noFly = 'The roof is too low.';
  press();
  assert.deepEqual(said, ['You cannot fly in here.', 'The roof is too low.']);
});

test('brought to him again she looks at him, also when she does not stand south of him', async () => {
  const { own, player } = game({ def: { arena: { middle: { x: 10, z: 20 }, radius: 10, standAt: { x: 20, z: 20 } } } });
  let yaw = null;
  player.lookTo = (value) => { yaw = value; };
  await own.again('dragons');
  assert.ok(Math.abs(yaw - Math.PI / 2) < 1e-6, `${yaw}`); // she is east of him, so she looks west
});
