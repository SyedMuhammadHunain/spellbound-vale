import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DARK_KINDS } from '../src/dark-trees.js';
import { explode, rebuild, updateStructures } from '../src/debris.js';
import { FRUIT_TREES, forestSites } from '../src/forest.js';
import { createSleepers } from '../src/sleepers.js';
import { CASTLE, groundHeight, HOUSES, pondAt, PONDS, regionAt, riverAt, shoreDistance, TOWERS, VILLAGES } from '../src/ground.js';
import { pathDistance } from '../src/paths.js';
import { createPlant, looks } from '../src/trees.js';
import { TOWN_TREES } from '../src/town.js';

const sites = forestSites();
const roomOf = ({ look, size }) => (looks[look].isStone ? size * Math.min(0.4, looks[look].reach) : 0.4);
const isStone = (site) => looks[site.look].isStone;
const trees = sites.filter((s) => !isStone(s));
const stones = sites.filter((s) => isStone(s) && !s.kind); // the old ones; those from the pack have their own test

test('about 3000 trees of 13 kinds, from 2 to 14 m, and about 1500 stones from small to 5 m', () => {
  const usual = trees.filter((t) => !(t.look in DARK_KINDS)); // the great ones are in dark-forest.test.js
  assert.ok(usual.length > 2700 && usual.length < 3300, `${usual.length} trees`);
  assert.equal(new Set(usual.map((t) => t.look)).size, 13);
  const heights = usual.map((t) => t.height);
  assert.ok(Math.min(...heights) >= 2 && Math.min(...heights) < 2.6 && Math.max(...heights) > 13 && Math.max(...heights) < 15, `${Math.min(...heights)} to ${Math.max(...heights)} m`);
  assert.ok(stones.length > 1250 && stones.length < 1800, `${stones.length} stones`);
  const sizes = stones.map((s) => s.size);
  assert.ok(Math.min(...sizes) >= 0.5 && Math.min(...sizes) < 0.7 && Math.max(...sizes) > 4, `${Math.max(...sizes)}`);
});

test('the same world on every start', () => {
  const again = forestSites();
  assert.deepEqual(again.map((s) => [s.look, s.x, s.z, s.size]), sites.map((s) => [s.look, s.x, s.z, s.size]));
});

test('nothing grows in water, in buildings or inside something else', () => {
  for (const [i, site] of sites.entries()) {
    assert.ok(!pondAt(site.x, site.z), `in a pond: ${site.x}, ${site.z}`);
    for (const b of [...TOWERS, ...HOUSES]) assert.ok(Math.hypot(b.x - site.x, b.z - site.z) > 5);
    for (const other of sites.slice(i + 1)) {
      const room = roomOf(site) + roomOf(other);
      assert.ok(Math.hypot(other.x - site.x, other.z - site.z) > Math.min(room, 1.8), `${site.look} and ${other.look} at ${site.x}, ${site.z}`);
    }
  }
});

test('the forest is thick, the meadow open, the stone field stony', () => {
  const share = (list, name) => list.filter((s) => regionAt(s.x, s.z)[name] > 0.5).length / list.length;
  assert.ok(share(trees, 'forest') > 0.5, `${share(trees, 'forest')} of the trees`);
  assert.ok(share(stones, 'stones') > 0.4, `${share(stones, 'stones')} of the stones`);
  const inMeadow = trees.filter((s) => Object.values(regionAt(s.x, s.z)).every((v) => v < 0.5)).length;
  assert.ok(inMeadow > 50 && inMeadow < 520, `${inMeadow} trees in the meadow`);
});

test('fruit trees stand near villages and the garden, and red maples are few', () => {
  const places = [{ x: 0, z: 0, r: 20 }, ...Object.values(VILLAGES)];
  for (const look of ['apple', 'orange', 'mango', 'plum']) {
    const own = trees.filter((t) => t.look === look);
    assert.ok(own.length >= 20, `${own.length} ${look}`);
    const isAtField = (t) => FRUIT_TREES.some(([, x, z]) => x === t.x && z === t.z);
    const isInTown = (t) => TOWN_TREES.some(([, x, z]) => x === t.x && z === t.z);
    for (const t of own) assert.ok(isAtField(t) || isInTown(t) || places.some((p) => Math.hypot(p.x - t.x, p.z - t.z) < p.r + 33), look);
  }
  for (const v of places) assert.ok(trees.filter((t) => ['apple', 'orange', 'mango', 'plum'].includes(t.look) && Math.hypot(v.x - t.x, v.z - t.z) < v.r + 33).length >= 6, JSON.stringify(v));
  const maples = trees.filter((t) => t.look === 'maple').length;
  assert.ok(maples >= 8 && maples <= 50, `${maples} maples`);
});

test('in the forest crowns touch, and small trees stand between tall ones', () => {
  const inside = trees.filter((t) => regionAt(t.x, t.z).forest > 0.9);
  const near = (t, far) => inside.filter((o) => o !== t && Math.hypot(o.x - t.x, o.z - t.z) < far(o));
  const touching = inside.filter((t) => near(t, (o) => o.reach + t.reach).length > 0).length / inside.length;
  assert.ok(touching > 0.85, `${touching} touch`);
  const small = inside.filter((t) => t.look === 'small');
  assert.ok(small.length > 200, `${small.length} small ones`);
  assert.ok(small.filter((t) => near(t, () => 7).some((o) => o.height > 6)).length > small.length * 0.9);
});

