// The rules of Aurelle, run by the stand-in for the kit. Nothing is drawn.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createFight } from '../src/fight.js';
import { SPELLS } from '../src/gestures.js';
import { ANSWERS, ATTACKS, AURELLE, createMirrors, mirrorsOf, entrance, change, isInGap, isInWind, isSheltered, lanceNow, LIFE, nearestOn, takeSun } from '../src/goddess.js';
import { KINDS } from '../src/creatures.js';
import { checkBoss } from '../src/boss.js';
import { BOSS } from '../src/goddess-boss.js';
import { FLOOR, MIDDLE, pillarPlaces } from '../src/sky-temple.js';
import { createStandIn } from './goddess-stand-in.js';

const DT = 1 / 60;
KINDS['stone-guardian'] ??= {}; // as when the temple's creatures are there
const vec = (x, z, y = FLOOR) => new THREE.Vector3(MIDDLE.x + x, y, MIDDLE.z + z);

function meet({ hasCamera = false, at = [1, 6], random = () => 0.3 } = {}) {
  const hurts = [];
  const told = [];
  let time = 0;
  const fight = createFight({ onHurt: (blow) => hurts.push({ time, ...blow }) });
  fight.hasCamera = hasCamera;
  const her = { feet: vec(...at), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  const b = createStandIn({ fight, random, tell: (what, more, own) => told.push({ what, time, more, attack: own?.attack }) });
  fight.begin(her.feet);
  b.begin();
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      time += DT;
      fight.update(DT);
      if (!fight.isOn) fight.begin(her.feet);
      b.update(DT, her);
      each();
    }
  };
  const until = (done, most = 90) => {
    for (let t = 0; t < most && !done(); t += DT) run(DT);
    assert.ok(done(), 'it never happened');
  };
  const announces = (name) => until(() => b.state === 'announcing' && b.attack === name);
  const toNight = () => {
    for (let i = 0; b.form === 1 && i < 200; i++) b.hit(b.at, Object.keys(ANSWERS)[i % 10], 1);
    assert.equal(b.form, 2);
    until(() => b.state !== 'changing');
  };
  return { b, fight, her, hurts, told, run, until, announces, toNight, get time() { return time; } };
}

test('she is a boss that the kit can bring into the world', () => {
  assert.deepEqual(checkBoss(AURELLE && BOSS), []);
});

test('she has 20 times the life of a giant, two forms, and an answer to all ten spells', () => {
  assert.equal(LIFE, KINDS.giant.life * 20);
  assert.equal(AURELLE.forms.length, 2);
  assert.deepEqual(Object.keys(ANSWERS).sort(), Object.keys(SPELLS).sort());
  for (const [name, attack] of Object.entries(ATTACKS)) {
    assert.ok(attack.announces >= 1, `${name} has no warning`);
    assert.ok(AURELLE.forms.some((f) => f.order.includes(name)), `${name} is never used`);
  }
});

// Every attack is announced: nothing hurts before its whole warning is over.
for (const name of Object.keys(ATTACKS)) {
  for (const hasCamera of [false, true]) {
    test(`${name} is announced ${hasCamera ? '40% longer with the camera' : 'in time'}, and hits only after it`, () => {
      const m = meet({ hasCamera });
      if (ATTACKS[name].from === 2) m.toNight();
      m.announces(name);
      const [at, before] = [m.time, m.hurts.length];
      m.until(() => m.b.state !== 'announcing');
      assert.ok(Math.abs(m.time - at - ATTACKS[name].announces * (hasCamera ? 1.4 : 1)) < 0.05);
      assert.equal(m.hurts.length, before, 'it hit while it was announced');
      m.until(() => m.b.state !== 'attacking');
      if (ATTACKS[name].life && name !== 'halos') assert.ok(m.hurts.length > before, 'one who stands still is hit');
      for (const hurt of m.hurts.slice(before)) assert.ok(hurt.life === ATTACKS[name].life);
    });
  }
}

test('the lance goes only where its thin line showed: who steps off is not hit', () => {
  const m = meet();
  m.announces('lance');
  const before = m.hurts.length;
  const way = m.b.data.lance.way.map((p) => p.clone());
  assert.ok(way.length >= 4, 'it bounces from mirror to mirror');
  m.her.feet.add(new THREE.Vector3(5, 0, 2));
  const body = m.her.feet.clone().setY(FLOOR + 0.8);
  assert.ok(nearestOn(way, body).distanceTo(body) > 1, 'this place is off the line');
  m.until(() => m.b.state === 'resting');
  assert.equal(m.hurts.length, before);
});

