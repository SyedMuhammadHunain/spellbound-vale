import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { alongPath, dragonPath, LASTS, LONG, SPACING } from '../src/black-flame.js';
import { ANSWERS, createPack, OTHERWISE } from '../src/creatures.js';
import { createPiece, freeze, igniteBlack, rebuild, updateStructures } from '../src/debris.js';
import { createCaster, SPELLS } from '../src/gestures.js';
import { createRewards } from '../src/save.js';
import { pageHtml } from '../src/book-pages.js';
import { store } from './save.test.js';
import { magicWorld } from './magic-world.js';

const flat = () => 0;
const wood = (x, y, z, more = {}) => createPiece({ shape: 'box', position: new THREE.Vector3(x, y, z), scale: new THREE.Vector3(1, 1, 1), color: '#c90', burns: true, ...more });
const thing = (pieces, more = {}) => ({ kind: 'tower', site: {}, pieces, center: pieces.reduce((sum, p) => sum.add(p.position), new THREE.Vector3()).divideScalar(pieces.length), ...more });

test('the key 0 does nothing until the black flame is hers', () => {
  const rewards = createRewards(store());
  const casts = [];
  const caster = createCaster({ cast: (s) => casts.push(s), release() {}, has: (id) => !SPELLS[id].isReward || rewards.has(id) });
  assert.equal(SPELLS.flame.key, '0');
  caster.select('flame');
  assert.equal(caster.selected, 'fireball');
  caster.selectNext(-1);
  assert.equal(caster.selected, 'ball', 'the wheel goes past it');
  rewards.unlock('flame');
  caster.select('flame');
  caster.press();
  caster.update(null, false, 1);
  caster.update(null, false, 5);
  caster.press();
  caster.update(null, false, 6);
  assert.deepEqual(casts, ['flame'], 'ready again only after 12 s');
  assert.equal(SPELLS.flame.cooldown, 12);
});

test('what she has won is kept, and old or broken saves do no harm', () => {
  const place = store('{"steps":{"hat":2}}');
  assert.equal(createRewards(place).has('flame'), false);
  assert.equal(createRewards(place).unlock('flame'), true);
  assert.equal(createRewards(place).unlock('flame'), false);
  assert.equal(createRewards(place).has('flame'), true);
  assert.equal(place.kept.get('wizard-hands-story'), '{"steps":{"hat":2}}');
  place.setItem('wizard-hands-rewards', '{');
  assert.equal(createRewards(place).has('flame'), false);
  assert.equal(createRewards(null).unlock('flame'), true);
});

test('the book shows it only when it is hers', () => {
  const now = { has: () => true };
  assert.doesNotMatch(pageHtml('spells', { has: () => false }).join(''), /Black Flame|data-spell="flame"/);
  assert.match(pageHtml('spells', now).join(''), /data-spell="flame"[^]*Black Flame[^]*<kbd>0<\/kbd>/);
});

test('the dragon leaves the wand, flies about 40 m and stays over the land', () => {
  const path = dragonPath(new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0, -0.4, -1), [], flat);
  assert.deepEqual(path[0].toArray(), [0, 1.5, 0]);
  const length = (path.length - 1) * SPACING;
  assert.ok(length > LONG && length < LONG + 20, `${length} m`);
  assert.ok(Math.min(...path.map((p) => p.y)) >= 0.79);
  assert.ok(Math.max(...path.map((p) => -p.z)) > 40);
  for (let i = 1; i < path.length; i++) assert.ok(path[i].distanceTo(path[i - 1]) < SPACING * 1.2, 'no jumps');
  assert.ok(alongPath(path, 1e9).equals(path.at(-1)));
});

test('on its way out it still reaches what she aims at', () => {
  const path = dragonPath(new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0, 0, -1), [], flat);
  for (const far of [6, 10, 20, 30]) {
    const near = Math.min(...path.map((p) => Math.hypot(p.x, p.z + far)));
    assert.ok(near < 3, `${near} m from a thing ${far} m ahead`);
  }
});

