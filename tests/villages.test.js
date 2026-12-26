import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { putTogether } from '../src/building-parts.js';
import { collapse, explode, ignite, rebuild, updateStructures } from '../src/debris.js';
import { groundHeight, pondAt, VILLAGES, waterHeight } from '../src/ground.js';
import { grassAt } from '../src/meadow.js';
import { motionOf, updateMotion } from '../src/motion.js';
import { createPhysics } from '../src/physics.js';
import { createChimneySmoke } from '../src/chimney-smoke.js';
import { cut } from '../src/slash.js';
import { createSleepers } from '../src/sleepers.js';
import { createVillageView } from '../src/village-view.js';
import { villageSites } from '../src/villages.js';
import { forestSites } from '../src/forest.js';

const sites = villageSites();
const buildings = sites.filter((s) => s.isBuilding);

function setup() {
  const structures = [];
  const sleepers = createSleepers(structures, villageSites());
  const play = (seconds, place) => {
    for (let t = 0; t < seconds; t += 0.05) { updateStructures(structures, 0.05); sleepers.update(0.05, place); }
  };
  return { structures, sleepers, play };
}
const nextTo = (site, far = 7) => new THREE.Vector3(site.x + far, site.y, site.z);
const FAR_AWAY = new THREE.Vector3(0, groundHeight(0, 8), 8);

test('a building sleeps until she comes near, and sleeps again behind her', () => {
  const { structures, play } = setup();
  play(1, FAR_AWAY);
  assert.equal(structures.length, 0);
  play(1, nextTo(buildings[0]));
  assert.ok(structures.some((s) => s.site.x === buildings[0].x));
  play(6, FAR_AWAY);
  assert.equal(structures.length, 0);
});

test('every building wakes up and heals exactly as it was drawn', () => {
  for (const site of sites) {
    const [drawn, woken] = [site.create(), site.create()];
    assert.ok(drawn.pieces.length >= (site.isBuilding ? 40 : 1) && drawn.pieces.length <= 330, `${site.kind}: ${drawn.pieces.length} pieces`);
    explode([woken], woken.center.clone().add(new THREE.Vector3(1, 1, 1)), 5, 10, false);
    rebuild(woken);
    for (let t = 0; t < 6; t += 0.05) updateStructures([woken], 0.05);
    woken.pieces.forEach((p, i) => {
      const own = drawn.pieces[i];
      assert.equal(p.state, 'solid');
      assert.ok(p.position.distanceTo(own.position) < 1e-6 && p.rotation.angleTo(own.rotation) < 1e-3 && p.scale.equals(own.scale), site.kind);
      assert.equal(p.color.getHexString(), own.color.getHexString());
    });
  }
});

test('a broken building stays broken, however far she goes', () => {
  const { structures, sleepers, play } = setup();
  const [site] = buildings;
  sleepers.wakeNear(nextTo(site, 2), 1);
  explode(structures, nextTo(site, 2), 4, 10, false);
  play(10, FAR_AWAY);
  assert.ok(structures.some((s) => s.site.x === site.x));
});

test('the ground of a village is level, and no tree or stone stands in it', () => {
  for (const [name, { x, z, r }] of Object.entries(VILLAGES)) {
    for (const s of sites.filter((site) => site.village === name && site.isBuilding && !site.isOnWater)) {
      const slope = [0, 1.57, 3.14, 4.71].map((a) => Math.abs(groundHeight(s.x + Math.cos(a) * 4, s.z + Math.sin(a) * 4) - s.y));
      assert.ok(Math.max(...slope) < 0.35, `${s.kind} in ${name} on a slope of ${Math.max(...slope)}`);
    }
    for (const s of forestSites()) assert.ok(Math.hypot(s.x - x, s.z - z) >= r, `${s.look} in ${name}`);
  }
});

test('no grass grows inside a building', () => {
  for (const site of buildings) if (!site.isOnWater) assert.equal(grassAt(site.x, site.z), 0, site.kind);
});

// Two rows of houses, closer together than in any village
function street() {
  return Array.from({ length: 8 }, (_, i) => {
    const site = { ...buildings[i % buildings.length], x: -160 + (i >> 1) * 22, z: i % 2 ? 46 : 34, turn: i * 0.5 };
    site.y = groundHeight(site.x, site.z);
    site.create = () => putTogether(site);
    return site;
  });
}

