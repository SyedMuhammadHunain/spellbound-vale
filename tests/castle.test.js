import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { castleSites, createCastle, isInCastle } from '../src/castle.js';
import { banner, SIGIL } from '../src/castle-shapes.js';
import { GATE, HALL } from '../src/dark-places.js';
import { explode, rebuild, updateStructures } from '../src/debris.js';
import { CASTLE, ditchAt, groundHeight } from '../src/ground.js';
import { createPhysics } from '../src/physics.js';
import { createSleepers } from '../src/sleepers.js';

const LEVEL = groundHeight(CASTLE.x, CASTLE.z);

function setup({ isAllAwake = false } = {}) {
  const structures = [];
  const sites = castleSites();
  const sleepers = createSleepers(structures, sites);
  const castle = createCastle(sites, { sleepers });
  if (isAllAwake) sites.forEach((site) => sleepers.wake({ site }));
  const play = (seconds, step = 0.05) => {
    for (let t = 0; t < seconds - 1e-9; t += step) { updateStructures(structures, step); castle.update(step); }
  };
  return { structures, sites, sleepers, castle, play };
}

// Walks towards one place after the other, as far as walls let her. Returns where she came to.
function walk(walker, physics, way) {
  for (const [x, z] of way) {
    let [best, stuck] = [Infinity, 0];
    for (let i = 0; i < 1500 && stuck < 60; i++) {
      const [dx, dz] = [x - walker.feet.x, z - walker.feet.z];
      const far = Math.hypot(dx, dz);
      if (far < 0.3) break;
      stuck = far < best - 0.05 ? 0 : stuck + 1;
      best = Math.min(best, far);
      walker.move((dx / far) * 0.1, (dz / far) * 0.1, 1 / 60);
      physics.update(1 / 60);
    }
  }
  return walker.feet;
}

test('every part of the castle is small enough to be found, and lies where the castle is', () => {
  const sites = castleSites();
  let count = 0;
  for (const site of sites) {
    const { pieces } = site.create();
    count += pieces.length;
    assert.ok(site.reach <= 8, `${site.part}: reach ${site.reach}`);
    for (const { home } of pieces) {
      assert.ok(Math.hypot(home.position.x - site.x, home.position.z - site.z) < site.reach + 1.5, `${site.part}: a piece ${Math.hypot(home.position.x - site.x, home.position.z - site.z).toFixed(1)} m from the middle`);
      assert.ok(Math.hypot(home.position.x - CASTLE.x, home.position.z - CASTLE.z) < CASTLE.r + CASTLE.edge, site.part);
    }
  }
  assert.ok(count > 1500 && count < 4500, `${count} pieces`);
});

test('there is a deep ditch before the gate, with a way out at both ends', () => {
  assert.ok(LEVEL - groundHeight(GATE.x + 10, GATE.z + 5) > 3.8);
  assert.ok(Math.abs(groundHeight(GATE.x + 10, GATE.z) - LEVEL) < 0.1, 'the wall stands on level ground');
  for (const way of [-1, 1]) {
    for (let x = 14; x < 34; x += 1) {
      const rise = Math.abs(groundHeight(GATE.x + way * (x + 1), GATE.z + 5) - groundHeight(GATE.x + way * x, GATE.z + 5));
      assert.ok(rise < 0.8, `too steep at ${way * x}: ${rise}`);
    }
    assert.equal(ditchAt(GATE.x + way * 30, GATE.z + 5), 0);
  }
});

test('she can climb out of the ditch on foot', () => {
  const physics = createPhysics([]);
  const walker = physics.addWalker(new THREE.Vector3(GATE.x + 10, groundHeight(GATE.x + 10, GATE.z + 5), GATE.z + 5));
  const feet = walk(walker, physics, [[GATE.x + 32, GATE.z + 5]]);
  assert.ok(feet.y > LEVEL - 0.8, `still ${(LEVEL - feet.y).toFixed(1)} m down`);
});

