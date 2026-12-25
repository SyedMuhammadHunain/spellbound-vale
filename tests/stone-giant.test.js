// The rules of Orrud: plates, knees, arms, the ten spells, two forms and six announced attacks.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createFight } from '../src/fight.js';
import { SPELLS } from '../src/gestures.js';
import { PLATE_NAMES, PLATES } from '../src/stone-giant-pose.js';
import { ANSWERS, ATTACKS, createOrrud, FORMS } from '../src/stone-giant.js';

const DT = 1 / 30;
let seed = 1;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function start({ her = new THREE.Vector3(0, 0, -16), camera = false, losses = 0 } = {}) {
  seed = 7;
  const told = [];
  let hurt = 0;
  const fight = createFight({ onHurt: (blow) => { hurt += blow.life; } });
  fight.hasCamera = camera;
  const b = createOrrud({ arena: { middle: new THREE.Vector3(), radius: 45 }, fight, floorAt: () => 0, random, losses, tell: (what, more) => told.push({ what, more, time: b?.time ?? 0 }) });
  const one = { feet: her, part: null };
  const run = (seconds) => {
    for (let t = 0; t < seconds; t += DT) {
      fight.update(DT);
      b.update(DT, one);
    }
  };
  fight.begin(new THREE.Vector3(0, 0, -30));
  b.begin();
  run(7.2);
  return { b, fight, run, her: one, told, get hurt() { return hurt; }, has: (what) => told.some((t) => t.what === what) };
}
// A full hit on a part, near a point
function cast(s, spell, part, at, strength = 1) {
  s.b.hit(part, at, spell, strength);
  s.b.flush();
}
const onPlate = (s, name, spell) => cast(s, spell, PLATES[name].part, s.b.plateAt(name));
const breakPlate = (s, name) => { for (let i = 0; i < 12 && s.b.plates[name].stage < 3; i++) onPlate(s, name, i % 2 ? 'slash' : 'lightning'); };
const middleOf = (s, part) => s.b.pointOn(part, new THREE.Vector3());

test('each of the ten spells does something to him', () => {
  for (const spell of Object.keys(SPELLS)) {
    assert.ok(ANSWERS[spell], spell);
    const s = start();
    cast(s, spell, 'chest', s.b.plateAt('chest'), 1);
    assert.ok(s.b.life < s.b.full, `${spell} takes nothing`);
    assert.ok(s.has('hit'), spell);
  }
  assert.equal(Object.keys(ANSWERS).length, Object.keys(SPELLS).length);
});

test('nine plates crack in three stages and break off', () => {
  assert.equal(PLATE_NAMES.length, 9);
  for (const name of PLATE_NAMES) {
    const s = start();
    const stages = new Set();
    for (let i = 0; i < 20 && s.b.plates[name].stage < 3; i++) {
      onPlate(s, name, ['slash', 'lightning', 'fireball', 'ball'][i % 4]);
      stages.add(s.b.plates[name].stage);
    }
    assert.equal(s.b.plates[name].stage, 3, name);
    assert.ok(stages.size >= 2, `${name} has stages`);
    assert.ok(s.told.some((t) => t.what === 'plate breaks' && t.more.name === name), name);
  }
});

test('a broken knee plate puts him down on that knee for 8 seconds, then he stands again', () => {
  const s = start();
  breakPlate(s, 'kneeL');
  assert.equal(s.b.state, 'kneeling');
  assert.equal(s.b.kneel, -1);
  s.run(3);
  assert.ok(s.b.joint('wristL', new THREE.Vector3()).y < 3, 'his hand rests on the ground');
  s.run(5.5);
  assert.notEqual(s.b.state, 'kneeling');
});

test('an arm comes off at the elbow, only after its plate, by three cuts; then he neither claps nor sweeps on that side', () => {
  const s = start();
  const elbow = () => cast(s, 'slash', 'forearmL', s.b.elbow('L').add(new THREE.Vector3(0, 0.5, 0)));
  s.b.plates.forearmL.stage = 0;
  cast(s, 'slash', 'upperArmL', s.b.elbow('L').add(new THREE.Vector3(3, 2, 0)));
  assert.equal(s.b.cuts.L, 0, 'not while the plate holds');
  breakPlate(s, 'forearmL');
  elbow();
  elbow();
  assert.equal(s.b.lostArms.size, 0);
  elbow();
  assert.ok(s.b.lostArms.has('L') && s.has('arm falls'));
  breakPlate(s, 'forearmR');
  for (let i = 0; i < 3; i++) cast(s, 'slash', 'forearmR', s.b.elbow('R'));
  assert.equal(s.b.lostArms.size, 2);
  s.told.length = 0;
  s.run(80);
  const attacks = new Set(s.told.filter((t) => t.what === 'announcing').length ? [] : []);
  for (let i = 0; i < 60; i++) {
    s.run(1);
    if (s.b.attack) attacks.add(s.b.state === 'announcing' ? s.b.attack : 'stomp');
  }
  assert.ok(![...attacks].some((a) => ['sweep', 'clap', 'boulder'].includes(a)), [...attacks].join());
});

