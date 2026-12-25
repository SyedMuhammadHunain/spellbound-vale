// His body and his rules together in a world: spells through the 16 parts, what breaks off, the boulder, the hill that
// stands up. Only the picture and the screen are stand-ins.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createFight } from '../src/fight.js';
import { SPELLS } from '../src/gestures.js';

const element = () => ({ id: '', innerHTML: '', textContent: '', style: {}, classList: { toggle() {} }, append() {}, remove() {}, querySelector: () => element() });
globalThis.document = { createElement: element, head: element(), body: element() };
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
const { createStoneGiantBoss } = await import('../src/stone-giant-boss.js');
const { build } = await import('../src/stone-giant-region.js');
const { hitFoes } = await import('../src/foes.js');

function makeKit() {
  const nothing = () => {};
  const effects = { puff: nothing, burst: nothing, light: nothing, sparks: nothing, flame: nothing };
  const fight = createFight();
  let foe = null;
  const player = { feet: new THREE.Vector3(-30, 0, 340), eyes: new THREE.Vector3(), isUp: true, rider: null, drift(x, z) { this.feet.x += x; this.feet.z += z; } };
  const view = { isInEyes: true, isCalm: false, blocker: null, toggle() { this.isInEyes = !this.isInEyes; } };
  const combat = {
    fight,
    meet({ foe: boss, from }) {
      if (foe) return false;
      foe = boss;
      fight.begin(from);
      return true;
    },
  };
  const kit = { scene: new THREE.Scene(), world: { structures: [], pieceMaterials: { solid: new THREE.MeshToonMaterial() } }, effects, combat, player, view };
  const run = (seconds, each = nothing) => {
    for (let t = 0; t < seconds; t += 1 / 30) {
      fight.update(1 / 30);
      if (foe) {
        foe.update(1 / 30);
        if (!foe.isAlive) foe = null;
      }
      each(1 / 30);
    }
  };
  return { kit, run, leave: () => { foe.leave(); foe = null; } };
}

function awake() {
  const made = makeKit();
  const boss = createStoneGiantBoss(made.kit);
  boss.lie();
  assert.ok(boss.rise());
  made.run(7.5);
  return { ...made, boss };
}

test('16 parts, each its own structure with all that spells ask; every one of the ten spells reaches him', () => {
  const { boss, kit, run } = awake();
  assert.equal(boss.structures.length, 16);
  for (const { foe, center, pieces } of boss.structures) {
    for (const name of ['keeps', 'hit', 'freeze', 'cut', 'lift', 'carry', 'throw']) assert.equal(typeof foe[name], 'function');
    assert.ok(foe.isAlive && pieces.length > 0 && center.y > 0);
  }
  const chest = boss.structures.find((s) => s.part === 'chest');
  for (const spell of Object.keys(SPELLS)) {
    const before = boss.rules.life;
    const at = chest.pieces.find((p) => p.state === 'solid').position.clone();
    assert.ok(hitFoes(kit.world.structures, at, 2, spell, ['storm', 'hole'].includes(spell) ? 1 : null) > 0, spell);
    run(0.1);
    assert.ok(boss.rules.life < before, `${spell} takes nothing`);
  }
});

test('stones come off him and are never more than 100 loose; after 5 s they are gone', () => {
  const { boss, run } = awake();
  const loose = () => boss.shape.stones.filter((o) => o.piece.state === 'loose').length;
  for (const spell of ['hole', 'ball', 'slash', 'fireball']) {
    for (const { foe, center } of boss.structures) foe.hit(center.clone(), spell, 1);
    run(0.3);
  }
  assert.ok(loose() > 10 && loose() <= 100, `${loose()}`);
  run(8);
  assert.equal(loose(), 0);
});

