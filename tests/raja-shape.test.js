// His body, built from the file and from the armour. Only the picture is left out.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { createRajaShape, jointsOf, readRaja } from '../src/raja-shape.js';

const PATH = new URL('../public/models/raja.bin', import.meta.url);
const raw = readFileSync(PATH);
const file = readRaja(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
const make = () => createRajaShape(new THREE.Scene(), file);
const at = new THREE.Vector3();
const posed = (shape, more = {}) => shape.update(1 / 60, { at, ...more });

test('the file is small, and its maker is named', () => {
  assert.ok(statSync(PATH).size < 1.5e6);
  const license = readFileSync(new URL('../public/models/LICENSE.txt', import.meta.url), 'utf8');
  assert.match(license, /raja\.bin[\s\S]*Quaternius[\s\S]*CC0/);
  for (const clip of ['idle', 'guard', 'attack', 'walk', 'sit', 'rise', 'hitChest', 'death', 'raise']) assert.ok(file.clips[clip], clip);
});

test('he is about 3.2 m high and broad', () => {
  const joints = jointsOf(file);
  const shape = make();
  posed(shape);
  const box = new THREE.Box3();
  for (const part of shape.parts.filter((p) => /horn|sabaton/.test(p.name))) {
    part.geometry.computeBoundingBox();
    box.union(part.geometry.boundingBox);
  }
  assert.ok(box.max.y - box.min.y > 3.2 && box.max.y - box.min.y < 3.8, `${box.max.y - box.min.y} m with horns`);
  assert.ok(joints.upperarm_l.x - joints.upperarm_r.x > 0.95, 'wide shoulders');
});

test('horns, crown, shoulder plates and the sword really break off', () => {
  const shape = make();
  posed(shape);
  for (const group of ['hornL', 'hornR', 'crown', 'plateL', 'plateR', 'sword', 'cuirass']) {
    assert.ok(shape.has(group), group);
    const off = shape.breakOff(group, new THREE.Vector3(0, 3, 0));
    assert.ok(off.length > 0 && off.every((p) => p.state === 'loose' && !p.worn), group);
    assert.ok(!shape.has(group));
    assert.equal(shape.breakOff(group, new THREE.Vector3()).length, 0, 'only once');
  }
  assert.ok(shape.has('hilt'), 'he keeps the handle of his sword');
});

test('every piece stays with him, whatever he does', () => {
  const shape = make();
  for (const clip of Object.keys(file.clips)) {
    for (let time = 0; time < file.clips[clip].long; time += 0.3) {
      posed(shape, { clip, time, loops: false });
      for (const piece of shape.pieces) assert.ok(piece.position.distanceTo(at) < 4.5 && Number.isFinite(piece.position.y), `${piece.name} in ${clip}`);
    }
  }
});

test('a piece that something else takes away is drawn with him no more', () => {
  const shape = make();
  posed(shape);
  const [horn] = shape.partsOf('hornL');
  horn.piece.state = 'gone';
  posed(shape);
  assert.ok(!shape.has('hornL'));
});