test('flying fast into a village, one building wakes in a picture, and none too late', () => {
  const structures = [];
  const sites = street();
  const sleepers = createSleepers(structures, sites);
  const place = new THREE.Vector3(-190, groundHeight(-190, 40) + 1.5, 40);
  let before = 0;
  let met = 0;
  for (; place.x < -70; place.x += 40 / 60) {
    sleepers.update(1 / 60, place, new THREE.Vector3(40, 0, 0));
    assert.ok(structures.length - before <= 1, 'two at once');
    before = structures.length;
    for (const site of sites) {
      if (Math.hypot(site.x - place.x, site.z - place.z) > site.reach + 0.7) continue;
      met++;
      assert.ok(site.isAwake, `asleep ${site.x - place.x} m ahead of her`);
    }
  }
  assert.ok(met > 20, `${met}`);
});

test('standing between sleeping buildings, all of them wake up within half a second', () => {
  const structures = [];
  const sleepers = createSleepers(structures, street());
  const place = new THREE.Vector3(-160, groundHeight(-160, 40), 40);
  for (let t = 0; t < 0.5; t += 1 / 60) sleepers.update(1 / 60, place);
  assert.ok(structures.length >= 2, `${structures.length}`);
});

test('on the broom she cannot fly through a building', () => {
  for (const site of street().slice(0, 3)) {
    const structures = [];
    const physics = createPhysics(structures);
    const sleepers = createSleepers(structures, [site], { onSleep: (s) => physics.forget(s) });
    const walker = physics.addWalker(new THREE.Vector3(site.x - 25, site.y + 1.2, site.z));
    const velocity = new THREE.Vector3(40, 0, 0);
    let nearest = Infinity;
    for (let t = 0; t < 1.5; t += 1 / 60) {
      sleepers.update(1 / 60, walker.feet, velocity);
      physics.update(1 / 60);
      walker.fly(velocity, 1 / 60);
      const isInside = Math.hypot(walker.feet.x - site.x, walker.feet.z - site.z) < site.depth / 2 - 0.3 && walker.feet.y < site.y + 2;
      assert.ok(!isInside, 'inside the house');
      nearest = Math.min(nearest, Math.hypot(walker.feet.x - site.x, walker.feet.z - site.z));
    }
    assert.ok(nearest < 6, `never came near: ${nearest}`);
  }
});

// Two boxes on the ground, each turned its own way: do they overlap?
function overlap(a, b, room = 0) {
  const cornersOf = ({ x, z, turn, width, depth }, more) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => {
    const [dx, dz] = [i * (width / 2 + more), j * (depth / 2 + more)];
    return [x + dx * Math.cos(turn) + dz * Math.sin(turn), z - dx * Math.sin(turn) + dz * Math.cos(turn)];
  });
  const [p, q] = [cornersOf(a, room), cornersOf(b, 0)];
  return ![a.turn, a.turn + Math.PI / 2, b.turn, b.turn + Math.PI / 2].some((angle) => {
    const along = (corners) => corners.map(([x, z]) => x * Math.cos(angle) - z * Math.sin(angle));
    return Math.max(...along(p)) < Math.min(...along(q)) || Math.max(...along(q)) < Math.min(...along(p));
  });
}

test('buildings leave room to walk between them, and stay in their village', () => {
  for (const [i, a] of buildings.entries()) {
    const village = VILLAGES[a.village];
    if (!a.isOnWater) assert.ok(Math.hypot(a.x - village.x, a.z - village.z) + a.width / 2 < village.r, `${a.kind} at the edge of ${a.village}`);
    for (const b of buildings.slice(i + 1)) assert.ok(!overlap(a, b, 1.4), `${a.kind} and ${b.kind} in ${a.village}`);
  }
});

test('no two buildings are the same', () => {
  const looks = buildings.map((s) => JSON.stringify([s.kind, s.width, s.depth, s.roof, s.plaster, s.rise, s.ruin, s.tall]));
  assert.equal(new Set(looks).size, looks.length);
});