test('willows and palms stand at every lake, willows at the river too, and nowhere else', () => {
  const lakes = PONDS.filter((p) => p.wobble);
  const own = trees.filter((t) => ['willow', 'palm'].includes(t.look));
  for (const t of own) assert.ok(lakes.some((p) => shoreDistance(p, t.x, t.z) > -15.1) || (t.look === 'willow' && riverAt(t.x, t.z)?.off < 16), `${t.look} at ${t.x}, ${t.z}`);
  for (const p of lakes) assert.ok(own.filter((t) => shoreDistance(p, t.x, t.z) > -15.1) || (t.look === 'willow' && riverAt(t.x, t.z)?.off < 16).length >= 8);
  for (const look of ['willow', 'palm']) assert.ok(own.filter((t) => t.look === look).length >= 20, look);
});

test('paths, villages and the starting place stay open', () => {
  for (const t of trees) {
    assert.ok(pathDistance(t.x, t.z) > 2.5 || t.look === 'oak', `${t.look} on a path`);
    assert.ok(Math.hypot(t.x, t.z - 8) > 8);
    for (const v of Object.values(VILLAGES)) assert.ok(Math.hypot(v.x - t.x, v.z - t.z) >= v.r);
  }
});

function setup() {
  const structures = [];
  const forgotten = [];
  const forest = createSleepers(structures, forestSites(), { onSleep: (s) => forgotten.push(s) });
  const play = (seconds, place) => {
    for (let t = 0; t < seconds; t += 0.05) { updateStructures(structures, 0.05); forest.update(0.05, place); }
  };
  return { forest, structures, forgotten, play };
}
const far = trees.find((t) => Math.hypot(t.x, t.z) > 400);
const at = (site, up = 0) => new THREE.Vector3(site.x, site.y + up, site.z);

test('a sleeper wakes up exactly where it stood', () => {
  const { forest, structures } = setup();
  assert.equal(structures.length, 0);
  forest.wakeNear(at(far, 1), 0.5);
  const woken = structures.find((s) => s.site.x === far.x);
  const own = createPlant(far);
  woken.pieces.forEach((p, i) => assert.ok(p.position.distanceTo(own.pieces[i].position) < 1e-9));
});

test('what is near her is awake, and unhurt things sleep again behind her', () => {
  const { structures, forgotten, play } = setup();
  play(1, at(far));
  const woken = [...structures];
  assert.ok(woken.length > 0);
  play(6, new THREE.Vector3(0, groundHeight(0, 8), 8));
  assert.ok(woken.every((s) => !structures.includes(s) && forgotten.includes(s)));
});

test('a broken tree is still broken when she comes back, and sleeps once it is healed', () => {
  const { forest, structures, play } = setup();
  const away = new THREE.Vector3(0, groundHeight(0, 8), 8);
  forest.wakeNear(at(far, 1), 0.5);
  const tree = structures.find((s) => s.site.x === far.x);
  explode([tree], at(far, 1), 3, 8, true);
  play(20, away);
  assert.ok(structures.includes(tree));
  assert.ok(tree.pieces.some((p) => p.state !== 'solid'));
  rebuild(tree);
  play(12, away);
  assert.ok(!structures.includes(tree));
});

test('looking at sleepers does not wake them', () => {
  const { forest, structures } = setup();
  assert.ok(forest.asleepNear(at(far, 1), 1).length > 0);
  assert.equal(structures.length, 0);
});

test('on the broom, trunks and stones ahead are awake before she reaches them', () => {
  const { forest, structures } = setup();
  const speed = 40;
  const place = new THREE.Vector3(-400, 0, 85); // through the thick forest
  let met = 0;
  for (let x = -400; x < -180; x += speed * 0.05) {
    place.set(x, groundHeight(x, 85) + 2, 85);
    updateStructures(structures, 0.05);
    forest.update(0.05, place, new THREE.Vector3(speed, 0, 0));
    for (const site of forest.sites) {
      if (Math.hypot(site.x - place.x - 1.5, site.z - place.z) > 2.5) continue;
      met++;
      assert.ok(site.isAwake, `${site.look} asleep ${(site.x - place.x).toFixed(1)} m ahead of her`);
    }
  }
  assert.ok(met > 40, `met only ${met}`);
  assert.ok(structures.length < 150, `${structures.length} awake at once`);
});

test('high over the forest nothing wakes', () => {
  const { forest, structures } = setup();
  for (let x = -400; x < -180; x += 2) forest.update(0.05, new THREE.Vector3(x, groundHeight(x, 85) + 45, 85), new THREE.Vector3(40, 0, 0));
  assert.equal(structures.length, 0);
});

test('no tree and no stone stands inside the black castle', () => {
  assert.deepEqual(forestSites().filter(({ x, z }) => Math.hypot(x - CASTLE.x, z - CASTLE.z) < CASTLE.r), []);
});
