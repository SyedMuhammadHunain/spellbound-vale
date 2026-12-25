// The groups beside the way through the dark forest: when they wake, sleep and stay quiet. Only the rules.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createCombat } from '../src/combat.js';
import { createDarkGroups, treesNear } from '../src/dark-groups.js';
import { GROUPS, QUIET } from '../src/dark-places.js';
import { magicWorld } from './magic-world.js';
import { forestSites } from '../src/forest.js';
import { groundHeight } from '../src/ground.js';

const at = ({ x, z }, up = 0) => new THREE.Vector3(x, groundHeight(x, z) + up, z);

// combat as much as the groups need of it
function setup() {
  const fights = [];
  const combat = { fight: { isOn: false }, foes: { isEmpty: true }, meet(fight) {
    if (combat.fight.isOn) return false;
    combat.fight.isOn = true;
    fights.push(fight);
    return true;
  } };
  const player = { feet: at(QUIET[0]) };
  let isTalking = false;
  const scene = new THREE.Scene();
  const groups = createDarkGroups({ scene, combat, player, sites: [], isTalking: () => isTalking });
  const run = (seconds) => { for (let t = 0; t < seconds; t += 0.1) groups.update(0.1); };
  const go = (place, up = 0, seconds = 0.3) => { player.feet.copy(at(place, up)); run(seconds); };
  return {
    combat, player, groups, fights, scene, run, go,
    talk(value) { isTalking = value; },
    win() { combat.fight.isOn = false; fights.at(-1).onWon(); run(0.2); },
    flee() { combat.fight.isOn = false; run(0.2); },
  };
}
const [wolves, ghosts, knight] = GROUPS;
const beside = (group, far) => ({ x: group.x, z: group.z + far });

test('nothing wakes far away, and each group wakes when she comes near', () => {
  for (const group of GROUPS) {
    const g = setup();
    g.go(beside(group, group.wakes + 2), 0, 2);
    assert.equal(g.fights.length, 0);
    g.go(beside(group, group.wakes - 1));
    assert.equal(g.fights.length, 1);
    const [{ place, kinds, from }] = g.fights;
    assert.deepEqual(kinds.map(({ kind }) => kind), group.kinds);
    assert.deepEqual([place.middle.x, place.middle.z, place.radius], [group.x, group.z, group.r]);
    assert.ok(place.endsAt > place.radius && place.endsAbove > 12 && Array.isArray(place.stones));
    assert.ok(from.isVector3);
  }
});

test('not while she flies high, talks, or another fight is on', () => {
  const g = setup();
  g.go(wolves, 14, 2);
  g.talk(true);
  g.go(wolves, 0, 2);
  g.talk(false);
  g.combat.fight.isOn = true;
  g.run(2);
  assert.equal(g.fights.length, 0);
  g.combat.fight.isOn = false;
  g.run(0.2);
  assert.equal(g.fights.length, 1);
});

test('she stands up again at the quiet place that she has reached last', () => {
  const g = setup();
  g.go(wolves);
  assert.equal(g.fights[0].from.x, QUIET[0].x);
  g.flee();
  g.go(QUIET[1]);
  g.go(knight);
  assert.equal(g.fights[1].from.x, QUIET[1].x);
  g.flee();
  g.go(QUIET[2]);
  g.go(ghosts);
  assert.equal(g.fights[2].from.x, QUIET[2].x);
  assert.ok(Math.abs(g.fights[2].from.y - groundHeight(QUIET[2].x, QUIET[2].z)) < 0.01);
});

test('one that she ran from wakes again, but only when she has been away', () => {
  const g = setup();
  g.go(wolves);
  g.flee();
  g.run(3);
  assert.equal(g.fights.length, 1, 'not while she still stands there');
  g.go(QUIET[1]);
  g.go(wolves);
  assert.equal(g.fights.length, 2);
});

test('a beaten one is quiet, and comes back after 3 minutes further than 150 m away', () => {
  const g = setup();
  g.go(wolves);
  g.win();
  g.go(QUIET[1]);
  g.go(wolves, 0, 2);
  assert.equal(g.fights.length, 1);
  g.go({ x: 0, z: 0 }, 0, 100);
  g.go(QUIET[1], 0, 200); // back in between: the three minutes begin again
  g.go({ x: 0, z: 0 }, 0, 120);
  g.go(wolves);
  assert.equal(g.fights.length, 1);
  g.win();
  g.go({ x: 0, z: 0 }, 0, 182);
  g.go(wolves);
  assert.equal(g.fights.length, 2);
});

test('asleep they are seen, awake or beaten they are not; far away nothing of them is drawn', () => {
  const g = setup();
  g.go(beside(wolves, 25));
  const seen = () => g.groups.looks.map((look) => look.visible);
  assert.equal(g.groups.looks.length, GROUPS.length);
  assert.ok(seen()[0]);
  g.go({ x: 0, z: 0 });
  assert.deepEqual(seen(), [false, false, false]);
  g.go(wolves);
  assert.ok(!seen()[0]);
  g.win();
  g.go(beside(wolves, 25));
  assert.ok(!seen()[0]);
});

