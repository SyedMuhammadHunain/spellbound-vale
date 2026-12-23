import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = readFileSync(new URL('../public/models/girl.glb', import.meta.url));
const model = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));

test('the model has everything the game needs, and is small', () => {
  const nodes = model.nodes.map((node) => node.name);
  for (const side of ['l', 'r']) {
    for (const bone of ['upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot']) assert.ok(nodes.includes(`${bone}_${side}`), bone);
    for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      for (const part of [1, 2, 3]) assert.ok(nodes.includes(`${finger}_0${part}_${side}`), finger);
    }
  }
  for (const mesh of ['skin', 'clothes', 'boots', 'hair', 'eyes']) assert.ok(nodes.includes(mesh), mesh);
  assert.deepEqual(model.animations.map((clip) => clip.name).sort(), ['crouch', 'jog', 'run', 'stand', 'walk']);
  assert.ok(file.length < 5e6);
});

test('the model loads nothing from elsewhere, and its license is next to it', () => {
  assert.ok([...model.images, ...model.buffers].every((part) => !part.uri));
  assert.match(readFileSync(new URL('../public/models/LICENSE.txt', import.meta.url), 'utf8'), /CC0 1\.0/);
});