test('a frozen or broken mirror ends the way there, a broken staff takes one bounce, a black hole bends it', () => {
  const mirrors = createMirrors();
  const points = [vec(0, 0), mirrors[0].at, mirrors[3].at, vec(2, 2)];
  const lance = { points, mirrors: [mirrors[0], mirrors[3]] };
  assert.equal(lanceNow(lance).length, 4);
  mirrors[3].frozen = 3;
  assert.equal(lanceNow(lance).length, 3);
  mirrors[0].broken = true;
  assert.equal(lanceNow(lance).length, 2);
  assert.ok(lanceNow(lance, vec(1, 1))[1].equals(vec(1, 1)));
  const m = meet();
  m.b.broken.add('staff');
  m.announces('lance');
  assert.equal(m.b.data.lance.way.length, 3);
});

test('behind a column the morning wind does not reach', () => {
  const stones = pillarPlaces.map(({ x, z }) => ({ x, z, r: 0.75 }));
  const column = pillarPlaces[0];
  const wind = { from: vec(0, 0), ahead: new THREE.Vector3(column.x - MIDDLE.x, 0, column.z - MIDDLE.z).normalize() };
  const behind = new THREE.Vector3(column.x, FLOOR, column.z).addScaledVector(wind.ahead, 1.5);
  assert.ok(isSheltered(behind, wind.ahead, stones));
  assert.ok(!isInWind(behind, wind, stones));
  assert.ok(isInWind(new THREE.Vector3(column.x, FLOOR, column.z).addScaledVector(wind.ahead, -5), wind, stones));
});

test('the morning wind does not push her off the terrace', () => {
  const m = meet({ at: [1, 15] });
  m.announces('wind');
  const out = () => Math.hypot(m.her.feet.x - MIDDLE.x, m.her.feet.z - MIDDLE.z);
  let far = 0;
  m.until(() => m.b.state === 'attacking');
  m.her.feet.copy(m.b.data.wind.from).addScaledVector(m.b.data.wind.ahead, 1).setY(FLOOR);
  while (out() < 17 && isInWind(m.her.feet, m.b.data.wind, [])) m.her.feet.addScaledVector(m.b.data.wind.ahead, 0.5);
  m.run(1, () => { far = Math.max(far, out()); });
  assert.ok(far <= m.b.arena.radius + 2 + 0.01, `${far}`);
});

test('through the bright gap of the shards one gets out unhurt', () => {
  const m = meet();
  m.announces('ring');
  m.until(() => m.b.share > 0.75);
  const { ring } = m.b.data;
  assert.ok(isInGap(ring.at.clone().add(new THREE.Vector3(Math.sin(ring.gap) * 3, 0, Math.cos(ring.gap) * 3)), ring));
  m.until(() => m.b.state === 'attacking');
  const before = m.hurts.length;
  m.her.feet.set(ring.at.x + Math.sin(ring.gap) * 6, FLOOR, ring.at.z + Math.cos(ring.gap) * 6);
  m.until(() => m.b.state === 'resting' || m.b.state === 'announcing');
  assert.equal(m.hurts.length, before);
});

test('the low halo is jumped over, the high one is walked under', () => {
  const unhurt = (heightAt) => {
    const m = meet();
    m.toNight();
    m.announces('halos');
    m.until(() => m.b.state === 'attacking');
    const before = m.hurts.length;
    m.until(() => {
      const gap = Math.hypot(m.her.feet.x - m.b.data.haloAt?.x, m.her.feet.z - m.b.data.haloAt?.z);
      const low = m.b.data.halos?.[0];
      if (low) m.her.feet.y = FLOOR + heightAt(Math.abs(low.r - gap) < 2);
      return m.b.state !== 'attacking';
    });
    return m.hurts.length === before;
  };
  assert.ok(unhurt((isLowNear) => (isLowNear ? 1.2 : 0)), 'over the low one and under the high one');
  assert.ok(!unhurt(() => 0), 'standing still, the low one hits');
  assert.ok(!unhurt(() => 1.2), 'in the air, the high one hits');
});

