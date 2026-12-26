// The region of the temple: its data, its content built with a stand-in kit, and the gift.
import { SHORE } from '../src/wind-column.js';
import { REGIONS } from '../src/region-list.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { build as buildAfar } from '../src/goddess-afar.js';
import { build, ASKS_AT } from '../src/goddess-content.js';
import region, { FLOOR_DISCS } from '../src/region-goddess.js';
import { checkRegion } from '../src/region-list.js';
import { FLOOR, gardenPlaces, placeAt, templeFloor } from '../src/sky-temple.js';
import { AGAIN, createSecondLeap } from '../src/wings-of-dawn.js';

test('the data of the region is in order, and its round floors lie where the temple can be walked on', () => {
  assert.deepEqual(checkRegion(region), []);
  for (const { x, z, y } of FLOOR_DISCS) {
    const own = templeFloor(x, z);
    assert.ok(own !== null && Math.abs(own - y) < 0.8, `a floor at ${x}, ${z}, ${y} but the temple has ${own}`);
  }
});

test('the three bowls are lit by fire, telekinesis and a won fight; bell and statue answer', () => {
  const have = {};
  let met = null;
  const quests = {
    stateOf: () => 'running', doneOf: () => 4, stepOf: () => ({ event: 'goddess-bowl' }), boss: () => ({ beaten: false }),
    haveOf: (event) => have[event] ?? [],
    happened(event, name = event) { have[event] = [...new Set([...(have[event] ?? []), name])]; },
  };
  const feet = new THREE.Vector3(-95, FLOOR, -335);
  const content = build({
    quests, player: { feet, flightMode: 'walk' }, fight: { isOn: false, life: 100 }, day: { shade: null }, effects: {}, structures: [], camera: null,
    combat: { meet: (place) => (met = place), fight: { isOn: false }, foes: { isEmpty: true } }, sites() {}, add: (object) => object, person: () => ({}), say() {}, isCalm: () => false,
  });
  content.update(0.1, { feet, isPlaying: true, camera: { position: new THREE.Vector3() } });
  const fireAt = placeAt(gardenPlaces[0].angle, 32.5, FLOOR + 1.2);
  // Every step that is an event or a boss has its golden light
  const lit = REGIONS.find(({ id }) => id === 'goddess').quest.steps.filter((s) => s.event || s.beat);
  assert.equal(lit.length, 3);
  for (const step of lit) assert.ok(content.placeOf(step.event ?? step.beat), `no light for ${step.event ?? step.beat}`);
  assert.equal(content.placeOf('goddess').distanceTo(ASKS_AT), 0);
  assert.ok(Math.hypot(content.placeOf('goddess-up').x - SHORE.x, content.placeOf('goddess-up').z - SHORE.z) < 0.1);
  assert.equal(content.placeOf('dragons'), null);
  content.hear(fireAt, 1, false, 'ice');
  assert.equal(quests.haveOf('goddess-bowl').length, 0);
  content.hear(fireAt, 1, true); // as the game tells it: a blast has no name
  const light = content.placeOf('goddess-bowl'); // the golden light: on the mirror that lies there, not beside it
  assert.ok(Math.hypot(light.x - placeAt(gardenPlaces[1].angle, 32.5).x, light.z - placeAt(gardenPlaces[1].angle, 32.5).z - 2.4) < 0.1);
  content.hear(placeAt(gardenPlaces[1].angle, 32.5).add(new THREE.Vector3(0, 0, 2.4)), 1, false, 'telekinesis');
  for (let i = 0; i < 20; i++) content.update(0.1, { feet, isPlaying: true, camera: { position: new THREE.Vector3() } });
  content.things[0].use();
  met.onWon();
  assert.deepEqual([...quests.haveOf('goddess-bowl')].sort(), ['fight', 'fire', 'mirror']);
  content.hear(new THREE.Vector3(-61, 97, -335), 1, false, 'fireball');
  content.hear(new THREE.Vector3(-128, FLOOR, -338), 1, false, 'telekinesis'); // healing reaches no region, so her hand lifts the head back
  assert.equal(quests.haveOf('goddess-bell-rung').length, 1);
  assert.equal(quests.haveOf('goddess-statue-mended').length, 1);
  assert.equal(content.things[1].isNear(ASKS_AT), false, 'no trial without the kit for bosses');
  content.dispose();
});

test('a second press of Q during a leap leaps again, then it rests', () => {
  const press = createSecondLeap();
  assert.equal(press(10), false);
  assert.equal(press(10.3), true);
  assert.equal(press(10.6), false);
  assert.equal(press(10.3 + AGAIN.rest + 0.1), false, 'that is a first leap again');
  assert.equal(press(10.3 + AGAIN.rest + 0.4), true);
});

test('from afar a glint is seen, and after her trial a small sun at night', () => {
  const made = [];
  let beaten = false;
  let here = false;
  const afar = buildAfar({ add: (object) => (made.push(object), object), quests: { boss: () => ({ beaten }) }, fight: { isOn: false }, regions: { isHere: () => here } });
  const [glint, sun] = made;
  afar.update(0.1, { night: 0 });
  assert.ok(glint.visible && !sun.visible);
  here = true;
  afar.update(0.1, { night: 0 });
  assert.ok(!glint.visible, 'the temple has its own');
  beaten = true;
  afar.update(0.1, { night: 1 });
  assert.ok(sun.visible);
});