test('the trees near a group are what its creatures go round', () => {
  const sites = forestSites();
  assert.ok(GROUPS.some((group) => treesNear(sites, group).length > 0), 'the forest is there');
  for (const group of GROUPS) {
    const stones = treesNear(sites, group); // may be none, where the glade is wide
    for (const { x, z, r, high } of stones) assert.ok(Math.hypot(x - group.x, z - group.z) < group.r + 3 && r > 0 && r < 3 && high > 0);
  }
});

// ---- With the real fight and spells ----
const element = () => ({ style: {}, classList: { toggle() {} }, animate() {}, setAttribute() {}, querySelector: element, querySelectorAll: () => [element()],
  set innerHTML(text) { this.children = Array.from({ length: text.split('<i>').length - 1 }, element); } });

function real(group, far) {
  const AT = [group.x, group.z + far];
  const w = magicWorld({ at: AT });
  w.effects.strokes = { add() {} };
  const player = { feet: at({ x: AT[0], z: AT[1] }), velocity: new THREE.Vector3() };
  const scene = new THREE.Scene();
  const combat = createCombat({ scene, camera: w.camera, world: w.world, effects: w.effects, player, forget: (own) => w.physics.forget(own), say() {}, elements: { life: element(), dangers: element(), hurt: element() } });
  const sites = forestSites();
  const groups = createDarkGroups({ scene, combat, player, sites, structures: w.structures });
  const run = (seconds) => w.run(seconds, () => { combat.update(1 / 60, 1 / 60); groups.update(1 / 60); });
  run(0.3);
  return { ...w, combat, groups, player, run };
}

test('creatures rise exactly where they slept, and look the same way', () => {
  for (const group of GROUPS) {
    const g = real(group, group.wakes + 1);
    const slept = g.groups.sleepers[GROUPS.indexOf(group)];
    assert.equal(slept.length, group.kinds.length);
    g.player.feet.copy(at(group, 0)).z += group.wakes - 0.5;
    g.run(0.02);
    assert.ok(g.combat.fight.isOn);
    g.combat.pack.creatures.forEach((c, i) => {
      assert.equal(c.kind, slept[i].kind);
      assert.ok(Math.hypot(c.at.x - slept[i].x, c.at.z - slept[i].z) < 0.05, `${c.kind}: ${c.at.x}, ${c.at.z}`);
      assert.ok(Math.abs(Math.sin((c.facing - slept[i].facing) / 2)) < 0.1, c.kind); // it begins to turn to her at once
    });
  }
});

test('a sleeper does not stand in a tree', () => {
  const sites = forestSites();
  const g = real(GROUPS[0], 20);
  GROUPS.forEach((group, i) => {
    for (const own of g.groups.sleepers[i]) for (const t of treesNear(sites, group)) assert.ok(Math.hypot(own.x - t.x, own.z - t.z) > t.r + 0.5);
  });
});

test('a spell that hits a sleeping group wakes it', () => {
  for (const spell of ['fireball', 'lightning', 'heal', 'ice', 'storm', 'hole', 'ball', 'slash', 'telekinesis']) {
    const group = GROUPS[2];
    const g = real(group, group.wakes + 3);
    const [own] = g.groups.sleepers[2];
    assert.ok(!g.combat.fight.isOn);
    g.camera.lookAt(own.x, groundHeight(own.x, own.z) + 0.8, own.z);
    g.camera.updateMatrixWorld();
    if (spell === 'slash') {
      const to = (x) => new THREE.Vector3(x, 0, 0.5).unproject(g.camera);
      g.spells.slash(to(-0.5), to(0.5));
    } else g.spells.cast(spell);
    for (let i = 0; i < 40 && !g.combat.fight.isOn; i++) g.run(0.1);
    assert.ok(g.combat.fight.isOn, spell);
    assert.deepEqual(g.combat.pack.creatures.map((c) => c.kind), group.kinds, spell);
  }
});

test('what is asleep is no wall, and is gone from the spells once it has woken', () => {
  const g = real(GROUPS[0], 20);
  const sleeping = () => g.structures.filter((s) => s.kind === 'sleeper').length;
  const here = () => g.structures.filter((s) => s.kind === 'sleeper' && Math.hypot(s.center.x - GROUPS[0].x, s.center.z - GROUPS[0].z) < 6).length;
  assert.equal(here(), 1);
  assert.ok(sleeping() >= 1);
  assert.ok(g.structures.filter((s) => s.kind === 'sleeper').every((s) => s.pieces.every((p) => !p.body || p.body.kind === 'none')));
  g.player.feet.copy(at(GROUPS[0], 0));
  g.run(0.1);
  assert.equal(here(), 0);
});