test('a plate breaks off him, and an arm falls and stays lying as cover', () => {
  const { boss, run } = awake();
  const { rules, shape } = boss;
  for (let i = 0; i < 12 && rules.plates.forearmL.stage < 3; i++) {
    rules.hit('forearmL', rules.plateAt('forearmL'), 'slash');
    run(0.05);
  }
  assert.equal(shape.platePieces('forearmL').length, 0);
  for (let i = 0; i < 3; i++) {
    boss.structures.find((s) => s.part === 'forearmL').foe.hit(rules.elbow('L'), 'slash');
    run(0.05);
  }
  assert.ok(rules.lostArms.has('L'));
  run(2);
  const hand = shape.pieces.handL.find((p) => p.state === 'solid');
  assert.ok(hand.position.y - rules.at.y < 7, `${hand.position.y - rules.at.y}`);
  assert.equal(rules.covers.length, 1);
});

test('his boulder can be caught and thrown back at him, or cut', () => {
  const { boss, kit, run } = awake();
  const { rules } = boss;
  const thing = () => kit.world.structures.find((s) => !s.part && s.foe);
  for (let t = 0; t < 60 && !thing(); t++) run(0.5);
  assert.ok(thing(), 'he throws one within a minute');
  const { foe } = thing();
  foe.lift(rules.boulder.at);
  assert.ok(foe.isHeldWhole);
  run(3);
  assert.ok(foe.isHeldWhole, 'it stays in her grip');
  const before = rules.life;
  foe.throw(rules.splinter().sub(rules.boulder.at));
  run(2);
  assert.ok(rules.life < before);
  assert.equal(rules.boulder?.isSent ?? false, false);
});

test('when she falls or goes away he lies down again, whole; beaten, the reward is given once', () => {
  const made = awake();
  const { boss, run, leave } = made;
  boss.rules.hit('hips', boss.rules.pointOn('hips', new THREE.Vector3()), 'ball');
  run(1);
  leave();
  assert.equal(boss.rules.state, 'waiting');
  assert.equal(boss.rules.life, boss.rules.full);
  assert.ok(boss.shape.stones.every((o) => o.piece.state === 'solid'));
  let won = 0;
  const other = makeKit();
  const beaten = createStoneGiantBoss({ ...other.kit, onWon: () => { won += 1; } });
  beaten.lie();
  let done = 0;
  beaten.rise();
  other.run(7.5);
  for (const spell of [1, 2]) {
    beaten.rules.life = spell === 1 ? beaten.rules.full / 2 + 1 : 1;
    beaten.rules.hit('hips', beaten.rules.pointOn('hips', new THREE.Vector3()), 'ball');
    other.run(5);
  }
  other.run(8, () => { if (!beaten.isAlive) done += 1; });
  assert.ok(done > 0);
  assert.equal(beaten.rules.state, 'waiting');
  assert.equal(won, 0, 'the fight itself calls onWon, see combat.js');
});

test('standing at the hut she sees the hill breathe, then it stands up with her and she is not thrown off', () => {
  const made = makeKit();
  const { player, world } = made.kit;
  const region = build(made.kit);
  const { boss } = region;
  player.feet.set(-30, 0, 340);
  region.update(1 / 30);
  assert.equal(world.structures.length, 16);
  const deck = boss.decks().find((d) => d.id === 'plateau');
  player.feet.copy(deck.a).add(deck.b).multiplyScalar(0.5);
  assert.notEqual(boss.rider.land(player.feet, player.feet.y + 0.1), null);
  const low = player.feet.y;
  made.run(3, (dt) => {
    region.update(dt);
    player.feet.add(boss.rider.carry(player.feet, 0, 0, dt));
  });
  assert.equal(boss.rules.state, 'waiting');
  made.run(9, (dt) => {
    region.update(dt);
    const step = boss.rider.carry(player.feet, 0, 0, dt);
    assert.ok(step, 'thrown off');
    player.feet.add(step);
  });
  assert.equal(boss.rules.state, 'roaming');
  assert.ok(player.feet.y - low > 20, `${player.feet.y - low}`);
  assert.equal(boss.rider.deck, 'plateau');
  player.feet.set(500, 0, 500);
  region.dispose();
  assert.equal(world.structures.length, 0);
});