test('while the gate is closed nobody gets in on foot', () => {
  const { structures, sites, castle } = setup({ isAllAwake: true });
  assert.equal(castle.gate.isOpen, false);
  const physics = createPhysics(structures);
  const walker = physics.addWalker(new THREE.Vector3(GATE.x, LEVEL, GATE.z + 16));
  walk(walker, physics, [[GATE.x, GATE.z - 12]]);
  assert.ok(walker.feet.z > GATE.z, `through the gate, at ${walker.feet.z - GATE.z}`);
  // From all around the wall, towards the yard and the hall
  const comes = (fromX, fromZ, toX, toZ) => {
    const own = physics.addWalker(new THREE.Vector3(fromX, groundHeight(fromX, fromZ), fromZ));
    const feet = walk(own, physics, [[toX, toZ]]).clone();
    own.isThere = false;
    return feet;
  };
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const feet = comes(CASTLE.x + Math.sin(angle) * 44, CASTLE.z + Math.cos(angle) * 44, CASTLE.x, CASTLE.z);
    assert.ok(!isInCastle(feet.x, feet.z), `inside from ${i * 15} degrees, at ${(feet.x - CASTLE.x).toFixed(1)}, ${(feet.z - CASTLE.z).toFixed(1)}`);
  }
  // And straight through each gap, at several places of it
  const gaps = sites.filter((s) => s.part === 'thorns');
  assert.ok(gaps.length >= 3);
  const through = (gap, aside) => {
    const [ox, oz] = [Math.sin(gap.turn), Math.cos(gap.turn)];
    const [x, z] = [gap.x + oz * aside, gap.z - ox * aside];
    return comes(x + ox * 5, z + oz * 5, x - ox * 5, z - oz * 5);
  };
  for (const gap of gaps) for (const aside of [-1.6, -0.8, 0, 0.8, 1.6]) {
    const feet = through(gap, aside);
    assert.ok(!isInCastle(feet.x, feet.z), `through the thorns at ${(gap.x - CASTLE.x).toFixed(1)}, ${(gap.z - CASTLE.z).toFixed(1)}, ${aside}`);
  }
  // Open, the same gaps let her in: they are real gaps.
  castle.gate.open(true);
  physics.update(1 / 60);
  for (const gap of gaps) assert.ok([-0.8, 0, 0.8].some((aside) => { const f = through(gap, aside); return isInCastle(f.x, f.z); }), `no way through the gap at ${(gap.x - CASTLE.x).toFixed(1)}, ${(gap.z - CASTLE.z).toFixed(1)}`);
});

test('a closed gate and the outer wall cannot be broken', () => {
  const { structures, castle, play } = setup({ isAllAwake: true });
  for (const [x, z] of [[0, 0], [15, 0], [28, -30]]) explode(structures, new THREE.Vector3(GATE.x + x, LEVEL + 2, GATE.z + z), 5, 12, true);
  play(1);
  assert.equal(castle.gate.isOpen, false);
  for (const s of structures) if (s.site.isWarded) assert.ok(s.pieces.every((p) => p.state === 'solid' && !p.charred && !(p.burning > 0)), s.site.part);
});

test('the gate swings open in two seconds, and she walks over the broken bridge to the throne', () => {
  const { structures, castle, play } = setup({ isAllAwake: true });
  const physics = createPhysics(structures);
  castle.gate.open();
  assert.equal(castle.gate.isOpen, true);
  for (let i = 0; i < 150; i++) { castle.update(1 / 60); physics.update(1 / 60); }
  const walker = physics.addWalker(new THREE.Vector3(GATE.x, LEVEL, GATE.z + 16));
  const feet = walk(walker, physics, [[GATE.x, GATE.z + 9], [GATE.x - 1.2, GATE.z + 6], [GATE.x - 1.2, GATE.z + 2], [GATE.x, GATE.z - 3], [GATE.x, HALL.doors.z + 4], [GATE.x, HALL.throne.z + 6]]);
  assert.ok(Math.hypot(feet.x - HALL.x, feet.z - HALL.throne.z - 6) < 1, `came to ${(feet.x - HALL.x).toFixed(1)}, ${feet.z.toFixed(1)}`);
  play(1);
});