test('it winds round what stands in its way, at least once', () => {
  const tower = { x: 0.5, z: -18, half: 2, top: 9 };
  const path = dragonPath(new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0, 0, -1), [tower], flat);
  let turned = 0;
  let last = null;
  let highest = 0;
  for (const p of path) {
    const far = Math.hypot(p.x - tower.x, p.z - tower.z);
    if (far > 4.5) { last = null; continue; }
    assert.ok(far > tower.half, `it goes through: ${far}`);
    const angle = Math.atan2(p.z - tower.z, p.x - tower.x);
    if (last !== null) turned += Math.atan2(Math.sin(angle - last), Math.cos(angle - last));
    last = angle;
    highest = Math.max(highest, p.y);
  }
  assert.ok(Math.abs(turned) > 2 * Math.PI, `${turned} radians`);
  assert.ok(highest > 6, `up to ${highest}`);
});

test('black fire burns in rain, takes stone and ice, and only heal or time ends it', () => {
  const [plank, stone, iced] = [wood(0, 1, 0), wood(2, 1, 0, { burns: false }), wood(4, 1, 0)];
  const house = thing([plank, stone, iced]);
  freeze(iced, 60);
  for (const piece of house.pieces) assert.ok(igniteBlack(piece, LASTS));
  assert.equal(iced.frozen, 0, 'it has thawed');
  freeze(plank, 5);
  assert.equal(plank.frozen, 0, 'ice does not put it out');
  for (let t = 0; t < 8; t += 0.1) updateStructures([house], 0.1, 1);
  assert.ok(house.pieces.every((p) => p.burning > 0), 'still burning in rain after 8 s');
  for (let t = 0; t < 5; t += 0.1) updateStructures([house], 0.1, 1);
  assert.ok(house.pieces.every((p) => p.burning === 0 && !p.black), 'out after its time');
  assert.ok(stone.charred && stone.state === 'solid');

  const again = wood(0, 1, 0);
  igniteBlack(again, LASTS);
  rebuild(thing([again]));
  assert.ok(again.burning === 0 && !again.black, 'heal puts it out');
});

function inTheWay() {
  const planks = [];
  for (let y = 0; y < 6; y++) for (const x of [-1, 0, 1]) planks.push(wood(x, y + 0.5, -12, { layer: y }));
  const crate = createPiece({ shape: 'box', position: new THREE.Vector3(1.5, 1.2, -6), scale: new THREE.Vector3(0.3, 0.3, 0.3), color: '#c90', burns: true });
  const hit = [];
  const foe = thing([wood(0, 1.5, -24)], { kind: 'creature', foe: { isAlive: true, middle: new THREE.Vector3(0, 1.8, -24), hit: (point, spell) => hit.push(spell) } });
  const structures = [thing(planks), thing([crate]), foe];
  const world = magicWorld({ at: [0, 0], structures, hasPhysics: false });
  const floor = world.camera.position.y - 1.75;
  for (const s of structures) {
    for (const p of s.pieces) p.position.y += floor;
    s.center.y += floor;
  }
  foe.foe.middle.y += floor;
  return { world, planks, crate, hit };
}

test('cast, it burns what stands in its way, tears light things loose and hits a foe once', () => {
  const { world, planks, crate, hit } = inTheWay();
  world.aimAt(0, 1.75, -30);
  world.spells.cast('flame');
  assert.ok(world.spells.dragons.flying);
  world.run(0.3);
  world.run(6);
  assert.equal(world.spells.dragons.flying, null, 'gone after its way');
  assert.ok(planks.filter((p) => p.black).length >= planks.length * 0.8, `${planks.filter((p) => p.black).length} burn`);
  assert.notEqual(crate.state, 'solid');
  assert.deepEqual(hit, ['flame']);
  assert.ok(world.calls.darkFlame > 50 && world.calls.showDragon > 100);
  world.run(13);
  assert.equal(world.spells.dragons.burning, 0);
});

test('a kind that knows nothing of a spell is still hurt, and every known kind has its own answer', () => {
  for (const kind of ['wolf', 'ghost', 'giant']) assert.ok(ANSWERS[kind].flame.burns > 0);
  assert.ok(OTHERWISE.life > 0);
  const pack = createPack({ arena: { middle: new THREE.Vector3(), radius: 20, stones: [] }, fight: { endTurn() {}, takeTurn() {} }, floorAt: flat });
  const wolf = pack.add('wolf', new THREE.Vector3(3, 0, 0));
  wolf.hit(wolf.at, 'a spell of another day', 1);
  assert.ok(wolf.life < wolf.full);
});