test('of three mornings only the true one can be hurt, and finding her staggers her', () => {
  const m = meet();
  m.toNight();
  m.announces('mornings');
  const { images, truth } = m.b.data.mornings;
  assert.equal(images.length, 3);
  assert.ok(m.b.at.distanceTo(images[truth].at) < 1);
  const life = m.b.life;
  m.b.hit(images[(truth + 1) % 3].at, 'ball', 1);
  assert.equal(m.b.life, life);
  assert.equal(m.b.state, 'announcing');
  m.b.hit(images[truth].at, 'fireball', 1);
  assert.ok(life - m.b.life > ANSWERS.fireball.life * 2);
  assert.equal(m.b.state, 'stunned');
});

test('each spell does its own thing to her', () => {
  const m = meet();
  m.run(0.1);
  const { b } = m;
  const at = () => b.at.clone();
  const hit = (spell, point = at(), strength = 1) => {
    b.state = 'roaming';
    return b.hit(point, spell, strength);
  };
  for (const spell of Object.keys(ANSWERS)) assert.ok(hit(spell).taken > 0, spell);
  const mirrors = mirrorsOf(b);
  const whole = () => mirrors.filter((x) => !x.broken).length;
  mirrors.forEach((x) => { x.broken = false; x.frozen = 0; });
  hit('lightning');
  assert.equal(whole(), 5, 'lightning cracks a mirror');
  const behind = mirrors.find((x) => !x.broken);
  b.at.set(behind.at.x * 0.5 + MIDDLE.x * 0.5, FLOOR, behind.at.z * 0.5 + MIDDLE.z * 0.5);
  m.her.feet.copy(vec(0, 0)).add(vec(0, 0).sub(behind.at.clone().setY(FLOOR)).multiplyScalar(0.3));
  b.data.from.copy(m.her.feet);
  hit('ball');
  assert.equal(whole(), 4, 'the ball breaks the mirror behind her');
  hit('ice', mirrors.find((x) => !x.broken).at);
  assert.ok(mirrors.some((x) => x.frozen > 0), 'ice freezes a mirror');
  hit('hole', vec(2, 2));
  assert.ok(b.data.hole.at.equals(vec(2, 2)));
  b.data.dim = 0;
  hit('fireball'); // this one shatters the ice
  b.data.dim = 0;
  const bright = hit('fireball').taken;
  hit('flame');
  assert.ok(b.data.dim > 3.5);
  const dimmed = hit('fireball').taken;
  assert.ok(Math.abs(dimmed - bright * 1.3) < 0.01, 'black fire eats her light');
  assert.ok(Object.keys(ANSWERS).reduce((sum, spell) => sum + hit(spell).tears, 0) >= 3, 'her armour comes off');
});

test('healing her makes her lower her staff, ice makes her stiffen', () => {
  for (const [spell, state] of [['heal', 'calm'], ['ice', 'frozen']]) {
    const m = meet();
    m.announces('lance');
    m.b.hit(m.b.at, spell, 1);
    assert.equal(m.b.state, state);
    assert.equal(m.hurts.length, 0);
  }
});

test('no single spell wins: with one spell alone she takes little after a third of her life', () => {
  for (const spell of Object.keys(ANSWERS)) {
    const m = meet();
    m.run(0.1);
    for (let i = 0; i < 40; i++) {
      m.b.hit(m.b.at, spell, 1);
      m.b.state = 'roaming';
    }
    assert.ok(m.b.life > LIFE * 0.35, `${spell}: ${m.b.life}`);
  }
});

test('the sun goes out of the sky, and comes back', () => {
  assert.ok(entrance.long >= 8 && entrance.again < entrance.long && entrance.lines.length === 2);
  assert.equal(change.at(0).night, 0);
  assert.equal(change.at(1.8).night, 0, 'her hand is up before it gets dark');
  assert.ok(change.at(2).up > 0.9);
  assert.equal(change.at(change.long).night, 1);
  const color = () => new THREE.Color(1, 1, 1);
  const look = { light: color(), above: color(), below: color(), low: color(), middle: color(), high: color(), cloud: color(), glow: color(), power: 2.4, ambient: 1.9, stars: 0, windows: 0, sun: new THREE.Vector3(0, 1, 0), moon: new THREE.Vector3(0, -1, 0) };
  takeSun(look, 1);
  assert.ok(look.sun.y < -0.5 && look.moon.y < -0.5 && look.stars === 1 && look.power < 1);
});