test('no piece is under the ground, too far out, or without anything next to it', () => {
  for (const site of buildings) {
    const { pieces, center } = site.create();
    const box = new THREE.Box3();
    const balls = pieces.map((p) => ({ p, size: p.scale.length() / 2 }));
    for (const { p, size } of balls) {
      box.expandByPoint(p.position);
      const far = Math.hypot(p.position.x - center.x, p.position.z - center.z);
      assert.ok(far < site.reach + 0.6, `${site.kind}: a piece ${far} m from the middle`);
      if (!site.isOnWater) assert.ok(p.position.y > center.y - 0.3, site.kind);
      assert.ok(balls.some((o) => o.p !== p && o.p.position.distanceTo(p.position) < size + o.size), `${site.kind}: something hangs in the air`);
    }
    assert.ok(Math.abs(box.max.y - center.y - site.height) < 1.5, `${site.kind} is ${box.max.y - center.y} m high`);
  }
});

test('every building falls when its lowest row is taken away', () => {
  for (const site of buildings) {
    const building = site.create();
    const lowest = building.pieces.filter((p) => p.layer === 0);
    assert.ok(lowest.length > 0, site.kind);
    for (const p of lowest) p.state = 'loose';
    collapse(building);
    assert.ok(building.pieces.every((p) => p.state !== 'solid'), site.kind);
  }
});

test('every building stands by itself for 10 s, and none of it moves', () => {
  const structures = buildings.map((site) => site.create());
  const physics = createPhysics(structures);
  for (let t = 0; t < 10; t += 1 / 60) physics.update(1 / 60);
  for (const { site, pieces } of structures) assert.ok(pieces.every((p) => p.state === 'solid' && p.position.equals(p.home.position)), site.kind);
});

test('nothing stands inside a building or another thing', () => {
  const things = sites.filter((s) => !s.isBuilding).map((site) => ({ site, ...site.create() }));
  for (const [i, { site, pieces }] of things.entries()) {
    for (const p of pieces) {
      const here = { x: p.position.x, z: p.position.z, turn: 0, width: 0.1, depth: 0.1 };
      for (const b of buildings) assert.ok(!overlap(here, b), `${site.kind} in the ${b.kind} of ${b.village}`);
      for (const other of things.slice(i + 1)) {
        if (Math.hypot(other.site.x - site.x, other.site.z - site.z) > other.site.reach + site.reach) continue;
        assert.ok(other.pieces.every((o) => o.position.distanceTo(p.position) > 0.12), `${site.kind} and ${other.site.kind} at ${site.x}, ${site.z}`);
      }
    }
  }
});

function burn(site, seconds) {
  const structure = site.create();
  ignite(structure.pieces.find((p) => p.burns));
  let time = 0;
  while (time < seconds && structure.pieces.some((p) => p.burning > 0)) { updateStructures([structure], 0.05); time += 0.05; }
  return { time, pieces: structure.pieces };
}

test('a wooden building burns down completely from one spark', () => {
  for (const site of buildings.filter((s) => s.burnsDown)) {
    const { pieces } = burn(site, 90);
    const wood = pieces.filter((p) => p.burns);
    const burnt = wood.filter((p) => p.charred && p.state !== 'solid').length / wood.length;
    assert.ok(burnt > 0.9, `${site.kind}: ${burnt} burnt`);
  }
});

test('stone only gets black, and hay burns faster than wood and is gone', () => {
  for (const site of sites) {
    const { pieces } = site.create();
    pieces.forEach(ignite);
    for (const p of pieces) assert.equal(p.burning > 0, p.burns);
  }
  const hay = burn(sites.find((s) => s.kind === 'haystack'), 60);
  const shed = burn(sites.find((s) => s.kind === 'shed'), 60);
  assert.ok(hay.time < shed.time / 2, `${hay.time} s and ${shed.time} s`);
  assert.ok(hay.pieces.every((p) => p.scale.x < 0.01));
});

test('with its legs cut, a house in the lake tips over, and its wood floats', () => {
  for (const site of buildings.filter((s) => s.kind === 'stiltHouse').slice(0, 2)) {
    const house = site.create();
    const physics = createPhysics([house]);
    const eyes = new THREE.Vector3(site.x + 14, site.y + 1.4, site.z);
    const end = (side) => new THREE.Vector3(site.x, site.y + 0.35, site.z + side * 5);
    physics.update(1 / 60);
    assert.ok(cut([house], eyes, end(-1), end(1)).length >= 3, 'the line goes through its legs');
    let leaned = 0;
    for (let t = 0; t < 14; t += 1 / 60) {
      physics.update(1 / 60);
      const wall = house.pieces.find((p) => p.layer === 3);
      if (wall.state === 'joined') leaned = Math.max(leaned, wall.rotation.angleTo(wall.home.rotation));
    }
    assert.ok(leaned > 0.25, `it leaned ${leaned}`);
    const water = waterHeight(VILLAGES.lake.shore);
    const wood = house.pieces.filter((p) => p.layer > 2 && pondAt(p.position.x, p.position.z));
    assert.ok(wood.length > 60, `${wood.length} pieces in the lake`);
    const floating = wood.filter((p) => p.position.y > water - 0.6).length / wood.length;
    assert.ok(floating > 0.9, `${floating} float`);
  }
});

