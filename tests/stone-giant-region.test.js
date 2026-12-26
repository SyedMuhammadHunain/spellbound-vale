// The stone field as a region: its data, what is built there, and the whole fight through boss-world.js. Only the
// picture and the screen are stand-ins.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createBosses } from '../src/boss-world.js';
import { createFight } from '../src/fight.js';
import { checkRegion, REGIONS } from '../src/region-list.js';
import REGION, { CHIPS } from '../src/region-stone-giant.js';

const element = () => ({ id: '', innerHTML: '', textContent: '', style: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, appendChild() {}, remove() {}, setAttribute() {}, querySelector: () => element(), querySelectorAll: () => [] });
globalThis.document = { createElement: element, createElementNS: element, head: element(), body: element(), getElementById: () => null };
const { build } = await import('../src/stone-giant-content.js');

function makeKit() {
  const nothing = () => {};
  const effects = new Proxy({}, { get: () => nothing });
  const scene = new THREE.Scene();
  const fight = createFight();
  let foe = null;
  const player = { feet: new THREE.Vector3(-30, 0, 330), eyes: new THREE.Vector3(), isUp: true, rider: null, slow: 1, drift(x, z) { this.feet.x += x; this.feet.z += z; } };
  const view = { isInEyes: true, isCalm: false, blocker: null, toggle() { this.isInEyes = !this.isInEyes; } };
  const world = { structures: [], plantSites: [], pieceMaterials: { solid: new THREE.MeshToonMaterial() } };
  const combat = { fight, foes: { clear: nothing }, pack: { creatures: [], leave: nothing }, arena: null, wake: nothing, meet({ foe: boss, from }) { if (foe) return false; foe = boss; fight.begin(from.clone()); return true; } };
  const scenes = { play: nothing, isCalm: false };
  const bosses = createBosses({ scene, world, effects, combat, scenes, player, clock: () => time, document: globalThis.document });
  const have = {};
  const quests = { haveOf: (event) => have[event] ?? [], happened: (event, name) => { have[event] = [...new Set([...(have[event] ?? []), name])]; }, stepOf: () => ({ beat: 'stone-giant' }), stateOf: () => 'running' };
  let time = 0;
  const kit = { add: (object) => (scene.add(object), object), person: (fields) => ({ ...fields }), world, effects, combat, player, view, camera: new THREE.PerspectiveCamera(), bosses, quests, say: nothing, isCalm: () => false, isTalking: () => false, isFighting: () => foe !== null };
  const run = (seconds, content) => {
    for (let t = 0; t < seconds; t += 1 / 30) {
      time += 1 / 30;
      fight.update(1 / 30);
      player.feet.add(player.rider.carry(player.feet, 0, 0, 1 / 30) ?? new THREE.Vector3());
      if (foe) {
        foe.update(1 / 30, { feet: player.feet, velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, 1) });
        if (!foe.isAlive) foe = null;
      }
      content.update(1 / 30);
    }
  };
  return { kit, run, scene, world };
}

test('the region keeps the rules of regions and is in the list', () => {
  assert.deepEqual(checkRegion(REGION), []);
  assert.ok(REGIONS.includes(REGION));
});

test('chips and faces are taken with E and told to the quest', () => {
  const { kit, run } = makeKit();
  const content = build(kit);
  kit.player.feet.set(CHIPS[0].x, 0, CHIPS[0].z);
  run(0.1, content);
  const thing = content.things.find((one) => one.isNear(kit.player.feet));
  thing.use();
  assert.equal(kit.quests.haveOf('stone-giant-chip').length, 1);
  assert.ok(!thing.isNear(kit.player.feet));
  content.dispose();
});

test('she stands at the hut, the hill stands up with her, 16 parts are there for her spells, and each spell takes life', () => {
  const { kit, run, world } = makeKit();
  const content = build(kit);
  run(0.1, content);
  const { rider } = kit.player;
  // onto the garden before the hut
  const deck = content.body.decks().find((d) => d.id === 'plateau');
  kit.player.feet.copy(deck.a).add(deck.b).multiplyScalar(0.5);
  assert.notEqual(rider.land(kit.player.feet, kit.player.feet.y + 0.1), null, 'no garden to stand on');
  run(3.7, content);
  assert.ok(kit.bosses.current, 'it has not risen');
  const low = kit.player.feet.y;
  run(9, content);
  assert.equal(rider.deck, 'plateau');
  assert.ok(kit.player.feet.y - low > 20, `${kit.player.feet.y - low}`);
  assert.equal(world.structures.filter((s) => s.foe?.reach === 9).length, 16);
  const b = kit.bosses.current;
  for (const spell of ['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame']) {
    const before = b.life;
    const chest = world.structures.find((s) => s.foe?.reach === 9);
    chest.foe.hit(chest.center.clone(), spell, 1);
    run(0.1, content);
    assert.ok(b.life < before, spell);
  }
  content.dispose();
});

test('the crawler is made of shapes that exist', async () => {
  const { createShapeGeometry } = await import('../src/shapes.js');
  const { CRAWLER } = await import('../src/stone-giant-crawler.js');
  for (const { shape } of CRAWLER.shape.parts) assert.ok(createShapeGeometry(shape).attributes.position.count > 0, shape);
});

test('the crawler rolls at her and strikes where it is', async () => {
  const { CRAWLER } = await import('../src/stone-giant-crawler.js');
  const { begin, during } = CRAWLER.attacks.roll;
  const creature = { at: new THREE.Vector3(0, 0, 0) };
  const her = { feet: new THREE.Vector3(3, 0, 4) };
  const struck = [];
  const tools = { move: (dx, dz) => { creature.at.x += dx; creature.at.z += dz; }, strike: (blow) => { struck.push(blow.at); return 'hit'; } };
  begin(creature, her);
  for (let t = 0; t < 0.8; t += 0.05) during(creature, 0.05, her, tools);
  assert.ok(creature.at.x > 5 && creature.at.z > 7);
  assert.deepEqual(struck, [creature.at]);
});

test('the golden light knows where to point while the region is away', () => {
  assert.deepEqual(REGION.quest.places['stone-giant-chip'], CHIPS[0]);
  assert.ok(REGION.quest.places['stone-giant-face']);
  assert.equal(REGION.quest.words.places, undefined);
});

test('the golden light stands on the garden, and a fight that ends in the middle of a picture breaks nothing', () => {
  const { kit, run } = makeKit();
  const content = build(kit);
  run(0.2, content);
  const light = content.placeOf('stone-giant');
  const garden = content.body.decks().find((deck) => deck.id === 'plateau');
  assert.ok(light.distanceTo(garden.a.clone().lerp(garden.b, 0.5)) < 0.1);
  const shape = content.body.stage.shape(new THREE.Scene(), {});
  shape.dispose();
  shape.update(0.1, {});
});
