import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTipGlow, TIP_LOOKS } from '../src/tip-glow.js';
import { createHand, createLight } from '../src/hand-model.js';
import { createCaster, SPELLS } from '../src/gestures.js';

const DT = 1 / 60;
function setup(spell = 'fireball') {
  const glow = createTipGlow(createLight());
  const at = new THREE.Vector3();
  const live = (seconds, now = {}, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      glow.update(DT, { at, spell, color: SPELLS[spell].color, ...now });
      each();
    }
  };
  return { glow, at, live };
}

test('each of the nine spells has its own look', () => {
  assert.deepEqual(Object.keys(TIP_LOOKS), Object.keys(SPELLS));
  assert.equal(new Set(Object.values(TIP_LOOKS).map(({ shape }) => shape)).size, 9);
  for (const spell of Object.keys(SPELLS)) {
    const { glow, live } = setup(spell);
    let most = 0;
    live(3, {}, () => { most = Math.max(most, glow.living.length); });
    assert.ok(most >= 1 && most < 40, `${spell}: ${most} parts`);
    for (const { place } of glow.living) assert.ok(place.length() < 0.3, `${spell}: ${place.length()} m away`);
  }
});

test('it breathes, is dim while the spell is not ready, and grows before a cast', () => {
  const { glow, live } = setup();
  const sizeNow = () => glow.light.scale.x;
  live(1);
  let [least, most] = [Infinity, 0];
  live(3, {}, () => { [least, most] = [Math.min(least, sizeNow()), Math.max(most, sizeNow())]; });
  assert.ok(most / least > 1.1 && most / least < 1.5, `${least} to ${most}`);
  live(0.6, { left: 0.8 });
  assert.ok(sizeNow() < least * 0.8, 'dim');
  live(1, { left: 0.8 });
  assert.equal(glow.living.length, 0, 'nothing rises from it');
  live(0.6, { charge: 1 });
  assert.ok(sizeNow() > most * 1.2, 'big before a cast');
});

test('it is brighter at night, but never too bright', () => {
  const { glow, live } = setup();
  live(1);
  const byDay = glow.strength;
  live(1, { night: 1 });
  assert.ok(glow.strength > byDay * 1.15);
  live(1, { night: 1, charge: 1 });
  assert.ok(glow.strength <= 1.25);
  assert.ok(glow.light.material.opacity <= 1);
});

test('a quick move leaves a trail, a still hand none', () => {
  const { glow, at, live } = setup();
  live(0.5);
  assert.ok(glow.streak < 0.01);
  live(0.3, {}, () => { at.x += 4 * DT; });
  assert.ok(glow.streak > 0.8);
  live(0.6);
  assert.ok(glow.streak < 0.02);
  for (const { array } of [glow.group.children.at(-1).geometry.attributes.position]) assert.ok(array.every(Number.isFinite));
});

test('the wind carries its parts away', () => {
  const { glow, live } = setup('heal');
  live(2, { wind: new THREE.Vector3(1.5, 0, 0) });
  const middle = glow.living.reduce((sum, { place }) => sum + place.x, 0) / glow.living.length;
  assert.ok(middle > 0.03, `${middle} m`);
});

test('a gesture charges the spell before it counts', () => {
  const caster = createCaster({ cast() {}, release() {} });
  caster.update(null, false, 0);
  assert.equal(caster.charge(0), 0);
  caster.update('Open_Palm', false, 1);
  assert.ok(caster.charge(1.1) > 0.4 && caster.charge(1.1) < 0.6);
  caster.update('Open_Palm', false, 1.25);
  assert.equal(caster.charge(1.3), 0, 'cast');
  caster.update(null, false, 5);
  caster.update('Pinch', false, 6);
  assert.equal(caster.charge(6.1), 0, 'a pinch is no such spell');
});

test('the glow sits at the tip on the screen, and knows the spell', () => {
  const hand = createHand(new THREE.PerspectiveCamera());
  hand.setMagic({ spell: 'heal', color: SPELLS.heal.color });
  for (let i = 0; i < 90; i++) hand.update(DT, { gesture: null, wrist: null, fingertips: null, joints: null }, false, i * DT);
  assert.ok(hand.light.getWorldPosition(new THREE.Vector3()).distanceTo(hand.fingertip.getWorldPosition(new THREE.Vector3())) < 0.02);
  assert.ok(hand.glow.living.every(({ what }) => what.shape === 'leaf') && hand.glow.living.length > 0);
});