test('a boat rocks, asleep and awake alike, lies still once it is broken, and rocks again when healed', () => {
  const site = villageSites().find((s) => s.kind === 'boat');
  const boat = site.create();
  updateMotion([site], 1);
  const now = motionOf(site).clone();
  const asleep = boat.pieces.map((p) => p.home.position.clone().applyMatrix4(now));
  assert.ok(boat.pieces.some((p, i) => asleep[i].distanceTo(p.position) > 0.03), 'it moves');
  Object.assign(site, { structure: boat, isAwake: true });
  updateMotion([site], 0);
  assert.ok(boat.pieces.every((p, i) => asleep[i].distanceTo(p.position) < 1e-6), 'it does not jump when it wakes');
  explode([boat], boat.center, 0.8, 5, false);
  const whole = boat.pieces.find((p) => p.state === 'solid');
  const before = whole?.position.clone();
  updateMotion([site], 1);
  if (whole) assert.ok(whole.position.equals(before));
  rebuild(boat);
  for (let t = 0; t < 4; t += 0.05) updateStructures([boat], 0.05);
  updateMotion([site], 1);
  assert.ok(boat.pieces.some((p) => !p.position.equals(p.home.position)));
});

test('she can walk from the shore to the end of the long jetty', () => {
  const structures = villageSites().filter((s) => s.kind === 'jetty').map((s) => s.create());
  const physics = createPhysics(structures);
  const { x, z } = VILLAGES.lake;
  const walker = physics.addWalker(new THREE.Vector3(x - 7, groundHeight(x - 7, z + 2.8), z + 2.8));
  for (let t = 0; t < 6; t += 1 / 60) {
    physics.update(1 / 60);
    if (walker.feet.x > x - 31) walker.move(-6 / 60, 0, 1 / 60);
  }
  assert.ok(walker.feet.x < x - 30, `she came to ${walker.feet.x - x}`);
  assert.ok(walker.feet.y > waterHeight(VILLAGES.lake.shore) + 0.6, 'she is on the planks');
});

test('the lookout stands high, and falls over whole when its legs are cut', () => {
  const site = buildings.find((s) => s.kind === 'lookout');
  const lookout = site.create();
  const top = lookout.pieces.reduce((a, b) => (a.position.y > b.position.y ? a : b));
  assert.ok(top.position.y - site.y > 11, `${top.position.y - site.y} m`);
  const physics = createPhysics([lookout]);
  const eyes = new THREE.Vector3(site.x, site.y + 1.5, site.z + 9);
  physics.update(1 / 60);
  assert.ok(cut([lookout], eyes, new THREE.Vector3(site.x - 5, site.y + 1.5, site.z), new THREE.Vector3(site.x + 5, site.y + 1.5, site.z)).length > 3);
  let leaned = 0;
  for (let t = 0; t < 12; t += 1 / 60) {
    physics.update(1 / 60);
    if (top.state === 'joined') leaned = Math.max(leaned, top.rotation.angleTo(top.home.rotation));
  }
  assert.ok(leaned > 0.6, `it leaned ${leaned}`);
  assert.ok(top.position.y < site.y + 4, `its top is ${top.position.y - site.y} m high`);
});

test('the sails of the windmill turn slowly, never touch the ground, and stop when it is broken', () => {
  const site = villageSites().find((s) => s.kind === 'windmill');
  const mill = site.create();
  Object.assign(site, { structure: mill, isAwake: true });
  const sails = mill.pieces.filter((p) => p.moves);
  const tip = sails.reduce((a, b) => (a.position.y > b.position.y ? a : b));
  let lowest = Infinity;
  for (let t = 0; t < 13; t += 1 / 60) {
    const before = tip.position.clone();
    updateMotion([site], 1 / 60);
    const speed = tip.position.distanceTo(before) * 60;
    assert.ok(speed > 1 && speed < 5, `${speed} m/s`);
    lowest = Math.min(lowest, tip.position.y - site.y);
  }
  assert.ok(lowest > 2 && lowest < 4, `${lowest} m`);
  explode([mill], mill.center, 3, 8, false);
  const now = sails.map((p) => p.position.clone());
  updateMotion([site], 1);
  assert.ok(sails.every((p, i) => p.position.equals(now[i])));
});

