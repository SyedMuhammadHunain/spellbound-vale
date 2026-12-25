import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readBeast } from '../src/beast-file.js';

const bytes = fs.readFileSync(new URL('../public/models/beast.bin', import.meta.url));
const file = readBeast(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));

test('beast.bin is small, and all its movements can be read', () => {
  assert.ok(bytes.length < 500_000, `${bytes.length} bytes`);
  assert.equal(file.bones.length, 22);
  for (const joints of [file.joints, file.jointsFemale]) assert.equal(joints.length, 22);
  for (const name of ['idle', 'walk', 'run', 'attack', 'jab', 'roll', 'jump', 'shoot', 'kneel', 'sit', 'dance']) {
    const clip = file.clips[name];
    assert.ok(clip && clip.count > 0 && clip.long > 0, name);
    assert.ok((clip.first + clip.count) * file.bones.length * 4 < file.turns.length, `${name} is in the file`);
  }
});
