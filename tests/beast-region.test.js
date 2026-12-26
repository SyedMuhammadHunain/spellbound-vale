import * as THREE from 'three';
import { ARENAS } from '../src/beast-places.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRegion, REGIONS } from '../src/region-list.js';
import region from '../src/region-beast-people.js';
import { ODRAN } from '../src/lion.js';
import { FLOORS } from '../src/beast-places.js';
import { groundHeight } from '../src/ground.js';

test('the country of the beast people is a region with three level floors', () => {
  assert.ok(REGIONS.includes(region));
  assert.deepEqual(checkRegion(region), []);
  for (const [name, { x, z, r }] of Object.entries(FLOORS)) {
    const middle = groundHeight(x, z);
    for (let i = 0; i < 8; i++) {
      const height = groundHeight(x + Math.cos(i) * r * 0.9, z + Math.sin(i) * r * 0.9);
      assert.ok(Math.abs(height - middle) < 0.01, `${name} is level: ${height} and ${middle}`);
    }
  }
});

test('its content brings the buildings and the two wild kinds', async () => {
  const { build } = await region.content();
  const sites = [];
  const added = [];
  const content = build({
    sites: (list) => sites.push(...list), add: (o) => (added.push(o), o), combat: {}, player: { feet: { x: 0, y: 0, z: 0 } },
    world: { plantSites: [] }, structures: [], isTalking: () => false, person: (p) => p,
  });
  assert.ok(sites.length > 10);
  assert.equal(added.length, 4, 'camp floor, feast and two groups asleep');
  content.dispose();
});

test('the three are stood before in their order, each in its own arena', async () => {
  const { fightAt, turnOf } = await region.content();
  const ids = [ODRAN.before[0].id, ODRAN.before[1].id, ODRAN.id];
  assert.equal(ODRAN.id, region.id);
  for (let done = 0; done < 3; done++) assert.equal(turnOf((id) => ids.indexOf(id) < done), ids[done]);
  assert.equal(turnOf(() => true), null);
  for (const boss of [...ODRAN.before, ODRAN]) {
    const { x, z } = boss.arena.middle;
    assert.equal(fightAt(boss.id, { x, z }), boss.id);
    assert.equal(fightAt(boss.id, { x: x + 30, z }), null);
  }
});

test('the quest asks for the three, and the people and secrets are the region\'s own', () => {
  assert.deepEqual(region.quest.steps.filter((s) => s.beat).map((s) => s.beat), [ODRAN.before[0].id, ODRAN.before[1].id, ODRAN.id]);
  assert.equal(Object.keys(region.people).length, 2);
  assert.equal(Object.keys(region.secrets).length, 3);
});

test('who has stood before the king finds the feast', async () => {
  const { build } = await region.content();
  const added = [];
  let beaten = false;
  const content = build({
    sites: () => {}, add: (o) => (added.push(o), o), person: (p) => p, combat: { fight: { isOn: false } }, player: { feet: { x: 0, y: 0, z: 0 } },
    world: { plantSites: [] }, structures: [], isTalking: () => false,
    bosses: { add() {}, record: () => ({ beaten }), isBusy: false, current: null },
  });
  const feast = added.find((o) => o.isGroup && o.children.length === 4);
  content.update(0.1, { night: 0 });
  assert.equal(feast.visible, false);
  beaten = true;
  content.update(0.1, { night: 0 });
  assert.equal(feast.visible, true);
  content.dispose();
});

test('fought once more, she is set down looking up the court at his palace', async () => {
  const { build } = await region.content();
  let boss = null;
  let stood = null;
  let yaw = 0;
  const content = build({
    sites: () => {}, add: (o) => o, person: (p) => p, combat: { fight: { isOn: false } },
    player: { feet: { x: 0, y: 0, z: 0 }, standAt: (p) => { stood = p; }, lookTo: (to) => { yaw = to; } },
    world: { plantSites: [] }, structures: [], isTalking: () => false,
    bosses: { add: (b) => { boss = b; }, record: () => ({ beaten: true }), isBusy: false, current: null },
  });
  boss.bring();
  const lookingZ = -Math.cos(yaw);
  assert.ok((boss.arena.middle.z - stood.z) * lookingZ > 5, 'he is in front of her');
  assert.ok(Math.hypot(stood.x - boss.arena.middle.x, stood.z - boss.arena.middle.z) < boss.arena.endsAt);
  content.dispose();
});

test('nothing grows or lies where she is set down to fight the king', () => {
  const { standAt } = ARENAS.court;
  const holds = (list) => list.some((d) => Math.hypot(standAt.x - d.x, standAt.z - d.z) < d.r - 5);
  assert.ok(holds(region.clear), 'clear');
  assert.ok(holds(region.grows.filter((d) => d.stones === 0 && d.trees === 0)), 'grows');
});

test('by night the lamp of the place where she is burns; between two of them neither is seen to jump', async () => {
  const { build } = await region.content();
  const feet = new THREE.Vector3();
  let lit = [];
  const content = build({
    sites: () => {}, add: (o) => o, person: (p) => p, combat: { fight: { isOn: false } }, player: { feet }, world: { plantSites: [] }, structures: [], isTalking: () => false,
    effects: { lantern: (at, color, power) => lit.push({ at: at.clone(), power }) },
  });
  const burn = (night = 1) => { lit = []; content.update(1 / 60, { night }); return lit.sort((a, b) => b.power - a.power)[0]; };
  for (const { x, z } of [ARENAS.camp, ARENAS.grove, ARENAS.court]) {
    feet.set(x, groundHeight(x, z), z + 12);
    const best = burn();
    assert.ok(best.at.x === x && best.at.z === z && best.power > 21, 'her own');
    assert.equal(burn(0), undefined, 'none by day');
  }
  feet.lerpVectors(ARENAS.grove, ARENAS.court, 0.5);
  assert.ok((burn()?.power ?? 0) < 6);
  content.dispose();
});