test('smoke comes out of a chimney, asleep or awake, until it is broken', () => {
  const site = villageSites().find((s) => s.kind === 'stoneHouse' && s.smokes);
  const puffs = [];
  const smoke = createChimneySmoke([site], { add: (place) => puffs.push(place.clone()) });
  const watch = (seconds, at = site) => { puffs.length = 0; for (let t = 0; t < seconds; t += 0.05) smoke.update(0.05, at); return puffs.length; };
  assert.ok(watch(3) > 5);
  const house = site.create();
  const top = house.pieces.find((p) => p.isChimneyTop);
  assert.ok(puffs.every((p) => p.distanceTo(top.position) < 0.5));
  assert.equal(watch(3, { x: 900, z: 0 }), 0, 'nobody is near enough to see it');
  Object.assign(site, { structure: house, isAwake: true });
  assert.ok(watch(3) > 5);
  explode([house], top.position, 1.5, 5, false);
  assert.equal(watch(3), 0);
  for (const s of villageSites().filter((v) => v.smokes)) assert.ok(s.create().pieces.some((p) => p.isChimneyTop), s.kind);
});

test('five places with 28 buildings of at least 12 kinds', () => {
  const count = Object.keys(VILLAGES).map((name) => buildings.filter((s) => s.village === name).length);
  assert.deepEqual(count, [7, 6, 5, 5, 5]);
  assert.ok(new Set(buildings.map((s) => s.kind)).size >= 12);
});

test('the first picture draws every village; later only what is asleep and near enough', () => {
  const sites = villageSites();
  const scene = new THREE.Scene();
  const paint = () => new THREE.MeshBasicMaterial();
  const view = createVillageView(scene, sites, { solid: paint(), leaves: paint(), fir: paint(), pane: paint() });
  // Each building and thing has its own places in the shared meshes, one for each of its materials
  const all = () => scene.children.reduce((sum, mesh) => sum + mesh.instanceCount, 0);
  const shown = () => scene.children.reduce((sum, mesh) => sum + Array.from({ length: mesh.instanceCount }, (_, i) => mesh.getVisibleAt(i)).filter(Boolean).length, 0);
  view.draw({ position: new THREE.Vector3(0, 0, 0) });
  assert.equal(shown(), all());
  assert.ok(scene.children.length <= 8, `${scene.children.length} meshes`); // drawn together
  view.draw({ position: new THREE.Vector3(0, 0, 0) });
  const asleep = shown();
  assert.ok(asleep >= 28 && asleep < all(), `${asleep} of ${all()}`);
  sites.find((s) => s.kind === 'cabin').isAwake = true;
  view.draw({ position: new THREE.Vector3(0, 0, 0) });
  assert.equal(shown(), asleep - 2); // its walls and its windows
});

test('everything in a village can be cut and blasted, and healed again', () => {
  const kinds = new Map(sites.map((site) => [site.kind, site]));
  for (const [kind, site] of kinds) {
    const middle = new THREE.Vector3(site.x, site.y + Math.min(0.5, site.height / 2), site.z);
    const eyes = middle.clone().add(new THREE.Vector3(0, 0.6, site.reach + 6));
    const side = (way) => middle.clone().add(new THREE.Vector3(way * (site.reach + 1), 0, 0));
    for (const magic of [(s) => cut([s], eyes, side(-1), side(1)), (s) => explode([s], middle, 4, 9, false)]) {
      const structure = site.create();
      magic(structure);
      assert.ok(structure.pieces.some((p) => p.state !== 'solid'), `${kind} is not hurt`);
      rebuild(structure);
      for (let t = 0; t < 8; t += 0.05) updateStructures([structure], 0.05);
      assert.ok(structure.pieces.every((p) => p.state === 'solid' && p.position.distanceTo(p.home.position) < 1e-6), `${kind} is not healed`);
    }
  }
});