test('a gate that is opened at once stands open in a castle that sleeps', () => {
  const { sites, castle, sleepers, structures } = setup();
  castle.gate.open(true);
  for (const site of sites.filter((s) => s.part === 'thorns')) assert.equal(site.create().pieces.length, 0);
  const gate = sites.find((s) => s.part === 'gate');
  sleepers.wake({ site: gate });
  assert.ok(structures[0].pieces.every((p) => Math.abs(p.position.x - GATE.x) > 2 && p.position.z < GATE.z + 0.5 && !p.isFixed), 'the wings stand along the way');
});

test('the throne hall is wide and high, with pillars to hide behind and two rows of torches', () => {
  const { castle } = setup();
  const { pillars, torches } = castle.hall;
  assert.ok(pillars.length >= 6 && pillars.length <= 8);
  for (const { x, z, r, high } of pillars) {
    assert.ok(Math.abs(x - HALL.x) < HALL.wide / 2 - 2 && Math.abs(z - HALL.z) < HALL.long / 2 && r >= 0.6 && high >= 11);
  }
  assert.equal(new Set(torches.map((t) => Math.sign(t.position.x - HALL.x))).size, 2);
  assert.ok(torches.length >= 8);
  torches[0].setColor('#ff0000');
  torches[0].light(0.5);
});

test('everything of the castle breaks and heals', () => {
  const { sites, castle } = setup();
  castle.gate.open(true);
  for (const site of sites.filter((s) => s.part !== 'thorns')) {
    const [whole, broken] = [site.create(), site.create()];
    const at = broken.pieces[Math.floor(broken.pieces.length / 2)].position;
    explode([broken], at.clone().add(new THREE.Vector3(0.3, 0.2, 0.3)), 5, 10, false);
    assert.ok(broken.pieces.some((p) => p.state !== 'solid'), site.part);
    rebuild(broken);
    for (let t = 0; t < 5; t += 0.05) updateStructures([broken], 0.05);
    broken.pieces.forEach((p, i) => {
      assert.equal(p.state, 'solid');
      assert.ok(p.position.distanceTo(whole.pieces[i].position) < 1e-6, site.part);
    });
  }
});

test('the whole roof flies off outwards, and mend brings the hall back within two seconds', () => {
  const { structures, castle, play } = setup();
  castle.gate.open(true);
  const throne = new THREE.Vector3(HALL.throne.x, LEVEL + 2, HALL.throne.z);
  castle.hall.openRoof(throne);
  const roof = structures.filter((s) => s.site.isRoof).flatMap((s) => s.pieces);
  assert.ok(roof.length > 60 && roof.length < 200, `${roof.length} pieces in the roof`);
  const middle = new THREE.Vector3(HALL.x, LEVEL, HALL.z);
  const before = roof.map((p) => p.position.clone());
  const physics = createPhysics(structures);
  for (let i = 0; i < 90; i++) { updateStructures(structures, 1 / 60); physics.update(1 / 60); }
  assert.ok(roof.every((p) => p.state !== 'solid'));
  const flat = (p) => Math.hypot(p.x - middle.x, p.z - middle.z);
  const out = roof.filter((p, i) => flat(p.position) > flat(before[i]) + 4).length;
  assert.ok(out > roof.length * 0.8, `${out} of ${roof.length} flew outwards`);
  for (let k = 0; k < 220; k++) { updateStructures(structures, 1 / 60); castle.update(1 / 60); physics.update(1 / 60); }
  assert.ok(roof.every((p) => p.state === 'gone'), 'what has flown off is gone soon, so that no heap slows the fight');
  castle.hall.mend();
  play(2.2);
  for (const p of roof) assert.ok(p.state === 'solid' && p.position.distanceTo(p.home.position) < 1e-6);
});

test('a roof does not hang in the air when the wall below it is gone', () => {
  const { structures, sites, sleepers, play } = setup();
  sites.filter((s) => s.isRoof || s.part === 'hallSide').forEach((site) => sleepers.wake({ site }));
  const wall = structures.find((s) => s.site.part === 'hallSide');
  explode([wall], wall.center.clone().setY(LEVEL + 3), 12, 8, false);
  play(1.5);
  assert.ok(structures.some((s) => s.site.isRoof && s.pieces.some((p) => p.state !== 'solid')));
});

