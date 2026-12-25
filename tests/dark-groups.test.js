// The groups beside the way through the dark forest: when they wake, sleep and stay quiet. Only the rules.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createDarkGroups, treesNear } from '../src/dark-groups.js';
import { GROUPS, QUIET } from '../src/dark-places.js';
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
    assert.deepEqual(kinds, group.kinds);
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
  for (const group of GROUPS) {
    const stones = treesNear(sites, group);
    assert.ok(stones.length > 0, 'the forest is there');
    for (const { x, z, r, high } of stones) assert.ok(Math.hypot(x - group.x, z - group.z) < group.r + 3 && r > 0 && r < 3 && high > 0);
  }
});
