import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStrokes, KINDS } from '../src/strokes.js';

const here = new THREE.Vector3(1, 2, 3);
const still = new THREE.Vector3();
const setup = () => createStrokes(new THREE.Scene());

test('a list of strokes never grows past its limit, and the oldest go first', () => {
  const strokes = setup();
  const { limit } = KINDS.trail;
  const first = strokes.add('trail', here, still, 1, 10);
  for (let i = 1; i < limit; i++) strokes.add('trail', here, still, 1, 10);
  assert.equal(strokes.alive('trail'), limit);
  assert.ok(first.isAlive());
  strokes.add('trail', here, still, 1, 10);
  assert.equal(strokes.alive('trail'), limit);
  assert.ok(!first.isAlive(), 'the oldest made room');
});

test('a stroke is gone after its time', () => {
  const strokes = setup();
  strokes.add('trail', here, still, 1, 0.5);
  strokes.update(0.4);
  assert.equal(strokes.alive('trail'), 1);
  strokes.update(0.2);
  assert.equal(strokes.alive('trail'), 0);
});

test('a stroke can be ended early, but not one that took its place', () => {
  const strokes = setup();
  const old = strokes.add('comet', here, still, 1, 9);
  old.end();
  assert.equal(strokes.alive('comet'), 0);
  for (let i = 0; i < KINDS.comet.limit; i++) strokes.add('comet', here, still, 1, 9);
  old.end();
  assert.equal(strokes.alive('comet'), KINDS.comet.limit);
});

test('nothing is drawn while there are no strokes, except once behind the menu', () => {
  const scene = new THREE.Scene();
  const strokes = createStrokes(scene);
  const drawn = () => scene.children.filter((mesh) => mesh.visible).length;
  strokes.update(0.01);
  assert.equal(drawn(), Object.keys(KINDS).length, 'the first picture prepares every kind');
  strokes.update(0.01);
  assert.equal(drawn(), 0);
  strokes.add('comet', here, still, 1, 1);
  strokes.update(0.01);
  assert.equal(drawn(), 1);
});

test('every kind has 2 or 3 flat colours', () => {
  for (const [name, kind] of Object.entries(KINDS)) assert.ok([2, 3].includes(kind.colors.length), name);
});