test('the banners bear two horns, a crown and a diamond, the same left and right', () => {
  const marks = [];
  banner({ add: (shape, [x, y], [wide, high], color, { turn = [0, 0, 0] } = {}) => { if (color === SIGIL) marks.push({ x, y, wide, high, turn: turn[2] }); } }, [3, 10, 0], 0);
  assert.ok(marks.length >= 12, `${marks.length} marks`);
  const same = (a, b) => Math.abs(a - b) < 1e-6;
  for (const m of marks) {
    const twin = marks.some((o) => same(o.x - 3, 3 - m.x) && same(o.y, m.y) && same(o.turn, -m.turn) && same(o.wide, m.wide) && same(o.high, m.high));
    assert.ok(twin || (same(m.x, 3) && (same(Math.sin(2 * m.turn), 0) || (m.wide === m.high && same(Math.cos(2 * m.turn), 0)))), `no mirror image for the mark at ${(m.x - 3).toFixed(2)}, ${m.y.toFixed(2)}`);
  }
});

test('the roof that flies off wakes nothing and knocks nothing down', () => {
  const { structures, sites, sleepers, castle } = setup();
  castle.gate.open(true);
  sites.filter((s) => s.part === 'hallSide' || s.part === 'hallBack' || s.part === 'tower').forEach((site) => sleepers.wake({ site }));
  castle.hall.openRoof(new THREE.Vector3(HALL.x, LEVEL + 2, HALL.z));
  const woken = sleepers.awake;
  const physics = createPhysics(structures, { wakeNear: sleepers.wakeNear });
  for (let i = 0; i < 180; i++) { updateStructures(structures, 1 / 60); castle.update(1 / 60); physics.update(1 / 60); }
  assert.equal(sleepers.awake, woken);
  const hurt = structures.filter((s) => !s.site.isRoof && s.pieces.some((p) => p.state !== 'solid')).map((s) => s.site.part);
  assert.deepEqual(hurt, []);
});

// What the castle is now: for every part its pieces, where they are and whether magic can touch them.
function picture({ sites }) {
  const at = (v) => v.toArray().map((n) => Math.round(n * 1000) / 1000).join();
  return sites.map((site) => {
    const { pieces } = site.structure ?? site.create();
    return [site.part, Boolean(site.isWarded), Boolean(site.isHidden), pieces.map((p) => [p.state, Boolean(p.isFixed), at(p.position), at(p.scale), at(p.home.position), at(p.home.scale)].join(' '))];
  });
}

test('close shuts and wards the gate at once, grows the thorns and makes the outer parts whole', () => {
  for (const isAllAwake of [true, false]) {
    const world = setup({ isAllAwake });
    const { sites, sleepers, structures, castle, play } = world;
    const fresh = picture(world);
    castle.gate.open();
    play(1); // half open, the thorns half gone
    castle.gate.close();
    assert.equal(castle.gate.isOpen, false);
    assert.deepEqual(picture(world), fresh, `half open, awake ${isAllAwake}`);
    castle.gate.open();
    play(3);
    const open = picture(world);
    for (const site of sites.filter((s) => ['wall', 'gate', 'thorns'].includes(s.part))) sleepers.wake({ site });
    for (const s of structures) if (['wall', 'gate'].includes(s.site.part)) explode([s], s.center.clone().setY(LEVEL + 2), 6, 8, false);
    play(0.5);
    castle.gate.close();
    for (const s of structures) if (s.site.isOuter) assert.ok(s.pieces.every((p) => p.state === 'solid' && p.isFixed), `${s.site.part} is whole and warded`);
    if (isAllAwake) assert.deepEqual(picture(world), fresh, 'all broken, then closed');
    const thorn = sites.find((s) => s.part === 'thorns');
    assert.ok(!thorn.isHidden && thorn.structure.pieces.length > 10 && thorn.structure.pieces.every((p) => p.scale.x > 0.05));
    castle.gate.open();
    play(3);
    if (isAllAwake) assert.deepEqual(picture(world), open, 'open again is as open');
    assert.ok(castle.gate.isOpen && thorn.isHidden);
  }
});

test('opened at once, closed and opened again is the same as opened', () => {
  const world = setup();
  world.castle.gate.open(true);
  const open = picture(world);
  world.castle.gate.close();
  world.castle.gate.open(true);
  assert.deepEqual(picture(world), open);
});