test('at half life his chest and back burst and the splinter is open; a form cannot be skipped', () => {
  const s = start();
  s.b.life = s.b.full / 2 + 10;
  cast(s, 'ball', 'hips', middleOf(s, 'hips'));
  assert.equal(s.b.life, s.b.full / 2);
  assert.equal(s.b.form, 2);
  assert.equal(s.b.plates.chest.stage, 3);
  assert.equal(s.b.plates.back.stage, 3);
  s.run(4.5);
  const before = s.b.life;
  cast(s, 'fireball', 'chest', s.b.splinter());
  assert.ok(before - s.b.life > ANSWERS.fireball.life, 'the splinter is weak');
  s.b.life = 5;
  cast(s, 'fireball', 'chest', s.b.splinter());
  assert.equal(s.b.isAlive, false);
  assert.ok(s.has('last blow'));
});

test('healing stops him for 4 s, ice freezes a joint and the next hit there counts double, storm slows him', () => {
  const s = start();
  cast(s, 'heal', 'head', middleOf(s, 'head'));
  assert.equal(s.b.state, 'calm');
  s.run(4.2);
  assert.notEqual(s.b.state, 'calm');
  cast(s, 'ice', 'thighL', middleOf(s, 'thighL'));
  assert.ok(s.b.frozen.has('thighL'));
  let life = s.b.life;
  cast(s, 'fireball', 'thighL', middleOf(s, 'thighL'));
  assert.ok(Math.abs(life - s.b.life - 2 * ANSWERS.fireball.life) < 1e-6);
  assert.equal(s.b.frozen.has('thighL'), false);
  life = s.b.life;
  cast(s, 'fireball', 'thighL', middleOf(s, 'thighL'));
  assert.ok(Math.abs(life - s.b.life - ANSWERS.fireball.life) < 1e-6);
});

test('no spell is enough alone: after 30 % of his life it takes little more', () => {
  const s = start();
  for (let i = 0; i < 40; i++) cast(s, 'flame', 'hips', middleOf(s, 'hips'));
  assert.ok(s.b.full - s.b.life < s.b.full * 0.75, `${s.b.full - s.b.life}`);
});

test('one spell that reaches several parts at once counts once', () => {
  const s = start();
  for (const part of ['hips', 'thighL', 'thighR', 'chest']) s.b.hit(part, middleOf(s, part), 'fireball');
  s.b.flush();
  assert.ok(s.b.full - s.b.life <= ANSWERS.fireball.life);
});

// Where she stands for each attack to reach her, and the form it belongs to
const PLACES = { stomp: [0, 0, -13], sweep: [0, 0, -18], boulder: [0, 0, -30], clap: [0, 12, -16], heart: [0, 0, -20] };

for (const [name, place] of Object.entries(PLACES)) {
  test(`${name}: it is announced, takes life only after that, and can be got away from`, () => {
    for (const flees of [false, true]) {
      const s = start({ her: new THREE.Vector3(...place) });
      FORMS[0].order.splice(0, FORMS[0].order.length, name);
      FORMS[1].order.splice(0, FORMS[1].order.length, name);
      let announced = 0;
      for (let t = 0; t < 14 && s.hurt === 0; t += DT) {
        s.run(DT);
        if (s.b.state === 'announcing') {
          announced += DT;
          assert.equal(s.hurt, 0, 'hurt while only warned');
          if (flees && announced > 1.5) s.her.feet.set(0, 60, 40);
        }
        if (flees && s.b.state === 'resting') break;
      }
      assert.ok(announced >= ATTACKS[name].announces - 0.1, `${name} announced ${announced}`);
      if (flees) assert.equal(s.hurt, 0, `${name} cannot be got away from`);
      else assert.equal(s.hurt, ATTACKS[name].life, name);
    }
  });
}

test('shake: only when she is on him, and leaving the trembling part is enough', () => {
  for (const flees of [false, true]) {
    const s = start();
    s.her.part = 'plateau';
    s.her.feet = s.b.pointOn('chest', new THREE.Vector3(3, 6, 8));
    for (let t = 0; t < 8 && s.hurt === 0; t += DT) {
      s.run(DT);
      if (flees && s.b.state === 'announcing') s.her.part = null;
      if (s.told.some((x) => x.what === 'resting')) break;
    }
    assert.equal(s.hurt, flees ? 0 : ATTACKS.shake.life);
    assert.equal(s.has('thrown off'), !flees);
  }
});

test('with the camera every warning is 40 % longer, and after three losses he hits less hard', () => {
  for (const [camera, losses] of [[true, 0], [false, 3]]) {
    const s = start({ camera, losses });
    let announced = 0;
    for (let t = 0; t < 14 && s.hurt === 0; t += DT) {
      s.run(DT);
      if (s.b.state === 'announcing') announced += DT;
    }
    if (camera) assert.ok(announced > ATTACKS.stomp.announces * 1.35, `${announced}`);
    else assert.ok(s.hurt < ATTACKS.stomp.life || (s.hurt > 0 && s.hurt % 1 !== 0), `${s.hurt}`);
  }
});

test('his feet stay within 45 m of the middle, and each step is told', () => {
  const s = start({ her: new THREE.Vector3(0, 0, -200) });
  s.run(60);
  assert.ok(Math.hypot(s.b.at.x, s.b.at.z) <= 45.01);
  assert.ok(s.b.at.z < -20, 'he has walked');
  const steps = s.told.filter((t) => t.what === 'step');
  assert.ok(steps.length > 8);
  assert.ok(steps[3].time - steps[2].time > 2, 'slow');
});
